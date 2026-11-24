# Architecture

## 1. Overview

The SEO Rush platform is a **modular monolith**: one NestJS API (plus a worker process built from the same code), one Next.js application serving the public website and three dashboards, one MySQL database and one Redis instance. It is designed for horizontal scaling (stateless processes, shared session/cache/rate-limit state in Redis) without introducing microservices.

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| N[Nginx / CDN]
  N -->|/ , /admin, /client, /freelancer| W[Next.js web x N]
  N -->|/api/*| A[NestJS API x N]
  W -->|server-side fetch: public data ISR / private no-store| A
  A --> M[(MySQL 8.4)]
  A --> R[(Redis: sessions cache, rate limits, public cache, BullMQ)]
  A --> S[(S3-compatible storage)]
  K[Worker x N] --> M
  K --> R
  K -->|SMTP / Resend| E[Email]
  K -->|POST /api/revalidate| W
  P[Razorpay / Stripe] -->|signed webhooks| A
  A -->|orders, refunds, verification| P
```

## 2. Repository layout

```
apps/
  api/            NestJS API + worker (src/main.ts, src/worker.ts)
    src/common/   config, prisma, redis/cache, auth (session, guards, scopes), audit, errors, zod pipes, logging
    src/modules/  auth, users, settings, cms (generic CRUD), public, locations, leads, clients, projects,
                  reports, freelancers, jobs, finance (invoices, payments, webhooks, payouts), support,
                  notifications, email, storage, queue, dashboard, health
  web/            Next.js App Router
    src/app/(site)       public website (ISR)        src/app/(auth)   login/register/reset/verify
    src/app/admin        admin dashboard            src/app/client   client portal
    src/app/freelancer   freelancer portal          src/app/api/revalidate  on-demand ISR hook
    src/components       ui primitives, site sections, dashboard building blocks
    e2e/                 Playwright tests
packages/
  db/             Prisma schema, migrations (+ down.sql), seed, generated client
  shared/         permission catalogue, role matrix, enums, Zod schemas shared by web & API
infrastructure/   docker (dev + prod compose, Dockerfiles), nginx, deployment scripts
docs/             documentation (+ generated API/DB references)
tests/api/        API end-to-end tests (node:test)
```

**Deviation from the brief's suggested layout:** there is no separate `apps/worker`; the worker is a second entrypoint of the API build (`node dist/worker.js`) so queue processors reuse the same business services (e.g. the payment ledger) with zero duplication. `packages/types`, `validation`, `config` and `ui` were consolidated into `packages/shared` (types + validation) and `apps/web/src/components` (UI) to keep the workspace small; split them out when a second frontend appears.

## 3. Request flow & layering

1. **Nginx** terminates TLS, rate-limits `/api`, routes by path.
2. **API middleware**: correlation ID (`X-Request-Id`), Helmet security headers, cookie parser, JSON body limit 1 MB, structured pino logging with redaction.
3. **Guards (in order)**: Redis-backed throttler → `AuthGuard` (session cookie → actor, cached 60 s in Redis) → `CsrfGuard` (Origin + double-submit token) → `PermissionsGuard` (`@Perms(...)`, any-of).
4. **Controllers** validate input with Zod (`ZBody`/`ZQuery`), call **services**; services enforce row-level access with **scope helpers** (`projectScope`, `invoiceScope`, …) and write **audit logs**.
5. **Global exception filter** converts all errors to `{ error: { code, message, details? }, correlationId }`.

Business rules live only in API services; the web app is a thin client (UI permission checks are cosmetic).

## 4. Next.js rendering strategy

| Area | Rendering | Caching |
|---|---|---|
| Public pages (`(site)`) | Server components | ISR (`revalidate` 120–600 s) + on-demand `revalidateTag` from the worker after CMS writes; data fetched without cookies so private data can never enter shared cache |
| Location / service / blog detail | SSG via `generateStaticParams` + `dynamicParams` | Same as above |
| Admin / client / freelancer | Server layout checks session, client components fetch from `/api/v1` | `Cache-Control: private, no-store`, `X-Robots-Tag: noindex` |
| Multi-instance | `cache-handler.js` stores ISR entries and tag invalidations in Redis (`NEXT_CACHE_REDIS=true`) | shared |

Middleware handles admin-managed redirects (map cached 2 min per instance) and fast login redirects for portals.

## 5. Background jobs (BullMQ)

| Queue | Producer | Job | Retry |
|---|---|---|---|
| `email` | EmailService | Deliver email via SMTP/Resend, update `email_logs` | 5 × exponential (5 s base) |
| `payment-webhooks` | Webhook ingest | Apply verified Razorpay/Stripe events to the ledger (idempotent) | 5 × exponential |
| `revalidate` | CMS/location/job writes | POST to Next.js `/api/revalidate` | 3 × |
| `maintenance` | Job schedulers | `mark-overdue` (daily 00:15 UTC), `reconcile-payments` (every 15 min), `cleanup` sessions/tokens (daily) | — |

Schedulers use `upsertJobScheduler`, so running several worker replicas does not duplicate jobs. Workers drain gracefully on SIGTERM (`enableShutdownHooks`).

## 6. Caching

- **Sessions**: actor cache `sess:<sha256>` 60 s; invalidated on logout, revocation, role/status/profile change.
- **Public API data**: `public:*` keys (TTL 120–3600 s) invalidated on any CMS write (`invalidatePrefix('public:')`).
- **Rate limits**: `thr:*` counters (shared across API instances).
- Private client/freelancer data is never cached in shared keys.

## 7. Scalability notes

- API and web are stateless; scale replicas behind Nginx (`least_conn`).
- Connection pool per process = `connection_limit` in `DATABASE_URL`; keep `replicas × limit < max_connections`.
- Invoice numbers use a row-locked counter; ledger writes lock the invoice row (`SELECT … FOR UPDATE`, READ COMMITTED) — safe with many instances.
- Webhook dedupe relies on the `(provider, eventId)` unique index, not in-memory state.

## 8. Observability

- JSON logs (pino) with correlation ID, actor ID, redacted cookies/tokens/signatures.
- `GET /api/health` (liveness), `GET /api/health/ready` (MySQL + Redis).
- OpenTelemetry traces (HTTP + Express) when `OTEL_EXPORTER_OTLP_ENDPOINT` is set.
- Integration health page (`/admin/settings` → Integrations) records checks in `integration_health_checks`.

## 9. Key assumptions (documented per the brief)

1. No 51-table blueprint was supplied; the schema was designed from the module list (97 tables).
2. International gateway: **Stripe** (Checkout + webhooks) behind a provider abstraction; Razorpay for INR.
3. Freelancer payouts are **recorded manually** with maker-checker approval (no RazorpayX/escrow in v1).
4. Indian invoices use GST (CGST+SGST halves for intra-state, IGST otherwise) and numbering `TSR/<FY>/<0001>`.
5. Email via SMTP (Mailpit locally) or Resend.
6. Single-VPS Docker deployment with Nginx; managed MySQL/Redis/S3 are drop-in replacements.
7. MinIO's Docker images are no longer publicly published, so local S3 uses **SeaweedFS**; any S3-compatible service works in production (AWS S3, Cloudflare R2, Wasabi…).
