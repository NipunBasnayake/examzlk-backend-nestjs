import { BadRequestException, ConflictException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service';
import * as argon2 from 'argon2';
import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';
import { RateLimitService } from '../security/rate-limit.service';
import { AuditService } from '../security/audit.service';

const digest = (value: string, secret: string, version: number) => createHmac('sha256', `${secret}:v${version}`).update(value).digest('hex');
const publicUser = (u: { id: string; email: string | null; phone: string | null; status: string; profile?: { displayName: string | null } | null }) => ({ id: u.id, email: u.email, phone: u.phone, status: u.status, displayName: u.profile?.displayName ?? null });
function durationToMilliseconds(value: string | undefined, fallback: number) {
  const match = value?.match(/^(\d+)([smhd])$/);
  if (!match) return fallback;
  const units = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
  return Number(match[1]) * units[match[2] as keyof typeof units];
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly config: ConfigService, private readonly rateLimit: RateLimitService, @Optional() private readonly audit?: AuditService) {}

  normalizeEmail(email?: string) { return email?.trim().toLowerCase() || undefined; }
  normalizePhone(phone?: string) { return phone?.replace(/[\s()-]/g, '') || undefined; }

  async register(input: { email?: string; phone?: string; password: string; displayName?: string }, clientIp?: string) {
    await this.rateLimit.assert(`register:ip:${clientIp ?? 'unknown'}`, 10, 60 * 60_000);
    const email = this.normalizeEmail(input.email); const phone = this.normalizePhone(input.phone);
    if (!email && !phone) throw new BadRequestException('An email or phone is required');
    const identityFilters = [
      ...(email ? [{ normalizedEmail: email }] : []),
      ...(phone ? [{ normalizedPhone: phone }] : []),
    ];
    const existing = await this.prisma.user.findFirst({ where: { OR: identityFilters } });
    if (existing) throw new ConflictException('Unable to create account with those details');
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({ data: { email, normalizedEmail: email, phone, normalizedPhone: phone, profile: { create: { displayName: input.displayName } }, credentials: { create: { type: 'PASSWORD', passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }) } } }, include: { profile: true } });
      const raw = randomBytes(32).toString('base64url');
      await tx.verificationToken.create({ data: { userId: created.id, tokenDigest: createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() + 24 * 3600_000) } });
      return { created, raw };
    });
    await this.audit?.recordSecurity({ userId: user.created.id, type: 'AUTH_REGISTERED', severity: 'LOW', metadata: { ipAddress: clientIp ?? null } });
    return { user: publicUser(user.created), verificationRequired: true, verificationToken: this.config.get<boolean>('security.exposeDevelopmentTokens', false) ? user.raw : undefined };
  }

  async verify(raw: string, clientIp?: string) {
    await this.rateLimit.assert(`verify:ip:${clientIp ?? 'unknown'}`, 20, 60 * 60_000);
    const row = await this.prisma.verificationToken.findUnique({ where: { tokenDigest: createHash('sha256').update(raw).digest('hex') } });
    if (!row) throw new BadRequestException('Verification token is invalid or expired');
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.verificationToken.updateMany({ where: { id: row.id, status: 'ACTIVE', expiresAt: { gt: new Date() } }, data: { status: 'USED', usedAt: new Date() } });
      if (claimed.count !== 1) throw new BadRequestException('Verification token is invalid or expired');
      const activated = await tx.user.updateMany({ where: { id: row.userId, status: 'PENDING_VERIFICATION' }, data: { status: 'ACTIVE', accountVerifiedAt: new Date() } });
      if (activated.count !== 1) throw new BadRequestException('Verification token is invalid or expired');
    });
    await this.audit?.recordSecurity({ userId: row.userId, type: 'AUTH_ACCOUNT_VERIFIED', severity: 'LOW', metadata: { ipAddress: clientIp ?? null } });
    return { verified: true };
  }

  async login(input: { email?: string; phone?: string; password: string }, meta: { ip?: string; userAgent?: string; requestId?: string }) {
    const email = this.normalizeEmail(input.email); const phone = this.normalizePhone(input.phone);
    if (!email && !phone) throw new BadRequestException('An email or phone is required');
    await this.rateLimit.assert(`login:ip:${meta.ip ?? 'unknown'}`, 20, 60_000);
    const identityHash = createHash('sha256').update(email ?? phone ?? '').digest('hex');
    await this.rateLimit.assert(`login:identity:${identityHash}`, 8, 15 * 60_000);
    const identityFilters = [
      ...(email ? [{ normalizedEmail: email }] : []),
      ...(phone ? [{ normalizedPhone: phone }] : []),
    ];
    const user = await this.prisma.user.findFirst({ where: { OR: identityFilters }, include: { credentials: { where: { type: 'PASSWORD', status: 'ACTIVE' } }, profile: true } });
    const credential = user?.credentials[0];
    const valid = !!credential?.passwordHash && await argon2.verify(credential.passwordHash, input.password).catch(() => false);
    await this.prisma.loginAttempt.create({ data: { userId: user?.id, identifierHash: createHash('sha256').update(email ?? phone ?? '').digest('hex'), ipKey: meta.ip ?? 'unknown', succeeded: valid } });
    if (!user || !valid || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      await this.audit?.recordSecurity({ userId: user?.id, type: 'AUTH_LOGIN_FAILED', severity: 'MEDIUM', correlationId: meta.requestId, metadata: { identifierHash: identityHash } });
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status === 'PENDING_VERIFICATION') { await this.audit?.recordSecurity({ userId: user.id, type: 'AUTH_LOGIN_UNVERIFIED', severity: 'LOW', correlationId: meta.requestId }); throw new UnauthorizedException('Account verification required'); }
    await this.prisma.userCredential.update({ where: { id: credential.id }, data: { lastUsedAt: new Date() } });
    await this.audit?.recordSecurity({ userId: user.id, type: 'AUTH_LOGIN_SUCCEEDED', severity: 'LOW', correlationId: meta.requestId, metadata: { ipAddress: meta.ip ?? null } });
    return this.issueSession(user.id, user.sessionVersion, meta);
  }

  private async issueSession(userId: string, sessionVersion: number, meta: { ip?: string; userAgent?: string }) {
    const familyId = randomUUID();
    const refreshLifetime = durationToMilliseconds(this.config.get<string>('jwt.refreshExpiresIn'), 7 * 86400_000);
    const session = await this.prisma.authSession.create({ data: { userId, familyId, userAgent: meta.userAgent, ipAddress: meta.ip, expiresAt: new Date(Date.now() + refreshLifetime) } });
    return this.rotateNew(session.id, familyId, userId, sessionVersion);
  }
  private async rotateNew(sessionId: string, familyId: string, userId: string, sessionVersion: number) {
    const raw = randomBytes(48).toString('base64url'); const keyVersion = this.config.get<number>('jwt.refreshKeyVersion', 1); const refreshSecret = this.config.getOrThrow<string>('jwt.refreshSecret');
    const refreshLifetime = durationToMilliseconds(this.config.get<string>('jwt.refreshExpiresIn'), 7 * 86400_000);
    await this.prisma.refreshToken.create({ data: { sessionId, familyId, lookupDigest: digest(raw, refreshSecret, keyVersion), keyVersion, expiresAt: new Date(Date.now() + refreshLifetime) } });
    const accessToken = await this.jwt.signAsync({ sub: userId, sessionVersion }, { secret: this.config.getOrThrow<string>('jwt.accessSecret'), algorithm: 'HS256', expiresIn: this.config.get<string>('jwt.accessExpiresIn', '10m'), issuer: 'exams.lk', audience: 'exams.lk:api' });
    return { accessToken, refreshToken: raw };
  }

  async refresh(raw: string, requestId: string, clientIp?: string) {
    if (!raw || !requestId || !/^[a-zA-Z0-9._:-]{8,100}$/.test(requestId)) throw new UnauthorizedException('Refresh authentication required');
    await this.rateLimit.assert(`refresh:ip:${clientIp ?? 'unknown'}`, 20, 60_000);
    const secret = this.config.getOrThrow<string>('jwt.refreshSecret'); const keyVersion = this.config.get<number>('jwt.refreshKeyVersion', 1);
    const token = await this.prisma.refreshToken.findUnique({ where: { lookupDigest: digest(raw, secret, keyVersion) }, include: { session: { include: { user: true } } } });
    if (!token) throw new UnauthorizedException('Refresh authentication required');
    const cached = await this.prisma.refreshRotationIdempotency.findUnique({ where: { sessionId_oldTokenId_requestId: { sessionId: token.sessionId, oldTokenId: token.id, requestId } } });
    if (cached && cached.expiresAt > new Date()) return JSON.parse(cached.responseJson) as { accessToken: string; refreshToken: string };
    if (token.usedAt || token.revokedAt || token.expiresAt < new Date() || token.session.status !== 'ACTIVE') { await this.audit?.recordSecurity({ userId: token.session.userId, type: 'AUTH_REFRESH_REPLAY', severity: 'HIGH', correlationId: requestId, metadata: { sessionId: token.sessionId } }); await this.revokeFamily(token.familyId, 'refresh_replay'); throw new UnauthorizedException('Refresh authentication required'); }
    const nextRaw = randomBytes(48).toString('base64url');
    const accessToken = await this.jwt.signAsync({ sub: token.session.userId, sessionVersion: token.session.user.sessionVersion }, { secret: this.config.getOrThrow<string>('jwt.accessSecret'), expiresIn: this.config.get<string>('jwt.accessExpiresIn', '10m'), issuer: 'exams.lk', audience: 'exams.lk:api' });
    const result = { accessToken, refreshToken: nextRaw };
    const next = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({ where: { id: token.id, usedAt: null, revokedAt: null }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) return null;
      const nextRow = await tx.refreshToken.create({ data: { sessionId: token.sessionId, familyId: token.familyId, lookupDigest: digest(nextRaw, secret, keyVersion), keyVersion, expiresAt: token.expiresAt } });
      await tx.authSession.update({ where: { id: token.sessionId }, data: { lastUsedAt: new Date() } });
      await tx.refreshRotationIdempotency.create({ data: { sessionId: token.sessionId, oldTokenId: token.id, requestId, responseJson: JSON.stringify(result), expiresAt: new Date(Date.now() + 60_000) } });
      return nextRow;
    });
    if (!next) {
      const retry = await this.prisma.refreshRotationIdempotency.findUnique({ where: { sessionId_oldTokenId_requestId: { sessionId: token.sessionId, oldTokenId: token.id, requestId } } });
      if (retry && retry.expiresAt > new Date()) return JSON.parse(retry.responseJson) as { accessToken: string; refreshToken: string };
      await this.revokeFamily(token.familyId, 'refresh_replay');
      throw new UnauthorizedException('Refresh authentication required');
    }
    return result;
  }
  async revokeFamily(familyId: string, reason: string) { await this.prisma.$transaction([this.prisma.authSession.updateMany({ where: { familyId, status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: new Date(), revokedReason: reason } }), this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } })]); }
  async logout(userId: string, sessionId?: string) { await this.prisma.authSession.updateMany({ where: { userId, ...(sessionId ? { id: sessionId } : {}), status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: new Date(), revokedReason: 'logout' } }); await this.audit?.recordSecurity({ userId, type: 'AUTH_LOGOUT', severity: 'LOW' }); return { loggedOut: true }; }
  async logoutAll(userId: string) { await this.prisma.$transaction([this.prisma.authSession.updateMany({ where: { userId, status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: new Date(), revokedReason: 'logout_all' } }), this.prisma.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } })]); await this.audit?.recordSecurity({ userId, type: 'AUTH_LOGOUT_ALL', severity: 'MEDIUM' }); return { loggedOut: true }; }
  async sessions(userId: string) { return this.prisma.authSession.findMany({ where: { userId }, orderBy: { lastUsedAt: 'desc' }, select: { id: true, deviceLabel: true, userAgent: true, ipAddress: true, createdAt: true, lastUsedAt: true, expiresAt: true, status: true } }); }
  async forgotPassword(identifier?: string, clientIp?: string) { await this.rateLimit.assert(`recovery:ip:${clientIp ?? 'unknown'}`, 20, 60_000); await this.rateLimit.assert(`recovery:identity:${createHash('sha256').update(identifier?.trim().toLowerCase() ?? '').digest('hex')}`, 5, 3_600_000); const normalized = identifier?.trim().toLowerCase(); const user = normalized ? await this.prisma.user.findFirst({ where: normalized.includes('@') ? { normalizedEmail: normalized } : { normalizedPhone: this.normalizePhone(identifier) } }) : null; if (!user) return { accepted: true }; const raw = randomBytes(32).toString('base64url'); await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenDigest: createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() + 3600_000) } }); return { accepted: true, resetToken: this.config.get<boolean>('security.exposeDevelopmentTokens', false) ? raw : undefined }; }
  async resetPassword(raw: string, password: string, clientIp?: string) {
    await this.rateLimit.assert(`password-reset:ip:${clientIp ?? 'unknown'}`, 10, 60 * 60_000);
    const row = await this.prisma.passwordResetToken.findUnique({ where: { tokenDigest: createHash('sha256').update(raw).digest('hex') } });
    if (!row) throw new BadRequestException('Reset token is invalid or expired');
    const hash = await argon2.hash(password, { type: argon2.argon2id });
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: row.id, status: 'ACTIVE', expiresAt: { gt: new Date() } }, data: { status: 'USED', usedAt: new Date() } });
      if (claimed.count !== 1) throw new BadRequestException('Reset token is invalid or expired');
      const credential = await tx.userCredential.updateMany({ where: { userId: row.userId, type: 'PASSWORD', status: 'ACTIVE' }, data: { passwordHash: hash } });
      if (credential.count !== 1) throw new BadRequestException('Password credential is unavailable');
      await tx.user.update({ where: { id: row.userId }, data: { sessionVersion: { increment: 1 } } });
    });
    await this.audit?.recordSecurity({ userId: row.userId, type: 'AUTH_PASSWORD_RESET', severity: 'HIGH' });
    return { reset: true };
  }
}
