import { HttpException, HttpStatus } from '@nestjs/common';

/** Application error with a stable machine-readable code. */
export class AppError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super({ code, message, details }, status);
  }
}

export const NotFound = (what = 'Resource') => new AppError(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} not found`);
export const Forbidden = (msg = 'You do not have permission to perform this action') =>
  new AppError(HttpStatus.FORBIDDEN, 'FORBIDDEN', msg);
export const Unauthorized = (msg = 'Authentication required') => new AppError(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', msg);
export const BadRequest = (msg: string, details?: unknown) => new AppError(HttpStatus.BAD_REQUEST, 'BAD_REQUEST', msg, details);
export const Conflict = (msg: string, details?: unknown) => new AppError(HttpStatus.CONFLICT, 'CONFLICT', msg, details);
export const Unprocessable = (msg: string, details?: unknown) =>
  new AppError(HttpStatus.UNPROCESSABLE_ENTITY, 'UNPROCESSABLE', msg, details);
export const NotConfigured = (integration: string) =>
  new AppError(HttpStatus.SERVICE_UNAVAILABLE, 'INTEGRATION_NOT_CONFIGURED', `${integration} is not configured. Add credentials to the environment.`);
export const TooMany = (msg = 'Too many requests, please try again later') =>
  new AppError(HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED', msg);
