# Development status

_Last updated: 2026-11-24_

## Summary

All eight planned phases have been implemented in one pass, at the owner's request. Everything listed as **tested** below was run successfully on the development machine. Payment gateways, Resend, Turnstile and Google APIs have **not** been exercised against live services, because no credentials were provided. Nothing has been deployed to theseorush.com.

## Test results (latest run)

| Suite | Command | Result |
|---|---|---|
| API unit tests (Jest): money and GST math, fiscal year, invoice status derivation, location quality gate (thin, placeholder, city-swap duplicate, duplicate metadata), Stripe signature (valid, tampered, replay, missing), CSRF token signing, AES-GCM tamper detection, upload magic-byte validation | `pnpm --filter @tsr/api test` | **19 / 19 passed** |
| API end-to-end (node:test against the running stack and Mailpit) | `node --test tests/api/e2e.test.mjs` | **25 / 25 passed**, repeatable across consecutive runs |
| Browser end-to-end (Playwright, desktop and Pixel 7) | `pnpm --filter @tsr/web test:e2e` | **34 / 34 passed** |
| Type checks | `tsc --noEmit` (API, web) | clean |
| Production builds | `nest build`, `next build` | success (42 statically generated pages) |
| Docker images | `api.Dockerfile`, `web.Dockerfile` | build OK; containers boot and pass readiness against MySQL and Redis |

The API end-to-end suite covers:
- 401s on anonymous requests
- CSRF (missing token, cross-origin)
- generic login errors and structured validation errors
- public visibility rules
- contact form and honeypot
- client registration, then email verification (read from Mailpit), then login
- lead → client conversion with a portal invite
- project workflow, including the client review step
- S3 file upload, presigned download, spoofed-file rejection and cross-client denial
- the report draft and publish rules
- cross-client isolation
- the invoice lifecycle: GST totals, numbering, immutability, PDF, manual payment, duplicate references, void rules, refunds and the ledger
- refusal to create payment orders without credentials, and webhook signature rejection
- the full freelancer lifecycle, from registration through approval, unique applications, contracts, submissions and revisions to a maker-checker payout
- cross-freelancer isolation
- the location quality gate, noindex duplicates, bulk confirmation and reserved slugs
- the testimonial consent rule
- ticket privacy and internal notes
- notification scoping
- dashboard metrics
- content-manager RBAC and privilege escalation
- server-side session revocation and replay

## Completed modules

| Phase | Module | Status |
|---|---|---|
| 1 | Monorepo (pnpm and Turborepo), Docker dev stack, env validation, Prisma schema (97 tables) and migration, seed | ✅ |
| 1 | Auth: registration (client and freelancer), email verification, login, logout, password reset and change, session management, lockout, rate limits | ✅ tested |
| 1 | RBAC (60 permissions, 7 roles), row-level scopes, CSRF, audit log, structured logging, correlation IDs, graceful shutdown | ✅ tested |
| 2 | Design system (tokens, light and dark themes, components), public site, navigation (mega menu and mobile), homepage (all sections), contact forms | ✅ tested |
| 3 | CMS (pages, homepage sections, FAQs, industries, media library), blog, portfolio, case studies, testimonials, SEO (metadata, canonical, robots, JSON-LD, sitemap, redirects), location SEO system | ✅ |
| 4 | Admin dashboard with live metrics and charts, CRM and leads, clients, client services, users and roles, settings, audit logs | ✅ |
| 5 | Client portal, projects, milestones, tasks (board), messages, reports, files | ✅ |
| 6 | Freelancer portal, registration, profile and uploads, jobs, applications, assignments, contracts, submissions and revisions | ✅ tested |
| 7 | Invoices (GST, numbering, PDF), Razorpay and Stripe adapters, webhooks, reconciliation, refunds, ledger, payouts, notifications, support tickets | ✅ (gateways awaiting credentials) |
| 8 | Security hardening, Dockerfiles, production compose, Nginx, CI, backup and restore scripts, documentation and PDF | ✅ |

## Pending, or awaiting credentials or business input

| Item | What's needed |
|---|---|
| Razorpay live or test-mode verification | API keys and webhook secret, then a sandbox payment and refund end to end |
| Stripe test-mode verification | Secret key and webhook signing secret (Stripe CLI `stripe listen`) |
| Resend email | API key, plus verified domain (SPF and DKIM) |
| Cloudflare Turnstile | Site and secret keys (the widget appears automatically once the site key is set) |
| Google Search Console, GA4 and Maps | Not implemented beyond configuration placeholders and health entries (planned) |
| Business content | Legal name, GSTIN, address, contact details, real pricing, About page, legal pages (reviewed by counsel), portfolio, case studies and testimonials with consent, genuine location page content |
| Staff MFA | Not implemented (recommended) |
| Malware scanning for uploads | Not implemented (recommended) |
| Performance, accessibility and SEO audits | Not run. No Lighthouse or Core Web Vitals scores are claimed. Run Lighthouse on staging. |
| Load testing | Not run |
| Production deployment | Not performed. It requires authorization, server access, DNS and credentials. |

## Known issues and limitations

1. The admin CMS forms for nested structures (homepage sections) use a validated JSON editor rather than bespoke visual editors.
2. Query parameters for list endpoints are not individually described in OpenAPI. They follow the common pagination contract documented in API_DOCUMENTATION.
3. Generic CMS resources use numeric IDs in admin URLs. Portal-facing resources use UUIDs.
4. On Windows development machines, `next build` with `output: standalone` needs symlink rights, so standalone mode is enabled only in Docker (`NEXT_STANDALONE=true`).
5. Locally, MinIO was replaced by SeaweedFS, because MinIO's public Docker images are no longer published.
6. Rate limiting can be disabled for repeated local test runs with `DISABLE_RATE_LIMIT=true`. This is ignored in production.
7. Report data such as GSC metrics and keyword rankings is entered or imported manually (CSV). Automated pulls from GSC and GA4 are planned.
8. Freelancer payouts are recorded manually with maker-checker approval. There is no automated disbursement or escrow in v1, by design.

## Database migrations

| Migration | Applied (dev) | Rollback |
|---|---|---|
| `20261124072357_init` | ✅ | `down.sql` (drops all 98 tables, including the Prisma migrations table). Use only on fresh environments. |

## API status

314 operations across 218 paths. See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) §6 for the implemented, tested and awaiting-credentials classification, and [docs/api/ENDPOINTS.md](docs/api/ENDPOINTS.md) for the full inventory.

## Next steps

1. Provide gateway, email and Turnstile credentials, then run the sandbox payment and refund flows and record the results here.
2. Replace placeholder business content and publish reviewed location pages.
3. Provision staging (same compose file), run Lighthouse, axe and load tests, and fix any findings.
4. Add staff MFA and upload malware scanning.
5. Implement GSC and GA4 adapters for automatic report metrics.
6. Production go-live, following DEPLOYMENT_GUIDE.md.
