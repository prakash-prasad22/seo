import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export interface RequestContext {
  correlationId: string;
  ip?: string;
  userAgent?: string;
  actorId?: number;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();
export const ctx = () => requestContext.getStore();

const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/** Assigns/propagates X-Request-Id and stores per-request context. */
export function correlationMiddleware(req: Request & { id?: string }, res: Response, next: NextFunction) {
  const incoming = req.headers['x-request-id'];
  const correlationId = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
  req.id = correlationId;
  res.setHeader('X-Request-Id', correlationId);
  requestContext.run(
    { correlationId, ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '').slice(0, 500) },
    () => next(),
  );
}
