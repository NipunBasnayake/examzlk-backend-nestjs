import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

type CorrelatedRequest = Request & { requestId?: string };

const SENSITIVE_KEY = /password|secret|token|cookie|authorization|credential|hash/i;
const SENSITIVE_VALUE = /(postgres(?:ql)?|mysql|mongodb(?:\+srv)?:\/\/[^\s]+:\S+@)/i;

function redactText(value: string): string {
  return value
    .replace(/(postgres(?:ql)?(?:\+[^:]+)?:\/\/[^:]+:)[^@\s]+@/gi, '$1[REDACTED]@')
    .replace(/(password|secret|token|authorization|cookie)(\s*[=:]\s*)[^,\s]+/gi, '$1$2[REDACTED]');
}

function safeValue(value: unknown, key?: string): unknown {
  if (key && SENSITIVE_KEY.test(key)) return '[REDACTED]';
  if (typeof value === 'string') return SENSITIVE_VALUE.test(value) ? redactText(value) : value;
  if (Array.isArray(value)) return value.map((item) => safeValue(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([entryKey, entryValue]) => [entryKey, safeValue(entryValue, entryKey)]));
  }
  return value;
}

function prismaDiagnostic(exception: unknown): Record<string, unknown> | null {
  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    return { type: exception.name, code: exception.code, message: redactText(exception.message), meta: safeValue(exception.meta) };
  }
  if (exception instanceof Prisma.PrismaClientValidationError || exception instanceof Prisma.PrismaClientInitializationError || exception instanceof Prisma.PrismaClientUnknownRequestError || exception instanceof Prisma.PrismaClientRustPanicError) {
    return { type: exception.name, message: redactText(exception.message) };
  }
  return null;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);
  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<CorrelatedRequest>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = exception instanceof HttpException && status < 500 ? exception.getResponse() : 'Internal server error';
    const requestId = request.requestId ?? 'unavailable';
    if (status >= 500) {
      const diagnostic = prismaDiagnostic(exception);
      this.logger.error(JSON.stringify({
        requestId,
        method: request.method,
        path: request.path,
        status,
        error: exception instanceof Error ? exception.name : 'UnknownError',
        ...(diagnostic ? { prisma: diagnostic } : {}),
      }));
    }
    response.status(status).json({ statusCode: status, message, path: request.path, requestId, timestamp: new Date().toISOString() });
  }
}
