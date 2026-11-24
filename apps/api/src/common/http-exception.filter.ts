import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { Prisma } from '@tsr/db';
import type { Request, Response } from 'express';

/**
 * Converts every error into the platform error envelope:
 * { error: { code, message, details? }, correlationId }
 * Internal error details are never leaked to clients.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    const correlationId = String(req.id ?? req.headers['x-request-id'] ?? '');

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';
    let details: unknown;

    if (exception instanceof ThrottlerException) {
      status = HttpStatus.TOO_MANY_REQUESTS;
      code = 'RATE_LIMITED';
      message = 'Too many requests, please slow down';
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as string | Record<string, unknown>;
      if (typeof body === 'object' && body && 'code' in body) {
        code = String(body.code);
        message = String(body.message);
        details = body.details;
      } else {
        code = HttpStatus[status] ?? 'ERROR';
        message = typeof body === 'string' ? body : String((body as { message?: unknown }).message ?? exception.message);
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        code = 'DUPLICATE';
        message = 'A record with these unique values already exists';
        details = { fields: exception.meta?.target };
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        code = 'NOT_FOUND';
        message = 'Resource not found';
      } else if (exception.code === 'P2003') {
        status = HttpStatus.CONFLICT;
        code = 'CONSTRAINT_VIOLATION';
        message = 'This record is referenced by other records or references a missing record';
      }
    }

    if (status >= 500) {
      this.logger.error({ err: exception, correlationId, path: req.url }, 'Unhandled error');
    }
    res.status(status).json({ error: { code, message, ...(details !== undefined ? { details } : {}) }, correlationId });
  }
}
