# Deploying The SEO Rush on Render for client review

This guide puts a complete, working copy of the platform online on Render so your client can click through the website, admin dashboard, client portal and freelancer portal. It is a **review (staging) deployment**: it is hidden from Google, uses placeholder payment keys, and runs on small instances. Allow about 60–90 minutes the first time.

## What you will end up with

| Render service | Type | What it runs | Public URL |
|---|---|---|---|
| `tsr-web` | Web service (Docker) | Website + admin/client/freelancer portals (Next.js) | `https://tsr-web.onrender.com` — **the link you send the client** |
| `tsr-api` | Web service (Docker) | REST API (NestJS) | `https://tsr-api.onrender.com` (also serves API docs at `/api/docs`) |
| `tsr-worker` | Background worker | Emails, payment webhooks, scheduled jobs | none |
| `tsr-mysql` | Private service + 10 GB disk | MySQL 8.4 database | none (internal only) |
| `tsr-redis` | Key Value | Sessions cache, rate limits, job queue | none (internal only) |

Plus two outside services: **Cloudflare R2** for file storage (Render has no S3 storage) and an **SMTP provider** for emails (account verification, password resets, invites).

All of this is described in `render.yaml` at the root of the repository, so Render creates the services in one go.

**Approximate cost:** four Starter instances plus a Starter Key Value instance and a 10 GB disk come to roughly US $40–45 per month at the time of writing (check render.com/pricing). Render bills per second, so you can delete everything after the review. Free instances are not suitable: they sleep after inactivity, have no disks and no shell.

---

## Step 1 — Push the latest code to GitHub

The repository is already linked to `github.com/prakash-prasad22/seo`. The latest work (including the design refresh, `render.yaml` and two Dockerfile fixes Render needs) is not committed yet. In `d:\seo`:

```bash
git add -A
git commit -m "Render review deployment + design refresh"
git push origin main
```

Check on GitHub that `render.yaml` is in the root of the `main` branch.

## Step 2 — Create file storage on Cloudflare R2

1. Sign in at dash.cloudflare.com → **R2 Object Storage** (enable R2; the free tier is enough for a review).
2. **Create bucket** `tsr-public`. Open it → **Settings → Public access → R2.dev subdomain → Allow**. Copy the public URL, e.g. `https://pub-1234abcd.r2.dev` → this is **`S3_PUBLIC_BASE_URL`**.
3. **Create bucket** `tsr-private`. Leave public access **off** (private files are served through short-lived signed links).
4. R2 overview page → **Manage R2 API tokens → Create API token** → permission **Object Read & Write**, scoped to the two buckets. Copy:
   - **Access Key ID** → `S3_ACCESS_KEY_ID`
   - **Secret Access Key** → `S3_SECRET_ACCESS_KEY`
   - The S3 endpoint `https://<account-id>.r2.cloudflarestorage.com` → used for both `S3_ENDPOINT` and `S3_PUBLIC_ENDPOINT`

## Step 3 — Get SMTP credentials for email

Accounts register with email verification, so email must work. Any SMTP service works; two easy options:

| Provider | Free allowance | What to do |
|---|---|---|
| **Brevo** (brevo.com) | ~300 emails/day | Create account → verify a sender address → *SMTP & API → SMTP*: host `smtp-relay.brevo.com`, port `587`, login and SMTP key |
| **Resend** (resend.com) | 3,000/month | Requires adding DNS records for theseorush.com. SMTP host `smtp.resend.com`, port `587`, user `resend`, password = API key |

Note down: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and a sender like `The SEO Rush <hello@yourdomain.com>` for `EMAIL_FROM` (it must be an address the provider has verified).

## Step 4 — Choose two passwords

| Value | Rules |
|---|---|
| **MySQL password** (`MYSQL_PASSWORD`) | 20+ characters, **letters and numbers only** (it goes inside a URL) |
| **Super-admin password** (`SEED_ADMIN_PASSWORD`) | 10+ characters with upper and lower case letters and a number. You will change it after first login. |

## Step 5 — Create everything from the Blueprint

1. Sign in at dashboard.render.com → **New → Blueprint**.
2. Connect GitHub if asked, select the **seo** repository and branch **main**. Render reads `render.yaml` and lists the five services and the `tsr-shared` environment group.
3. Render asks for every value marked "sync: false". Fill them in:

| Key | Service(s) | Value |
|---|---|---|
| `MYSQL_PASSWORD` | tsr-mysql | Your MySQL password from Step 4 |
| `DATABASE_URL` | tsr-api, tsr-worker | `mysql://tsr:<MYSQL_PASSWORD>@tsr-mysql:3306/theseorush?connection_limit=5` |
| `S3_ENDPOINT` | tsr-api, tsr-worker | `https://<account-id>.r2.cloudflarestorage.com` |
| `S3_PUBLIC_ENDPOINT` | tsr-api | same as `S3_ENDPOINT` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | tsr-api, tsr-worker | From Step 2 |
| `S3_PUBLIC_BASE_URL` | tsr-api, tsr-worker | `https://pub-xxxx.r2.dev` from Step 2 |
| `EMAIL_FROM` | tsr-api, tsr-worker | e.g. `The SEO Rush <hello@yourdomain.com>` |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASSWORD` | tsr-api, tsr-worker | From Step 3 |
| `LEADS_NOTIFY_EMAIL` | tsr-api | Inbox that should receive website enquiries |
| `SEED_ADMIN_EMAIL` | tsr-api | Your login email for the admin dashboard |
| `SEED_ADMIN_PASSWORD` | tsr-api | From Step 4 |

4. Click **Apply**. Render creates the database, Redis, API, worker and website and starts building. The two Docker builds take about 5–10 minutes each.

> **If a name is taken:** Render URLs are global. If Render renames `tsr-web` or `tsr-api` (for example to `tsr-web-a1b2.onrender.com`), update the URL values listed in Step 8 to the real ones and redeploy.

## Step 6 — Confirm the database host and first deploy

1. Open **tsr-mysql** → note the **Internal Address** shown at the top (normally `tsr-mysql:3306`). If it is different, edit `DATABASE_URL` on **tsr-api** and **tsr-worker** to use it.
2. Open **tsr-api → Events**. Each API deploy first runs the database migration (**pre-deploy command**). If the very first attempt fails with `P1001: Can't reach database server`, MySQL was still starting: click **Manual Deploy → Deploy latest commit**.
3. When the deploy shows **Live**, open `https://tsr-api.onrender.com/api/health/ready` in a browser. You should see `{"status":"ready","checks":{"database":"ok","redis":"ok"}}`.

## Step 7 — Load the starting data (one time)

1. Open **tsr-api → Shell**.
2. Run:

```bash
cd node_modules/@tsr/db && npx --yes tsx@4 prisma/seed.ts
```

3. It should end with `Seed complete.` This creates the roles and permissions, currencies, tax rates, cities, services, homepage content, FAQs, the sample blog article and your super-admin account. It is safe to run again.

## Step 8 — Rebuild the website once the API is live

The website pre-builds its public pages by reading from the API. Because Render built it in parallel with the API, the first build probably could not reach the API, so the homepage would only show "We'll be right back".

1. Open **tsr-web → Manual Deploy → Deploy latest commit** (now that the API is live and seeded).
2. When it is **Live**, open `https://tsr-web.onrender.com`. You should see the full homepage with the 16 services.

These URL settings must match your real Render URLs. Adjust them if Render renamed a service, then redeploy:

| Key | Service | Value |
|---|---|---|
| `APP_URL` | tsr-api, tsr-worker, tsr-web | Website URL, e.g. `https://tsr-web.onrender.com` |
| `WEB_INTERNAL_URL` | tsr-api, tsr-worker | Website URL |
| `NEXT_PUBLIC_SITE_URL` | tsr-web | Website URL |
| `API_INTERNAL_URL` | tsr-web | API URL, e.g. `https://tsr-api.onrender.com` |

> `APP_URL` must match the address in the browser exactly (https, no trailing slash). Otherwise sign-in and forms fail with **403 CSRF_ORIGIN**.

## Step 9 — Check everything works

Do this yourself before sending the link to the client:

| # | Check | Expected |
|---|---|---|
| 1 | `https://tsr-web.onrender.com/robots.txt` | `Disallow: /` (the review site stays out of Google) |
| 2 | Sign in at `/login` with the seed admin | Admin dashboard opens |
| 3 | Profile & security → change password | Success |
| 4 | Admin → Settings → Integrations → Re-check | MySQL, Redis and object storage Healthy; email shows SMTP; payment providers "Awaiting credentials" |
| 5 | Submit the website contact form | Lead appears in Admin → Leads; notification email arrives |
| 6 | Register a client at `/register` with a real inbox | Verification email arrives; after verifying, the client portal opens |
| 7 | Admin → Media library → upload an image | Image preview shows (proves R2 public bucket) |
| 8 | Open a project as admin → Files → upload, then download | Download works (proves R2 private bucket + signed links) |
| 9 | Admin → Email logs | Messages show SENT |

## Step 10 — Prepare a demo and share it with the client

1. Optionally fill **Admin → Settings → Organization** (legal name, address, GSTIN) so invoices look real.
2. Create a demo client the client can use. Either:
   - convert the contact-form lead from check 5 (**Admin → Leads → open → Convert to client**, tick "invite to portal"), or
   - **Admin → Clients → New client**, then **Add contact** with "Invite to client portal". The invitee receives an email to set a password.
3. For that client, add a project with a few tasks and a milestone, issue an invoice, and publish a report, so the client portal has something to show.
4. To show the freelancer side, register at `/join-as-freelancer`, verify the email, then approve the profile in **Admin → Freelancers** and post a job in **Admin → Jobs**.
5. Send the client:
   - the website link `https://tsr-web.onrender.com`
   - their portal login (from the invite email)
   - optionally a staff login: **Admin → Users → Invite staff** with a limited role such as Content Manager. Avoid sharing the super-admin account.
6. Tell them what is not live yet:
   - **Online payments:** the "Pay" button shows "Integration not configured" until Razorpay/Stripe keys are added. Manual payment recording works.
   - **Placeholder content:** About, legal pages, pricing and testimonials are placeholders until real business details are supplied.

## Step 11 — Optional: use your own domain (e.g. staging.theseorush.com)

1. **tsr-web → Settings → Custom Domains → Add** `staging.theseorush.com` and follow Render's DNS instruction (a CNAME to `tsr-web.onrender.com`). Render issues the HTTPS certificate automatically.
2. Change `APP_URL` (on all three app services), `WEB_INTERNAL_URL` and `NEXT_PUBLIC_SITE_URL` to `https://staging.theseorush.com`.
3. Redeploy **tsr-api**, **tsr-worker** and **tsr-web**. The website must be rebuilt because `NEXT_PUBLIC_SITE_URL` is used when the site is built.

## Updating the review site

- Every `git push` to `main` redeploys automatically. The API applies any new database migrations before switching over.
- Content edits made in the admin (pages, services, blog, location pages) appear on the website within seconds to five minutes. No redeploy is needed.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| A service fails to start and the log says `Invalid environment configuration` | A required variable is missing or malformed; the log names it. Fix it under the service's **Environment** tab. |
| `403 CSRF_ORIGIN` when signing in or submitting forms | `APP_URL` does not exactly match the website address in the browser. |
| `P1001 Can't reach database server` | Wrong host in `DATABASE_URL` (see Step 6), or MySQL still starting. |
| Homepage says "We'll be right back" | The website was built while the API was unavailable. Redeploy **tsr-web** (Step 8). |
| Verification emails don't arrive | Check **Admin → Email logs** for the error; check SMTP values and that `EMAIL_FROM` is a sender verified with your provider. |
| Uploaded images don't show | `S3_PUBLIC_BASE_URL` must be the bucket's public r2.dev URL, and public access must be enabled on `tsr-public`. |
| `429 Too many requests` during a group demo | Requests reach the API through the website server, so many testers can share one rate-limit bucket. Wait a minute. See the known limitations below. |
| Payment button shows "not configured" | Expected until Razorpay/Stripe keys are added (see below). |

## Known limitations of this review setup

1. **Rate limiting is shared.** The browser talks to the website, which forwards API calls. The API may therefore see all visitors as the website server's IP, so per-IP rate limits apply to everyone together. This is fine for a handful of reviewers. For production, route `/api` straight to the API (the Nginx setup in DEPLOYMENT_GUIDE.md does this).
2. **Small instances.** One instance per service, no autoscaling. Expect a slower first page load after a deploy.
3. **Backups.** Render takes automatic snapshots of persistent disks (check retention on your plan). The review data should be treated as disposable.
4. **Payments, Turnstile and Google APIs** are not configured.

## Optional: turn on test-mode payments

1. Add these variables to **tsr-api** and **tsr-worker**:
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (Razorpay test mode)
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (Stripe test mode)
2. Point the webhooks at the API:
   - Razorpay: `https://tsr-api.onrender.com/api/v1/webhooks/razorpay`
   - Stripe: `https://tsr-api.onrender.com/api/v1/webhooks/stripe`
3. Pay an invoice from the client portal with a test card. Confirm the event in **Admin → Webhook events** and the payment in **Admin → Payments**.

## Removing the review deployment

Dashboard → each service → **Settings → Delete service** (deleting `tsr-mysql` permanently deletes its disk and data). Also delete the R2 buckets and token if they are no longer needed.
