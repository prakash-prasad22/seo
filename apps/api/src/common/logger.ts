import { RequestMethod } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { env, isProd } from '../config/env';

const prettyAvailable = (() => {
  try {
    require.resolve('pino-pretty');
    return true;
  } catch {
    return false;
  }
})();

/** Structured JSON logs with correlation ids and sensitive-field redaction. */
export const loggerModule = LoggerModule.forRoot({
  forRoutes: [{ path: '{*path}', method: RequestMethod.ALL }],
  pinoHttp: {
    level: env.LOG_LEVEL,
    genReqId: (req) => (req as { id?: string }).id ?? '',
    customProps: (req) => ({ correlationId: (req as { id?: string }).id, actorId: (req as { actor?: { userId: number } }).actor?.userId }),
    redact: {
      paths: [
        'req.headers.cookie',
        'req.headers.authorization',
        'req.headers["x-csrf-token"]',
        'req.headers["x-razorpay-signature"]',
        'req.headers["stripe-signature"]',
        'res.headers["set-cookie"]',
        '*.password',
        '*.passwordHash',
        '*.token',
        '*.secret',
      ],
      censor: '[REDACTED]',
    },
    serializers: {
      req: (req: { id: string; method: string; url: string }) => ({ id: req.id, method: req.method, url: req.url?.split('?')[0] }),
    },
    autoLogging: { ignore: (req) => !!req.url?.startsWith('/api/health') },
    transport: isProd || !prettyAvailable ? undefined : { target: 'pino-pretty', options: { singleLine: true, translateTime: 'SYS:HH:MM:ss' } },
  },
});
