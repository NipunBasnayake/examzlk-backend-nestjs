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
  @IsOptional() @IsString() CORS_ORIGINS?: string;
  @IsOptional() @IsBooleanString() EXPOSE_DEVELOPMENT_TOKENS?: string;
}
export function validateEnvironment(config: Record<string, unknown>) {
  const validated = plainToInstance(Environment, config, { enableImplicitConversion: true });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length) throw new Error('Invalid environment configuration');
  if (validated.NODE_ENV === 'production' && !validated.CORS_ORIGINS?.trim()) throw new Error('CORS_ORIGINS must name approved browser origins in production');
  if (validated.NODE_ENV === 'production' && validated.EXPOSE_DEVELOPMENT_TOKENS === 'true') throw new Error('EXPOSE_DEVELOPMENT_TOKENS cannot be enabled in production');
  return validated;
}
