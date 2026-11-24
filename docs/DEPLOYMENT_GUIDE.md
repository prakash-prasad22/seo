# Production deployment guide

> Nothing has been deployed to theseorush.com. Deploy only with explicit authorization and real credentials. The steps below target a single Ubuntu 24.04 VPS with Docker + Nginx; managed MySQL/Redis/S3 can replace the bundled containers.

## 1. Infrastructure checklist

| Component | Recommendation |
|---|---|
| VPS | 4 vCPU / 8 GB RAM / 80 GB SSD (start); Ubuntu 24.04 LTS |
| MySQL | 8.4 LTS — bundled container or managed (AWS RDS, DigitalOcean, Aiven); enable automated backups |
| Redis | 7.x with AOF persistence, `maxmemory-policy noeviction` (BullMQ requirement) |
| Object storage | AWS S3, Cloudflare R2 or any S3-compatible: two buckets `tsr-public` (public read, behind CDN) and `tsr-private` (no public access); CORS not required (uploads are proxied) |
| CDN / WAF | Cloudflare in front of Nginx (proxy mode), cache `/_next/static/*` and the public bucket |
| Email | Resend (or any SMTP) with SPF, DKIM and DMARC on theseorush.com |
| Payments | Razorpay (INR) and Stripe (international) accounts, webhooks configured |

## 2. Environment variables

Create `/opt/theseorush/.env.production` from `.env.example` (variable names and descriptions are documented there and in the PDF). Production-critical values:

| Variable | Notes |
|---|---|
| `NODE_ENV=production` | Enables secure cookies, HSTS, strict CSRF origin check, disables Swagger |
| `APP_URL=https://theseorush.com` | Must be HTTPS; used for CSRF origin allow-list, links in emails, canonical URLs |
| `API_INTERNAL_URL=http://api:4100`, `WEB_INTERNAL_URL=http://web:3000` | Docker network addresses |
| `DATABASE_URL` | `mysql://USER:PASS@mysql:3306/theseorush?connection_limit=10` (replicas × limit < max_connections) |
| `REDIS_URL` | `redis://redis:6379` (or `rediss://` for TLS managed Redis) |
| `SESSION_SECRET` | `openssl rand -base64 48` |
| `DATA_ENCRYPTION_KEY` | `openssl rand -base64 32` — **back it up separately**; losing it makes payout details unreadable |
| `REVALIDATE_SECRET` | `openssl rand -hex 24` |
| `S3_*` | Endpoint, region, keys, bucket names, `S3_PUBLIC_BASE_URL` (CDN URL of the public bucket), `S3_AUTO_CREATE_BUCKETS=false` |
| `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, `LEADS_NOTIFY_EMAIL` | |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Used once by the seed |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Optional tracing |
| `DISABLE_RATE_LIMIT` | **Must not be set** in production (ignored anyway when `NODE_ENV=production`) |

Also create `/opt/theseorush/.env.mysql` with `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE=theseorush`, `MYSQL_USER`, `MYSQL_PASSWORD` when using the bundled MySQL. Files must be `chmod 600`.

## 3. Server preparation

```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker deploy
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
sudo mkdir -p /opt/theseorush && sudo chown deploy /opt/theseorush
git clone <repo> /opt/theseorush && cd /opt/theseorush
```

## 4. Domain & DNS

| Record | Name | Value |
|---|---|---|
| A | `theseorush.com` | VPS IPv4 (proxied through Cloudflare if used) |
| AAAA | `theseorush.com` | VPS IPv6 (optional) |
| CNAME | `www` | `theseorush.com` |
| CNAME | `cdn` | public bucket / R2 custom domain (optional) |
| TXT | `@` | SPF from email provider |
| TXT/CNAME | provider-specified | DKIM records |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@theseorush.com` |

## 5. TLS (Let's Encrypt)

```bash
sudo apt install -y certbot
sudo mkdir -p /var/www/certbot
# First issuance (stop anything on :80 first):
sudo certbot certonly --standalone -d theseorush.com -d www.theseorush.com --agree-tos -m admin@theseorush.com
# Renewal (webroot, nginx stays up):
echo '0 3 * * * root certbot renew --webroot -w /var/www/certbot --quiet && docker compose -f /opt/theseorush/infrastructure/docker/docker-compose.prod.yml exec nginx nginx -s reload' | sudo tee /etc/cron.d/certbot-renew
```

With Cloudflare, set SSL mode to **Full (strict)**.

## 6. Build & release

CI (`.github/workflows/ci.yml`) runs typechecks, unit tests, builds, API e2e and Playwright tests, then pushes `api` and `web` images to GHCR tagged with the commit SHA. To build manually:

```bash
docker build -f infrastructure/docker/api.Dockerfile -t ghcr.io/theseorush/api:$TAG .
docker build -f infrastructure/docker/web.Dockerfile -t ghcr.io/theseorush/web:$TAG \
  --build-arg NEXT_PUBLIC_SITE_URL=https://theseorush.com --build-arg NEXT_PUBLIC_TURNSTILE_SITE_KEY=... .
```

## 7. First deployment

```bash
cd /opt/theseorush
export TAG=<commit-sha> REGISTRY=ghcr.io/theseorush
docker compose -f infrastructure/docker/docker-compose.prod.yml pull
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d mysql redis
docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm migrate          # prisma migrate deploy
# one-time seed (roles, permissions, reference data, super admin):
docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm api sh -c "cd node_modules/@tsr/db && npx --yes tsx@4 prisma/seed.ts"
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d
curl -fsS https://theseorush.com/api/health/ready
```

Then: sign in as the super admin, **change the password**, fill **Settings → Organization** (legal name, GSTIN, address — used on invoices), replace placeholder legal pages, set real pricing, verify integrations on **Settings → Integrations**.

## 8. Payment webhooks

| Provider | URL | Events |
|---|---|---|
| Razorpay | `https://theseorush.com/api/v1/webhooks/razorpay` | `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed` (secret → `RAZORPAY_WEBHOOK_SECRET`) |
| Stripe | `https://theseorush.com/api/v1/webhooks/stripe` | `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded` (signing secret → `STRIPE_WEBHOOK_SECRET`) |

Test in sandbox/test mode first: pay an invoice, confirm the event appears as PROCESSED in **Admin → Webhook events**, the payment in **Payments**, and the ledger entry.

## 9. Zero-downtime updates

```bash
export TAG=<new-sha>
docker compose -f infrastructure/docker/docker-compose.prod.yml pull
docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm migrate
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d --no-deps --scale api=2 --scale web=2 api web worker
```

Migrations must be backward compatible with the previous release (expand/contract) so old and new containers can run side by side during rollout.

## 10. Backups & restore

- **Database**: `infrastructure/deployment/backup.sh` (nightly cron, `mysqldump --single-transaction` → gzip → S3 with SHA-256, 30-day retention). Also enable provider snapshots if using managed MySQL.
- **Object storage**: enable bucket versioning + lifecycle rules (or replicate to a second bucket/region).
- **Secrets**: store `.env.production` and `DATA_ENCRYPTION_KEY` in a password manager/secret store.
- **Restore**: `infrastructure/deployment/restore.sh s3://…/theseorush-<stamp>.sql.gz` (verifies checksum, stops app containers, restores, restarts). **Test a restore quarterly** into a staging environment.

## 11. Monitoring & troubleshooting

| What | How |
|---|---|
| Uptime | External monitor on `/api/health/ready` and `/` |
| Logs | `docker compose logs -f api worker web` (JSON, includes `correlationId`; ship to Loki/ELK/Datadog via Docker log driver) |
| Traces | Set `OTEL_EXPORTER_OTLP_ENDPOINT` to an OTLP collector (Grafana Tempo, Honeycomb, Datadog) |
| Queues | `email_logs` FAILED rows (Admin → Email logs, retry), webhook events FAILED (Admin → Webhook events); BullMQ keys in Redis (`bull:*`) |
| Integrations | Admin → Settings → Integrations |
| Audit | Admin → Audit logs (filter by action/entity) |

Common issues: **403 CSRF_ORIGIN** → `APP_URL` doesn't match the browser origin; **cookies not set** → site not on HTTPS while `NODE_ENV=production`; **503 INTEGRATION_NOT_CONFIGURED** → missing gateway keys; **pages not updating** → worker not running or `WEB_INTERNAL_URL`/`REVALIDATE_SECRET` mismatch; **P1001** → DATABASE_URL unreachable.

## 12. Rollback

1. **Application only** (no schema change): `export TAG=<previous-sha>` and re-run `up -d` (images are immutable, tagged by commit).
2. **With migration**: follow the migration's `down.sql` procedure in DATABASE_DOCUMENTATION §6, or restore the pre-deploy backup (`backup.sh` is run before every migration).
3. **Content**: CMS and location pages keep revision snapshots (`content_revisions`); unpublish problematic pages from the admin.
4. **Payments**: never roll back ledger rows; issue refunds or reversal entries instead.
