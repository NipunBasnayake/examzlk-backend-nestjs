import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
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
});
