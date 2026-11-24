# The SEO Rush — Digital Agency Platform

Public marketing website, admin dashboard, client portal and freelancer portal for **The SEO Rush** (theseorush.com), built as one modular monolith:

| App | Stack | Path |
|---|---|---|
| Website + portals | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, Radix/shadcn-style UI | `apps/web` |
| REST API (`/api/v1`) | NestJS 11, Zod validation, Swagger | `apps/api` |
| Background worker | Same codebase as API (`dist/worker.js`), BullMQ on Redis | `apps/api/src/worker*` |
| Database | MySQL 8.4 + Prisma 6 (97 tables, migrations) | `packages/db` |
| Shared contracts | Permissions, enums, Zod schemas | `packages/shared` |

## Quick start (local development)

Prerequisites: Node 22+, pnpm 10+, Docker.

```bash
cp .env.example .env                 # dev defaults work as-is
pnpm install
pnpm infra:up                        # MySQL 8.4, Redis, S3 (SeaweedFS), Mailpit
pnpm --filter @tsr/shared build
pnpm db:migrate                      # applies migrations + generates Prisma client
pnpm db:seed                         # roles, permissions, currencies, geography, services, placeholder content, super admin
pnpm dev                             # web :3000, API :4100 (+ run worker: pnpm --filter @tsr/api dev:worker)
```

| URL | What |
|---|---|
| http://localhost:3000 | Website |
| http://localhost:3000/login | Sign in (seeded super admin: `admin@theseorush.local` / `ChangeMe!2026x` — **change immediately**) |
| http://localhost:4100/api/docs | Swagger UI |
| http://localhost:8025 | Mailpit (all emails in dev: verification, reset, invites) |

> On this development machine ports 3000 and 4000/6379 were already used by another project, so the local `.env` uses web **3100**, API **4100**, Redis **6380**.

## Tests

```bash
pnpm --filter @tsr/api test                                    # unit tests (money, quality gate, signatures, crypto, uploads)
API_URL=http://localhost:4100 APP_URL=http://localhost:3000 node --test tests/api/e2e.test.mjs   # API end-to-end (needs running stack)
BASE_URL=http://localhost:3000 pnpm --filter @tsr/web test:e2e # Playwright browser tests (desktop + mobile)
```

## Documentation

| Document | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, request flow, modules, caching, queues |
| [docs/DATABASE_DOCUMENTATION.md](docs/DATABASE_DOCUMENTATION.md) | Schema design, decisions, migrations & rollback ([tables](docs/database/TABLES.md), [ER diagrams](docs/database/ER_DIAGRAMS.md)) |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Conventions, auth, errors, status of every API ([full inventory](docs/api/ENDPOINTS.md)) |
| [docs/SECURITY_DOCUMENTATION.md](docs/SECURITY_DOCUMENTATION.md) | Auth, RBAC, data isolation, CSRF, payments security |
| [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Production deployment, DNS, TLS, backups, monitoring, rollback |
| [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) | What is done, tested, pending, known issues |
| [docs/THE_SEO_RUSH_COMPLETE_TECHNICAL_AND_DEPLOYMENT_DOCUMENTATION.pdf](docs/THE_SEO_RUSH_COMPLETE_TECHNICAL_AND_DEPLOYMENT_DOCUMENTATION.pdf) | Consolidated PDF |

Regenerate reference docs and the PDF (API must be running): `node apps/web/scripts/generate-docs.mjs && node apps/web/scripts/build-pdf.mjs`.
