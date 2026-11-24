import { config as loadDotenv } from 'dotenv';
import { resolve } from 'path';
import { z } from 'zod';

// Load the monorepo root .env (no-op in containers where env is injected)
loadDotenv({ path: resolve(__dirname, '../../../../.env') });
loadDotenv();

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

/** Values starting with REPLACE_WITH are treated as "not configured". */
const optionalSecret = z
  .string()
  .optional()
  .transform((v) => (!v || v.startsWith('REPLACE_WITH') ? undefined : v));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url(),
  API_PORT: z.coerce.number().default(4100),
  CORS_EXTRA_ORIGINS: z.string().optional().default(''),
  DATABASE_URL: z.string().startsWith('mysql://'),
  REDIS_URL: z.string().startsWith('redis'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  SESSION_TTL_HOURS: z.coerce.number().min(1).max(24 * 90).default(168),
  DATA_ENCRYPTION_KEY: optionalSecret,
  REVALIDATE_SECRET: z.string().min(8),
  COOKIE_DOMAIN: z.string().optional().transform((v) => v || undefined),
  WEB_INTERNAL_URL: z.string().url().default('http://localhost:3000'),

  S3_ENDPOINT: z.string().url().optional(),
  S3_PUBLIC_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY_ID: z.string(),
  S3_SECRET_ACCESS_KEY: z.string(),
  S3_FORCE_PATH_STYLE: bool,
  S3_PUBLIC_BUCKET: z.string(),
  S3_PRIVATE_BUCKET: z.string(),
  S3_PUBLIC_BASE_URL: z.string().url(),
  S3_AUTO_CREATE_BUCKETS: bool,
  MAX_UPLOAD_MB: z.coerce.number().min(1).max(500).default(25),

  EMAIL_PROVIDER: z.enum(['smtp', 'resend']).default('smtp'),
  EMAIL_FROM: z.string().default('The SEO Rush <no-reply@theseorush.com>'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  RESEND_API_KEY: optionalSecret,
  LEADS_NOTIFY_EMAIL: z.string().email().optional(),

  RAZORPAY_KEY_ID: optionalSecret,
  RAZORPAY_KEY_SECRET: optionalSecret,
  RAZORPAY_WEBHOOK_SECRET: optionalSecret,
  STRIPE_SECRET_KEY: optionalSecret,
  STRIPE_WEBHOOK_SECRET: optionalSecret,
  TURNSTILE_SECRET_KEY: optionalSecret,

  GOOGLE_SERVICE_ACCOUNT_JSON_BASE64: optionalSecret,
  GSC_SITE_URL: z.string().optional(),
  GA4_PROPERTY_ID: z.string().optional(),

  /** Development/test only: skip HTTP rate limiting (ignored when NODE_ENV=production) */
  DISABLE_RATE_LIMIT: bool,

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  OTEL_SERVICE_NAME: z.string().default('tsr-api'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast at startup with a readable message (never prints values)
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:\n' + parsed.error.issues.map((i) => ` - ${i.path.join('.')}: ${i.message}`).join('\n'));
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';

if (isProd) {
  const problems: string[] = [];
  if (!env.DATA_ENCRYPTION_KEY) problems.push('DATA_ENCRYPTION_KEY is required in production');
  if (env.SESSION_SECRET.startsWith('change-me')) problems.push('SESSION_SECRET must be changed in production');
  if (!env.APP_URL.startsWith('https://')) problems.push('APP_URL must use https in production');
  if (problems.length) {
    // eslint-disable-next-line no-console
    console.error('Production configuration errors:\n - ' + problems.join('\n - '));
    process.exit(1);
  }
}

export const allowedOrigins = [env.APP_URL, ...env.CORS_EXTRA_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)];
