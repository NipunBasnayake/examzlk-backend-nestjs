import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { RateLimitService } from '../security/rate-limit.service';
import { AuthService } from './auth.service';

describe('AuthService input validation', () => {
  const rateLimit = { assert: jest.fn().mockResolvedValue(undefined) };
  const service = new AuthService(
    {} as PrismaService,
    {} as JwtService,
    {} as ConfigService,
    rateLimit as unknown as RateLimitService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('rejects login without an email or phone before querying the database', async () => {
    await expect(service.login({ password: 'not-a-real-password' }, { ip: '127.0.0.1' }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(rateLimit.assert).not.toHaveBeenCalled();
  });

  it('rejects refresh requests without a refresh cookie before rate-limit consumption', async () => {
    await expect(service.refresh('', 'request-1', '127.0.0.1'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(rateLimit.assert).not.toHaveBeenCalled();
  });
  it('builds an exact identity filter for email-only login', async () => {
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      loginAttempt: { create: jest.fn().mockResolvedValue(undefined) },
    };
    const emailOnlyService = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
      {} as ConfigService,
      rateLimit as unknown as RateLimitService,
    );

    await expect(emailOnlyService.login({ email: '  USER@example.com ', password: 'wrong' }, { ip: '127.0.0.1' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { OR: [{ normalizedEmail: 'user@example.com' }] },
    }));
  });

  it('logs in an active user with a valid password and creates a refresh session', async () => {
    const passwordHash = await argon2.hash('correct-password');
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'user-1', email: 'admin@example.com', phone: null, status: 'ACTIVE', sessionVersion: 0, credentials: [{ id: 'credential-1', passwordHash }], profile: { displayName: 'Admin' } }) },
      loginAttempt: { create: jest.fn().mockResolvedValue(undefined) },
      userCredential: { update: jest.fn().mockResolvedValue(undefined) },
      authSession: { create: jest.fn().mockResolvedValue({ id: 'session-1', familyId: 'family-1' }) },
      refreshToken: { create: jest.fn().mockResolvedValue(undefined) },
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
    const config = { get: jest.fn((key: string, fallback?: unknown) => key === 'jwt.refreshKeyVersion' ? 1 : fallback), getOrThrow: jest.fn((key: string) => key.includes('refresh') ? 'refresh-secret' : 'access-secret') };
    const loginService = new AuthService(prisma as unknown as PrismaService, jwt as unknown as JwtService, config as unknown as ConfigService, rateLimit as unknown as RateLimitService);

    await expect(loginService.login({ email: ' ADMIN@EXAMPLE.COM ', password: 'correct-password' }, { ip: '127.0.0.1' }))
      .resolves.toEqual({ accessToken: 'access-token', refreshToken: expect.any(String) });
    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { OR: [{ normalizedEmail: 'admin@example.com' }] } }));
    expect(prisma.authSession.create).toHaveBeenCalledTimes(1);
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('returns 401 and does not create a session for an invalid password', async () => {
    const passwordHash = await argon2.hash('correct-password');
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'user-1', email: 'admin@example.com', phone: null, status: 'ACTIVE', sessionVersion: 0, credentials: [{ id: 'credential-1', passwordHash }], profile: null }) },
      loginAttempt: { create: jest.fn().mockResolvedValue(undefined) },
      authSession: { create: jest.fn() },
    };
    const loginService = new AuthService(prisma as unknown as PrismaService, {} as JwtService, {} as ConfigService, rateLimit as unknown as RateLimitService);

    await expect(loginService.login({ email: 'admin@example.com', password: 'wrong-password' }, { ip: '127.0.0.1' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.authSession.create).not.toHaveBeenCalled();
  });

  it('rejects suspended accounts even when the password is valid', async () => {
    const passwordHash = await argon2.hash('correct-password');
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'user-1', email: 'admin@example.com', phone: null, status: 'SUSPENDED', sessionVersion: 0, credentials: [{ id: 'credential-1', passwordHash }], profile: null }) },
      loginAttempt: { create: jest.fn().mockResolvedValue(undefined) },
      authSession: { create: jest.fn() },
    };
    const loginService = new AuthService(prisma as unknown as PrismaService, {} as JwtService, {} as ConfigService, rateLimit as unknown as RateLimitService);

    await expect(loginService.login({ email: 'admin@example.com', password: 'correct-password' }, { ip: '127.0.0.1' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.authSession.create).not.toHaveBeenCalled();
  });

});
