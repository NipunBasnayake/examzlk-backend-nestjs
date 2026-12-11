import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';

type CorrelatedRequest = Request & { requestId?: string };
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
    if (status >= 500) this.logger.error(JSON.stringify({ requestId, method: request.method, path: request.path, status, error: exception instanceof Error ? exception.name : 'UnknownError' }));
    response.status(status).json({ statusCode: status, message, path: request.path, requestId, timestamp: new Date().toISOString() });
  }
}
