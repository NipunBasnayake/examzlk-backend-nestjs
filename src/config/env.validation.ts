import { plainToInstance } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Min, validateSync } from 'class-validator';
class Environment {
  @IsIn(['development', 'test', 'production']) NODE_ENV!: string;
  @IsInt() @Min(1) PORT!: number;
  @IsString() @IsNotEmpty() API_PREFIX!: string;
  @IsString() @IsNotEmpty() DATABASE_URL!: string;
  @IsString() @IsNotEmpty() JWT_ACCESS_SECRET!: string;
  @IsString() @IsNotEmpty() JWT_REFRESH_SECRET!: string;
  @IsOptional() @IsString() CORS_ORIGINS?: string;
}
export function validateEnvironment(config: Record<string, unknown>) {
  const validated = plainToInstance(Environment, config, { enableImplicitConversion: true });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length) throw new Error('Invalid environment configuration');
  return validated;
}
