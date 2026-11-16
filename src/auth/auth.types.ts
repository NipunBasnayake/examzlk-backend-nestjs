import type { Request } from 'express';

export interface AccessClaims { sub: string; sessionVersion: number; iat?: number; exp?: number }
export interface AuthenticatedRequest extends Request { user?: AccessClaims }
