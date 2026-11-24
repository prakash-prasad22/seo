# Database documentation

MySQL 8.4 (InnoDB, utf8mb4, server time zone UTC) managed with Prisma 6. Schema: `packages/db/prisma/schema.prisma`. **97 tables.**

- Full column-level reference: [database/TABLES.md](database/TABLES.md) (generated)
- ER diagrams per module: [database/ER_DIAGRAMS.md](database/ER_DIAGRAMS.md) (generated)

## 1. Conventions

| Concern | Decision |
|---|---|
| Primary keys | `INT UNSIGNED AUTO_INCREMENT` `id` on every table (except `currencies`, keyed by ISO code, and pure join tables with composite PKs) |
| Public identifiers | `publicId CHAR(36)` UUID on every record exposed to clients/freelancers or in URLs (users, clients, projects, tasks, invoices, payments, files, tickets, jobs, applications, assignments, payouts…) — internal ids never appear in portal URLs, preventing enumeration |
| Money | `DECIMAL(19,4)` + `currencyCode CHAR(3)` FK → `currencies` (INR, USD, GBP, AED, EUR, AUD, CAD, SGD seeded). Arithmetic in application code uses decimal.js (never floats); amounts are converted to minor units only at gateway boundaries |
| Time | `DATETIME(3)` in UTC; business dates (`dueDate`, `startDate`) are `DATE` |
| Soft delete | `deletedAt` on content (pages, services, blog, portfolio, case studies, location pages), CRM (leads, clients), projects, jobs, freelancer profiles, users, files, comments |
| Enumerations | Native MySQL ENUMs via Prisma enums (statuses, types) |
| JSON | Only for flexible content/config: page sections, location schema settings & quality report, report metrics, audit diffs, webhook payloads, invoice snapshots, settings values. Never for relational business data |
| Naming | snake_case table names (`@@map`), camelCase columns |

## 2. Modules and tables

| Module | Tables |
|---|---|
| Organization & settings | organizations, organization_settings, system_settings, api_integration_settings, integration_health_checks |
| Auth & users | users, user_profiles, roles, permissions, role_permissions, user_roles, sessions, email_verification_tokens, password_reset_tokens, login_attempts |
| Files | files (single index for public media and private files) |
| Website CMS | pages, page_sections, content_revisions, menus, menu_items, faqs, media_folders, media_assets, url_redirects, industries |
| Location SEO | countries, states, cities, location_pages, location_page_services, location_page_faqs, location_page_case_studies, location_page_testimonials, location_page_links |
| Services | service_categories, services, service_features, service_faqs, pricing_plans, pricing_plan_features |
| Blog | blog_categories, blog_tags, blog_posts, blog_post_tags |
| Portfolio | portfolio_items, case_studies, testimonials |
| CRM | lead_sources, leads, lead_activities, lead_notes, contact_submissions |
| Clients | clients, client_contacts, client_services |
| Projects | projects, project_members, milestones, tasks, task_assignments, project_comments, reports, report_files |
| Freelancers | freelancer_profiles, skills, freelancer_skills, freelancer_portfolio_items, job_categories |
| Jobs & work | jobs, job_skills, job_applications, application_status_history, freelancer_assignments, freelancer_contracts, task_submissions, task_submission_files, task_revisions |
| Finance | currencies, tax_rates, invoice_sequences, invoices, invoice_items, invoice_status_history, payment_orders, payments, payment_webhook_events, refunds, financial_transactions, freelancer_payouts, payout_items |
| Support & messaging | support_tickets, ticket_messages, notifications, notification_preferences, email_logs |
| Audit | audit_logs |

## 3. Important design decisions (vs. a naive design)

1. **Companies/organization** (`organizations`, `organization_id` on business tables) — single-tenant today, ready for multi-organization later without re-keying.
2. **Separate `invoice_items`**, `invoice_status_history`, **immutable issued invoices** (edits only while DRAFT; corrections via void/refund). Seller and buyer details are **snapshotted** into the invoice at issue time so later profile edits never alter historical invoices.
3. **Gapless invoice numbering** via `invoice_sequences` (one row per prefix + Indian fiscal year), incremented inside the issuing transaction (row lock).
4. **Payment orders ≠ payments.** `payment_orders` represent server-created gateway orders (amount fixed from the invoice); `payments` exist only after verification (`verificationSource` = SIGNATURE / WEBHOOK / MANUAL). Unique `(provider, providerPaymentId)` makes recording idempotent.
5. **`payment_webhook_events`** stores every signature-verified event with unique `(provider, eventId)` → duplicates are rejected at the database level.
6. **`refunds`** with unique `(provider, providerRefundId)`; refunds initiated from gateway dashboards are also captured.
7. **`financial_transactions` ledger** — append-only (no `updatedAt`); every payment, refund and payout writes a CREDIT/DEBIT row; corrections use `REVERSAL` rows (`reversesId` unique).
8. **Freelancer contracts**, **work submissions with versions** (`unique(assignmentId, version)`) and **revision requests** keep a complete delivery history.
9. **Job applications** unique per `(jobId, freelancerId)` → duplicate applications impossible; full `application_status_history`.
10. **Payout items** link payouts to assignments; the service prevents paying more than the agreed amount across non-cancelled payouts.
11. **Files table** stores metadata, checksum, visibility and ownership (project/client/uploader) for access control; binary data lives in S3.
12. **Location page quality data** (`qualityScore`, `qualityReport`) and `content_revisions` snapshots support review before publishing and change tracking.
13. **Sessions table** stores only SHA-256 hashes of tokens; revocation is a column update.
14. **Encrypted fields**: `freelancer_profiles.payoutDetailsEncrypted`, `api_integration_settings.encryptedSecrets` (AES-256-GCM).

## 4. Indexing strategy

- Every FK is indexed (InnoDB requirement + join performance).
- Pagination-friendly composite indexes on common list filters, e.g. `leads(organizationId, status, createdAt)`, `invoices(clientId, status, createdAt)`, `projects(organizationId, status, updatedAt)`, `notifications(userId, readAt, createdAt)`, `location_pages(organizationId, status, updatedAt)`, `blog_posts(organizationId, status, publishedAt)`.
- Unique constraints on natural keys: emails, slugs per organization, invoice numbers, gateway ids, ticket numbers, project codes, `(jobId, freelancerId)`, `(provider, eventId)`.

## 5. Transactions & concurrency

| Operation | Protection |
|---|---|
| Record payment / refund | Interactive transaction, `SELECT … FOR UPDATE` on the invoice, READ COMMITTED, idempotent on gateway ids |
| Issue invoice | Transaction; sequence row update serializes numbering; conditional update `WHERE status='DRAFT'` |
| Mark payout paid | Conditional `updateMany WHERE status='APPROVED'` + ledger insert in one transaction |
| Select applicant | Transaction: capacity check, status history, assignment (+contract), project membership, job FILLED |
| Lead → client conversion | Transaction: client, optional portal user + invite token, contact, lead WON, activity |
| Registration | Transaction: user + client/contact or freelancer profile + skills |

## 6. Migrations

- Location: `packages/db/prisma/migrations/<timestamp>_<name>/migration.sql` (forward) and `down.sql` (rollback, written for every migration).
- Development: `pnpm db:migrate` (`prisma migrate dev`) — creates and applies migrations, regenerates the client.
- Production: `prisma migrate deploy` (runs as the one-shot `migrate` service before API/worker start).
- Status: `pnpm --filter @tsr/db migrate:status`.

| Migration | Description | Rollback |
|---|---|---|
| `20261124072357_init` | Initial schema (97 tables) | `down.sql` drops all tables — only valid for a fresh environment; in production restore a pre-migration backup |

**Rollback procedure** (any future migration): 1) take a backup (`backup.sh`), 2) stop API/worker, 3) apply that migration's `down.sql` with the `mysql` client, 4) delete its row from `_prisma_migrations`, 5) deploy the previous image tag. Prefer **expand/contract** migrations (add columns nullable → backfill → switch code → drop later) so rollbacks rarely need schema changes.

## 7. Seed data

`pnpm db:seed` is idempotent and creates: organization, 8 currencies, 60 permissions and 7 roles with their matrix, super admin (from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`; required in production), countries/states/cities (India, UAE, UK, US), GST/IGST/VAT tax rates, lead sources, 14 job categories, skills, 10 industries, 16 services in 4 categories, unpublished placeholder pricing plans, home page sections, placeholder About/legal pages (flagged + noindex), 5 honest FAQs, one genuine blog article, and **draft-only** placeholder testimonial/case study/portfolio item and a **draft, noindex** Patna location page for review.

## 8. Privacy

Personal data (users, leads, clients, freelancers) is only exposed through authorized endpoints. Logs and audit diffs redact passwords, tokens, hashes, signatures and payout details. Login attempts are pruned after 90 days; expired sessions/tokens after 30 days.
