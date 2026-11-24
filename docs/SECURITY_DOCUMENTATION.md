# Security documentation

## 1. Authentication

| Control | Implementation |
|---|---|
| Password hashing | Argon2id (19 MiB memory, t=2, p=1 — OWASP baseline) via `@node-rs/argon2` |
| Password policy | ≥10 chars with upper, lower case and a digit (shared Zod schema on client and server) |
| Sessions | 256-bit random token in HTTP-only, `SameSite=Lax`, `Secure` (prod) cookie `tsr_session`; only its SHA-256 hash is stored in `sessions`; sliding expiry (default 7 days), touched at most every 5 min |
| Revocation | Logout, "sign out other devices", per-session revoke, automatic revoke on password change/reset and on suspension; Redis actor cache (60 s) is purged immediately |
| Account enumeration | Login returns a generic error and burns equivalent hashing time for unknown emails; registration and forgot-password return identical responses for existing emails (existing owners get a notice email instead) |
| Brute force | Per-account lockout (5 failures → 15 min), per-IP failure ceiling (30 / 15 min), throttling (login 10/min, register 5/min, forgot 5/min) shared across instances in Redis, Nginx edge limit |
| Email verification | Required before any permission is granted (unverified users get an empty permission set) |
| Reset tokens | 256-bit, hashed at rest, single-use, 1 h expiry (invites 7 days); all outstanding tokens invalidated on use |

## 2. Authorization (RBAC + ownership)

- 60 permissions (`packages/shared/src/permissions.ts`) mapped to 7 roles: Super Admin, Admin, Manager, SEO Manager, Content Manager, Freelancer, Client. See `/admin/roles` for the live matrix.
- Every controller method declares `@Perms(...)`; `PermissionsGuard` enforces it globally — UI hiding is cosmetic only.
- **Row-level scopes** (`apps/api/src/common/auth/scope.ts`) are applied to every portal query: clients see only records of client accounts they are a contact of; freelancers only their own assignments/payouts and projects they are assigned to. Out-of-scope lookups return **404** (no existence leak).
- Clients never see draft invoices, unpublished reports, internal tasks/comments or project budgets; freelancers never see client invoices.
- Privilege escalation guards: only Super Admins can grant Admin/Super Admin; the last Super Admin cannot be removed; users cannot suspend themselves; portal roles cannot be assigned to staff.
- Freelancers can apply/work only after **admin approval**; payouts require **maker-checker** (creator ≠ approver, Super Admin override audited).

Verified by automated tests: unauthenticated access (401), cross-client project/invoice/comment/ticket/notification access (404), cross-freelancer assignment/payout access, content-manager publish/finance denial, role escalation denial, session replay after logout.

## 3. Web security

| Threat | Mitigation |
|---|---|
| CSRF | SameSite=Lax cookies + Origin/Referer allow-list (mandatory in production) + signed double-submit token (`X-CSRF-Token` must equal HMAC-signed `tsr_csrf` cookie) |
| XSS | React escaping; CMS Markdown rendered server-side and sanitized with `sanitize-html` (allow-list, no scripts/handlers, external links `rel=noopener`); JSON-LD escapes `<`; SVG/HTML uploads rejected |
| SQL injection | Prisma parameterized queries; the few raw queries use tagged templates (parameterized) |
| Input validation | Zod on every body/query (strips unknown keys, enforces lengths/enums/formats) |
| Security headers | Helmet on API (strict CSP `default-src 'none'`, `frame-ancestors 'none'`, HSTS in prod), Next.js headers (nosniff, DENY framing, referrer policy, permissions policy, HSTS), Nginx HSTS |
| Clickjacking | `X-Frame-Options: DENY` / `frame-ancestors 'none'` |
| Open redirect | Login `next` only accepts same-site paths within the user's own portal |
| Spam | Honeypot field, rate limits, Cloudflare Turnstile (when configured), lead de-duplication |
| Indexing of private areas | Portals send `X-Robots-Tag: noindex` and `Cache-Control: private, no-store`; robots.txt disallows them; non-HTTPS environments disallow all crawling |

## 4. Files

- Uploads go through the API (multer memory storage, 25 MB default limit) and are validated by **extension + magic bytes** against a per-category allow-list (images, PDF, Office, ZIP, MP4…). SVG/HTML are rejected.
- Random UUID object keys; SHA-256 checksum stored.
- Public media → public bucket (CDN); everything else → private bucket, downloadable only via **5-minute presigned URLs** issued after the `canRead` authorization check; downloads are audit-logged.

## 5. Payments

- Amounts are always computed server-side from the invoice; the browser never supplies an amount.
- Razorpay checkout callbacks: HMAC-SHA256 signature verification (constant-time compare) **and** server-side fetch of the payment to confirm captured status, order, amount and currency.
- Webhooks: raw-body signature verification (Razorpay HMAC; Stripe `t=…,v1=…` with 5-minute replay tolerance); invalid signatures rejected and logged; events stored once (unique `(provider, eventId)`); processing idempotent (unique `(provider, providerPaymentId)`, refunds by provider id) with row locks.
- No payment/payout is marked successful without verification (gateway signature/webhook, or an audited manual entry with bank reference by a finance user).
- Ledger (`financial_transactions`) is append-only; invoices immutable once issued.
- Gateway secrets live only in server environment variables; the browser receives only the Razorpay key id.

## 6. Data protection

- Secrets: environment variables only (validated at startup; production refuses to boot with default `SESSION_SECRET`, missing `DATA_ENCRYPTION_KEY`, or non-HTTPS `APP_URL`). `REPLACE_WITH_*` placeholders are treated as "not configured".
- Encryption at rest (application level): AES-256-GCM for freelancer payout details and integration secrets; revealing payout details is permission-gated and audited.
- Log redaction: cookies, authorization, CSRF and signature headers, passwords, tokens and secrets are redacted in pino logs and audit diffs.
- Audit log: logins/logouts, registrations, verifications, password changes/resets, role/status changes, CMS/location changes and publishing, lead conversions, invoice issue/void, payments, refunds, payouts, file uploads/downloads/deletions, contract responses.

## 7. Known limitations / recommendations before launch

1. Configure Turnstile, gateway and email credentials; run the gateway sandboxes end-to-end (see DEVELOPMENT_STATUS).
2. Consider MFA (TOTP) for staff accounts — not implemented in v1.
3. Add malware scanning (e.g. ClamAV) for uploaded files if clients upload third-party documents.
4. Set up WAF/CDN (Cloudflare) in front of Nginx; restrict MySQL/Redis to the private network.
5. Commission an external penetration test before handling live payments.
