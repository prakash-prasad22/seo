# API documentation

- Base URL: `https://theseorush.com/api/v1` (dev: `http://localhost:4100/api/v1`)
- OpenAPI 3: `/api/docs` (UI) and `/api/docs-json` (disabled in production unless `SWAGGER_ENABLED=true`); a snapshot is committed at [api/openapi.json](api/openapi.json)
- **Complete endpoint inventory (314 operations, generated from the code): [api/ENDPOINTS.md](api/ENDPOINTS.md)** — method, path, auth, required permission, parameters and request body fields for every endpoint.

## 1. Authentication

| Step | Request |
|---|---|
| Get CSRF token | `GET /auth/csrf` → sets `tsr_csrf` cookie, returns `{ csrfToken }` |
| Sign in | `POST /auth/login { email, password }` + header `X-CSRF-Token` → sets HTTP-only `tsr_session` cookie, returns `{ user, csrfToken }` |
| Current user | `GET /auth/me` → `{ user: SessionUser \| null }` |
| Sign out | `POST /auth/logout` (revokes the session server-side) |

All non-GET requests require `X-CSRF-Token` equal to the `tsr_csrf` cookie and (in production) a same-site `Origin`. Exceptions: payment webhooks (signature-authenticated) and the redirect hit counter.

`SessionUser = { id, email, fullName, userType: STAFF|CLIENT|FREELANCER, status, emailVerified, avatarUrl, roles[], permissions[] }`

## 2. Conventions

- JSON in/out; validation with Zod. Lists accept `page` (1+), `pageSize` (≤100), `search`, `sort`, `order` (`asc|desc`) and module filters; they return `{ data: T[], meta: { page, pageSize, total, totalPages } }`.
- Resources exposed to portals are addressed by `publicId` (UUID); CMS resources under `/admin/<resource>/:id` use numeric ids.
- Money is returned as decimal strings (e.g. `"16800.0000"`) with an ISO `currencyCode`.
- Dates are ISO-8601 UTC.
- Every response carries `X-Request-Id`; include it when reporting issues.

## 3. Errors

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "Request validation failed", "details": [{ "path": "email", "message": "Enter a valid email address" }] }, "correlationId": "…" }
```

| HTTP | code | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED`, `BAD_REQUEST`, `SIGNATURE_INVALID`, `PAYMENT_MISMATCH` | Invalid input |
| 401 | `UNAUTHORIZED` | No/expired session |
| 403 | `FORBIDDEN`, `CSRF_TOKEN`, `CSRF_ORIGIN`, `ACCOUNT_INACTIVE` | Not allowed |
| 404 | `NOT_FOUND` | Missing **or not visible to you** (cross-tenant access returns 404 to avoid leaking existence) |
| 409 | `CONFLICT`, `DUPLICATE` | Unique constraint / state conflict (e.g. duplicate application) |
| 422 | `UNPROCESSABLE` | Business rule violated (e.g. publish blocked by quality gate, invoice immutable) |
| 423 | `ACCOUNT_LOCKED` | Too many failed logins |
| 429 | `RATE_LIMITED` | Rate limit |
| 503 | `INTEGRATION_NOT_CONFIGURED` | Payment/email provider credentials missing |

## 4. API groups

| Group | Prefix | Audience |
|---|---|---|
| Health | `/api/health`, `/api/health/ready` | Load balancers |
| Auth | `/auth/*` | Everyone |
| Public website | `/public/*` (site, home, pages, services, pricing, blog, portfolio, case-studies, faqs, locations, jobs, reference, sitemap, redirects, contact) | Anonymous, cacheable |
| Admin CMS (generic CRUD) | `/admin/{pages, page-sections, faqs, industries, redirects, service-categories, services, pricing-plans, blog-categories, blog-tags, blog-posts, portfolio, case-studies, testimonials, lead-sources, job-categories, skills, tax-rates, countries, states, cities}` — `GET list`, `GET :id`, `GET :id/revisions`, `POST`, `PATCH :id`, `DELETE :id` | Staff by permission |
| Location SEO | `/admin/locations/*` incl. `quality`, `preview`, `submit-review`, `publish`, `unpublish`, `archive`, `duplicate`, `bulk` | SEO/content staff |
| CRM | `/admin/leads/*` (notes, activities, convert) | Staff |
| Clients | `/admin/clients/*`, `/admin/client-services/:id`, `/portal/client/*` | Staff / clients |
| Projects | `/projects/*`, `/milestones/:id`, `/tasks/:id` (scoped: staff, own client, assigned freelancer) | All roles |
| Reports | `/reports/*` (clients see published own reports) | All roles |
| Files | `/files/upload`, `/files/:id/download`, `/files/project/:id`, `/files/media` | All roles (authorized per file) |
| Freelancers | `/admin/freelancers/*`, `/portal/freelancer/*` | Staff / freelancers |
| Jobs & work | `/admin/jobs/*`, `/admin/applications/*`, `/assignments/*`, `/submissions/*` | Staff / freelancers |
| Finance | `/invoices/*`, `/payments/*`, `/payouts/*`, `/webhooks/{razorpay,stripe}` | Staff / clients / freelancers / gateways |
| Support | `/tickets/*` | All roles |
| Notifications | `/notifications/*` | Every user (own only) |
| Admin system | `/admin/users/*`, `/admin/settings/*`, `/admin/audit-logs`, `/admin/dashboard` | Staff by permission |

## 5. Payment flow

```mermaid
sequenceDiagram
  participant C as Client browser
  participant A as API
  participant G as Gateway
  participant W as Worker
  C->>A: POST /payments/invoices/:id/order (Idempotency-Key)
  A->>A: amount = invoice.balanceDue (never from client)
  A->>G: create order / checkout session
  A-->>C: Razorpay order or Stripe checkout URL
  C->>G: pays
  alt Razorpay
    C->>A: POST /payments/razorpay/verify {order_id, payment_id, signature}
    A->>A: verify HMAC(order|payment, key_secret)
    A->>G: fetch payment → must be captured, same order/amount/currency
    A->>A: ledger.recordCapturedPayment (row lock, idempotent)
  end
  G->>A: POST /webhooks/* (signed)
  A->>A: verify signature, insert event (unique provider+eventId), enqueue
  W->>A: process event → same idempotent ledger call
```

A frontend "success" callback alone never marks anything paid.

## 6. Status of APIs

| Category | Status |
|---|---|
| Auth, sessions, RBAC, CSRF, rate limiting | Implemented & tested (API e2e + browser) |
| Public website endpoints, contact form | Implemented & tested |
| CMS generic CRUD (all 21 resources) | Implemented; tested for FAQs, blog posts (RBAC), testimonials (publish rule); others share the same code path |
| Location SEO workflow, quality gate, duplicate, bulk | Implemented & tested (API e2e + unit tests) |
| Leads, conversion, clients, contacts | Implemented & tested |
| Projects, milestones, tasks, comments, client review, isolation | Implemented & tested |
| Reports (create/publish/view, client visibility) | Implemented & tested |
| Files upload/download/authorization (S3, presigned URLs, spoof rejection, cross-client denial) | Implemented & tested (dev S3: SeaweedFS) |
| Freelancer registration → approval → jobs → applications → assignment → contract → submissions → revisions → payouts | Implemented & tested end to end |
| Invoices (draft/issue/GST/PDF/void), manual payments, manual refunds, ledger | Implemented & tested |
| Razorpay order/verify/refund, Stripe checkout/refund, webhook processing, reconciliation | **Implemented, awaiting credentials** — signature verification unit-tested; live gateway calls untested; tests confirm 503 without keys and rejection of invalid signatures |
| Email delivery (SMTP) | Implemented & tested via Mailpit; Resend adapter **awaiting credentials** |
| Cloudflare Turnstile | Implemented, **awaiting credentials** (falls back to honeypot + rate limits) |
| Google Search Console / GA4 / Maps | **Planned** — credentials placeholders and health entries exist; data adapters not implemented |
| Support tickets, notifications, preferences | Implemented & tested |
| Dashboard metrics | Implemented & tested |
