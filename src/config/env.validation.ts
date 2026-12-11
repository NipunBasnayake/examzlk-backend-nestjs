import { plainToInstance } from 'class-transformer';
import { IsBooleanString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Min, validateSync } from 'class-validator';
class Environment {
  @IsIn(['development', 'test', 'production']) NODE_ENV!: string;
  @IsInt() @Min(1) PORT!: number;
  @IsString() @IsNotEmpty() API_PREFIX!: string;
  @IsString() @IsNotEmpty() DATABASE_URL!: string;
  @IsString() @IsNotEmpty() JWT_ACCESS_SECRET!: string;
  @IsString() @IsNotEmpty() JWT_REFRESH_SECRET!: string;
  @IsOptional() @IsString() @Matches(/^\d+[smhd]$/) JWT_ACCESS_EXPIRES_IN?: string;
  @IsOptional() @IsString() @Matches(/^\d+[smhd]$/) JWT_REFRESH_EXPIRES_IN?: string;
  @IsOptional() @IsString() JWT_REFRESH_COOKIE_NAME?: string;
  @IsOptional() @IsInt() @Min(1) JWT_REFRESH_KEY_VERSION?: number;
  @IsOptional() @IsString() CSRF_COOKIE_NAME?: string;
  @IsOptional() @IsIn(['local', 'redis']) RATE_LIMIT_STORE?: string;
  @IsOptional() @IsString() REDIS_REST_URL?: string;
  @IsOptional() @IsString() REDIS_REST_TOKEN?: string;
  @IsOptional() @IsString() CORS_ORIGINS?: string;
  @IsOptional() @IsBooleanString() EXPOSE_DEVELOPMENT_TOKENS?: string;
  @IsOptional() @IsBooleanString() TRUST_PROXY?: string;
}
export function validateEnvironment(config: Record<string, unknown>) {
  const validated = plainToInstance(Environment, config, { enableImplicitConversion: true });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length) throw new Error('Invalid environment configuration');
  if (validated.NODE_ENV === 'production' && !validated.CORS_ORIGINS?.trim()) throw new Error('CORS_ORIGINS must name approved browser origins in production');
  if (validated.NODE_ENV === 'production' && ((validated.JWT_ACCESS_SECRET?.length ?? 0) < 32 || (validated.JWT_REFRESH_SECRET?.length ?? 0) < 32 || validated.JWT_ACCESS_SECRET === validated.JWT_REFRESH_SECRET)) throw new Error('Production JWT secrets must be distinct and at least 32 characters');
  if (validated.NODE_ENV === 'production' && validated.RATE_LIMIT_STORE !== 'redis') throw new Error('Production requires RATE_LIMIT_STORE=redis with a shared Redis REST service');
  if (validated.NODE_ENV === 'production' && (!validated.REDIS_REST_URL?.startsWith('https://') || !validated.REDIS_REST_TOKEN)) throw new Error('Production requires REDIS_REST_URL (HTTPS) and REDIS_REST_TOKEN');
  if (validated.NODE_ENV === 'production' && validated.EXPOSE_DEVELOPMENT_TOKENS === 'true') throw new Error('EXPOSE_DEVELOPMENT_TOKENS cannot be enabled in production');
  return validated;
}
