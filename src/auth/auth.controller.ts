import { Body, Controller, Get, Headers, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AccessTokenGuard, clearRefreshCookie } from './auth.guard';
import { CsrfGuard } from '../security/csrf.guard';
import { randomBytes } from 'crypto';
import type { AuthenticatedRequest } from './auth.types';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { ConfigService } from '@nestjs/config';

function durationToMilliseconds(value: string | undefined, fallback: number) {
  const match = value?.match(/^(\d+)([smhd])$/);
  if (!match) return fallback;
  const units = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;
  return Number(match[1]) * units[match[2] as keyof typeof units];
}

class RegisterDto { @IsOptional() @IsEmail() email?: string; @IsOptional() @IsString() phone?: string; @IsString() @MinLength(8) password!: string; @IsOptional() @IsString() displayName?: string; }
class LoginDto { @IsOptional() @IsEmail() email?: string; @IsOptional() @IsString() phone?: string; @IsString() password!: string; }
class VerifyDto { @IsString() token!: string; }
class ForgotDto { @IsString() identifier!: string; }
class ResetDto { @IsString() token!: string; @IsString() @MinLength(8) password!: string; }

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}
  private refreshCookiePath() { return `/${this.config.get<string>('app.prefix', 'api/v1').replace(/^\/+|\/+$/g, '')}/auth`; }
  private cookie(response: Response, value: string) {
    const secure = this.config.get<string>('app.nodeEnv') === 'production';
    response.cookie(this.config.get<string>('jwt.refreshCookieName', 'examz_refresh'), value, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: this.refreshCookiePath(),
      maxAge: durationToMilliseconds(this.config.get<string>('jwt.refreshExpiresIn'), 7 * 86400_000),
    });
  }
  private csrfCookie(response: Response, value = randomBytes(32).toString('base64url')) { const secure = this.config.get<string>('app.nodeEnv') === 'production'; response.cookie(this.config.get<string>('security.csrfCookieName', 'examz_csrf'), value, { httpOnly: false, sameSite: 'lax', secure, path: '/', maxAge: 7 * 86400_000 }); return value; }
  @Get('csrf') csrf(@Res({ passthrough: true }) response: Response) { const token = this.csrfCookie(response); return { csrfToken: token }; }
  @Post('register') register(@Body() dto: RegisterDto, @Req() req: Request) { return this.auth.register(dto, req.ip); }
  @Post('verify-account') verify(@Body() dto: VerifyDto, @Req() req: Request) { return this.auth.verify(dto.token, req.ip); }
  @Post('login') async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) response: Response) { const result = await this.auth.login(dto, { ip: req.ip, userAgent: req.headers['user-agent'], requestId: (req as Request & { requestId?: string }).requestId }); this.cookie(response, result.refreshToken); this.csrfCookie(response); return { accessToken: result.accessToken }; }
  @UseGuards(CsrfGuard)
  @Post('refresh') async refresh(@Req() req: Request, @Headers('x-refresh-request-id') requestId: string, @Res({ passthrough: true }) response: Response) {
    try {
      const result = await this.auth.refresh((req as Request & { cookies?: Record<string, string> }).cookies?.[this.config.get<string>('jwt.refreshCookieName', 'examz_refresh')], requestId, req.ip);
      this.cookie(response, result.refreshToken);
      this.csrfCookie(response);
      return { accessToken: result.accessToken };
    } catch (error) {
      clearRefreshCookie(response, this.config.get<string>('jwt.refreshCookieName', 'examz_refresh'), this.config.get<string>('app.nodeEnv') === 'production', this.refreshCookiePath());
      throw error;
    }
  }
  @UseGuards(AccessTokenGuard)
  @UseGuards(CsrfGuard)
  @Post('logout') async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) { clearRefreshCookie(response, this.config.get<string>('jwt.refreshCookieName', 'examz_refresh'), this.config.get<string>('app.nodeEnv') === 'production', this.refreshCookiePath()); return this.auth.logout(req.user!.sub); }
  @UseGuards(AccessTokenGuard)
  @UseGuards(CsrfGuard)
  @Post('logout-all') async logoutAll(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) { clearRefreshCookie(response, this.config.get<string>('jwt.refreshCookieName', 'examz_refresh'), this.config.get<string>('app.nodeEnv') === 'production', this.refreshCookiePath()); return this.auth.logoutAll(req.user!.sub); }
  @UseGuards(AccessTokenGuard)
  @Get('sessions') sessions(@Req() req: AuthenticatedRequest) { return this.auth.sessions(req.user!.sub); }
  @Post('forgot-password') forgot(@Body() dto: ForgotDto, @Req() req: Request) { return this.auth.forgotPassword(dto.identifier, req.ip); }
  @Post('reset-password') reset(@Body() dto: ResetDto, @Req() req: Request) { return this.auth.resetPassword(dto.token, dto.password, req.ip); }
}
