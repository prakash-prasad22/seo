/**
 * Builds docs/THE_SEO_RUSH_COMPLETE_TECHNICAL_AND_DEPLOYMENT_DOCUMENTATION.pdf from the
 * implementation-derived docs. Run generate-docs.mjs first (needs the API running).
 *   node apps/web/scripts/build-pdf.mjs
 */
import { chromium } from '@playwright/test';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');
const { ROLE_PERMISSIONS, ROLES, PERMISSIONS } = require(resolve(ROOT, 'packages/shared/dist/permissions.js'));

/** Extract a section ("## Title" … next "## ") from a markdown file. */
function section(file, heading) {
  const md = read(file);
  const start = md.indexOf(`## ${heading}`);
  if (start < 0) return '';
  const rest = md.slice(start).split('\n').slice(1).join('\n');
  const end = rest.search(/\n## /);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}
const body = (file) => read(file).replace(/^# .*\n/, '').replace(/^## /gm, '### ').trim();

// ---- Page inventory from the file system --------------------------------------------
function routes(dir) {
  const out = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f === 'page.tsx') {
        const route = '/' + relative(resolve(ROOT, 'apps/web/src/app'), dirname(p)).replace(/\\/g, '/').split('/').filter((s) => !s.startsWith('(')).join('/');
        const src = readFileSync(p, 'utf8');
        const title = /title:\s*'([^']+)'/.exec(src)?.[1] ?? /PageHeader title=\{?["'`]([^"'`]+)/.exec(src)?.[1] ?? /title="([^"]+)"/.exec(src)?.[1] ?? '';
        const render = src.startsWith("'use client'") ? 'Client component (API via browser)' : /revalidate = (\d+)/.test(src) ? `Server, ISR ${/revalidate = (\d+)/.exec(src)[1]}s` : 'Server';
        out.push({ route: route === '/' ? '/' : route.replace(/\/$/, ''), title, render });
      }
    }
  };
  walk(resolve(ROOT, 'apps/web/src/app', dir));
  return out.sort((a, b) => a.route.localeCompare(b.route));
}
const table = (rows) => `| Route | Purpose / heading | Rendering |\n|---|---|---|\n${rows.map((r) => `| \`${r.route}\` | ${r.title || '—'} | ${r.render} |`).join('\n')}`;
const publicPages = [...routes('(site)'), ...routes('(auth)')];

// ---- Permission matrix ---------------------------------------------------------------
const roleKeys = Object.keys(ROLES);
const matrix = `| Permission | ${roleKeys.map((r) => ROLES[r]).join(' | ')} |\n|---|${roleKeys.map(() => ':-:').join('|')}|\n${Object.keys(PERMISSIONS)
  .map((p) => `| \`${p}\` — ${PERMISSIONS[p]} | ${roleKeys.map((r) => (ROLE_PERMISSIONS[r].includes(p) ? '✓' : '')).join(' | ')} |`)
  .join('\n')}`;

// ---- Environment variables (names + descriptions only; values are never printed) -----
const envLines = read('.env.example').split('\n');
let pending = [];
let group = '';
const envRows = [];
for (const line of envLines) {
  if (/^# ---- (.+?) -+/.test(line)) { group = /^# ---- (.+?) -+/.exec(line)[1]; pending = []; continue; }
  if (line.startsWith('#')) { const c = line.replace(/^#\s?/, '').trim(); if (c && !/^=+$/.test(c) && !c.startsWith('THE SEO RUSH') && !c.startsWith('Copy to') && !c.startsWith('Variables without')) pending.push(c); continue; }
  const m = /^([A-Z0-9_]+)=/.exec(line);
  if (m) { envRows.push(`| \`${m[1]}\` | ${group} | ${pending.join(' ') || '—'} | ${m[1].startsWith('NEXT_PUBLIC_') ? 'Browser-visible' : /SECRET|KEY|PASSWORD|TOKEN/.test(m[1]) ? 'Secret (server only)' : 'Server only'} |`); pending = []; }
}
const envTable = `| Variable | Group | Description | Exposure |\n|---|---|---|---|\n${envRows.join('\n')}`;

// ---- Chapters --------------------------------------------------------------------------
const status = read('DEVELOPMENT_STATUS.md');
const chapters = [
  ['Project Overview', `${read('README.md').split('\n').slice(2, 11).join('\n')}\n\n${section('docs/ARCHITECTURE.md', '1. Overview').split('```mermaid')[0]}\n\nThe platform delivers four connected systems on one backend, database and authentication: the public agency website (with the location SEO system), the admin dashboard, the client portal and the freelancer portal.\n\n**Delivery status:** ${status.split('## Summary')[1].split('##')[0].trim()}`],
  ['Final Technology Stack', `| Layer | Technology |\n|---|---|\n| Frontend | Next.js 15 App Router, React 19, TypeScript 5, Tailwind CSS 4, Radix UI primitives (shadcn-style components), Lucide icons, React Hook Form + Zod, Recharts, Sonner, next-themes |\n| Backend | Node.js 22 LTS, NestJS 11, REST /api/v1, Swagger/OpenAPI, Zod DTO validation, Helmet, cookie sessions, @nestjs/throttler (Redis storage) |\n| Database | MySQL 8.4 LTS (InnoDB, utf8mb4, UTC), Prisma 6 ORM + migrations |\n| Queue / cache | Redis 7, BullMQ 5 |\n| Storage | S3-compatible (AWS S3 / Cloudflare R2; SeaweedFS in dev), presigned downloads |\n| Payments | Razorpay (INR), Stripe Checkout (international) via provider adapters |\n| Email | SMTP (Mailpit in dev) or Resend |\n| PDF | PDFKit (invoices) |\n| Security | Argon2id, AES-256-GCM, HMAC-SHA256 signatures |\n| Observability | pino structured logs, correlation IDs, OpenTelemetry (OTLP) |\n| Testing | Jest, node:test + fetch (API e2e), Playwright (browser e2e) |\n| Delivery | pnpm workspaces, Turborepo, Docker, Nginx, GitHub Actions |`],
  ['System Architecture', body('docs/ARCHITECTURE.md').replace(/### 2\. Repository layout[\s\S]*?(?=### 3\.)/, '')],
  ['Repository and Folder Structure', section('docs/ARCHITECTURE.md', '2. Repository layout')],
  ['Frontend Page Inventory (Public Website & Auth)', `${table(publicPages)}\n\nAdditional public routes: \`/sitemap.xml\` (dynamic, published indexable URLs only), \`/robots.txt\` (disallows portals; blocks all crawling outside HTTPS production), custom 404 page, \`/api/revalidate\` (secret-protected on-demand ISR). Location landing pages are served at root slugs (e.g. \`/digital-marketing-agency-in-patna\`) by the \`/[slug]\` route, which also serves CMS pages (About, legal pages).`],
  ['Admin Dashboard Page Inventory', `${table(routes('admin'))}\n\nGeneric CMS editor \`/admin/content/[resource]\` covers: pages (+ homepage sections), services, service categories, pricing plans, blog posts/categories/tags, portfolio, case studies, testimonials, FAQs, industries, redirects, lead sources, job categories, skills, tax rates, countries, states, cities.`],
  ['Client Dashboard Page Inventory', table(routes('client'))],
  ['Freelancer Portal Page Inventory', table(routes('freelancer'))],
  ['API Conventions, Authentication & Errors', `${section('docs/API_DOCUMENTATION.md', '1. Authentication')}\n\n${section('docs/API_DOCUMENTATION.md', '2. Conventions')}\n\n#### Error responses\n\n${section('docs/API_DOCUMENTATION.md', '3. Errors')}`],
  ['API Status Classification', `${section('docs/API_DOCUMENTATION.md', '6. Status of APIs')}\n\n**Legend.** *Implemented & tested* — covered by passing automated tests. *Implemented* — shares tested code paths but has no dedicated test. *Awaiting credentials* — code complete, live provider calls not exercised. *Planned* — not implemented.`],
  ['Complete API Endpoint Inventory', read('docs/api/ENDPOINTS.md').replace(/^# .*\n/, '').replace(/^## /gm, '### ')],
  ['Role and Permission Matrix', `Seven roles; permissions are enforced by the API on every endpoint (any-of), with row-level ownership scopes for \`.own\` permissions.\n\n${matrix}`],
  ['Database Schema', body('docs/DATABASE_DOCUMENTATION.md')],
  ['Database ER Diagrams', read('docs/database/ER_DIAGRAMS.md').replace(/^# .*\n/, '').replace(/^## /gm, '### ')],
  ['Table Reference & Relationships', read('docs/database/TABLES.md').replace(/^# .*\n/, '').replace(/^## /gm, '### ').replace(/^### `/gm, '#### `')],
  ['Payment Integrations', `${section('docs/API_DOCUMENTATION.md', '5. Payment flow')}\n\n${section('docs/SECURITY_DOCUMENTATION.md', '5. Payments')}\n\n${section('docs/DEPLOYMENT_GUIDE.md', '8. Payment webhooks')}\n\n**Freelancer payouts** are recorded manually (bank/UPI/PayPal/Wise reference) with maker-checker approval: create (payout.manage) → approve (payout.approve, different person) → mark paid with transaction reference. Payout destinations are encrypted (AES-256-GCM) and reveals are audited. No automatic escrow in v1.\n\n**Status:** adapters implemented; signature verification unit-tested; live/sandbox transactions not yet executed (credentials pending).`],
  ['External API Integrations', `| Integration | Purpose | Module | Credentials | Status |\n|---|---|---|---|---|\n| Razorpay | INR payments, refunds, webhooks, reconciliation | \`finance/providers/razorpay.provider.ts\` | RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET | Awaiting credentials |\n| Stripe | International payments (Checkout), refunds, webhooks | \`finance/providers/stripe.provider.ts\` | STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET | Awaiting credentials |\n| SMTP / Resend | Transactional email (queued, retried, logged) | \`email/email.service.ts\` | SMTP_*, RESEND_API_KEY | SMTP tested (Mailpit); Resend awaiting key |\n| Cloudflare Turnstile | Spam protection on public forms | \`integrations/turnstile.service.ts\` | TURNSTILE_SECRET_KEY, NEXT_PUBLIC_TURNSTILE_SITE_KEY | Awaiting credentials (honeypot + rate limits active) |\n| S3-compatible storage | Media and private files | \`storage/storage.service.ts\` | S3_* | Tested (SeaweedFS) |\n| Redis | Cache, sessions, rate limits, queues | \`common/redis.service.ts\`, \`queue\` | REDIS_URL | Tested |\n| Google Search Console / GA4 / Maps | Report metrics, location helpers | — | GOOGLE_SERVICE_ACCOUNT_JSON_BASE64, GSC_SITE_URL, GA4_PROPERTY_ID, GOOGLE_MAPS_API_KEY | Planned |\n\nAll provider calls use timeouts (8–30 s); safe requests (GETs and idempotency-keyed Stripe POSTs) retry with exponential backoff and honour \`Retry-After\` on 429. Provider failures surface as \`INTEGRATION_NOT_CONFIGURED\` (503) or gateway errors without corrupting state; a health check per integration is available in Admin → Settings → Integrations.`],
  ['Environment Variables Reference', `Values are never shown here. Secrets must be provided through the server environment only; variables prefixed \`NEXT_PUBLIC_\` are embedded in browser bundles and must never contain secrets.\n\n${envTable}`],
  ['File Storage Architecture', `${section('docs/SECURITY_DOCUMENTATION.md', '4. Files')}\n\n| Category | Bucket | Who can upload | Who can download |\n|---|---|---|---|\n| MEDIA, AVATAR | public (CDN) | media.manage / the user | anyone (public URL) |\n| PROJECT_FILE | private | staff with project access, client of the project, assigned freelancer | same scope |\n| REPORT | private | report.manage | staff; client only once the report is published |\n| SUBMISSION | private | assigned freelancer | the freelancer, staff (not clients) |\n| RESUME, PORTFOLIO | private | the freelancer | the freelancer, freelancer.read staff |\n| TICKET_ATTACHMENT | private | any authenticated user | uploader, staff |`],
  ['Background Jobs and Queues', section('docs/ARCHITECTURE.md', '5. Background jobs (BullMQ)')],
  ['Security Implementation', body('docs/SECURITY_DOCUMENTATION.md')],
  ['SEO Implementation', `- **Server rendering**: all public pages are React Server Components with ISR (120–600 s) and on-demand tag revalidation after CMS changes.\n- **Metadata**: unique title/description per page from the CMS (with length guidance), canonical URLs (overridable), robots index/follow per page, Open Graph & Twitter cards.\n- **Structured data**: Organization (site-wide), Service (service and location pages, with \`areaServed\`), BreadcrumbList (all inner pages), Article (blog, case studies), FAQPage (where FAQs are visible). LocalBusiness is deliberately **not** emitted to avoid claiming non-existent offices.\n- **Sitemap**: \`/sitemap.xml\` lists only published, indexable pages, services, location pages, posts, verified case studies, portfolio and open jobs with lastmod.\n- **Robots**: portals/auth disallowed; staging/non-HTTPS environments disallow everything.\n- **Redirects**: admin-managed 301/302/307/308/410 with hit counts, applied in edge middleware.\n- **Location pages**: draft → review → publish workflow; publishing indexable pages requires passing the **quality gate** (≥600 unique words configurable, title/meta/H1 checks, ≥3 FAQs, ≥2 services, no placeholder text, no duplicate metadata, near-duplicate detection via 5-word shingles after stripping place names so city-name swaps are blocked). Duplicates are created as noindex drafts; bulk actions limited to 20 pages and require typing CONFIRM; nothing is auto-generated or auto-published; every edit is snapshotted in \`content_revisions\`.\n- **Content integrity**: placeholder pages carry a visible notice and are noindex; testimonials require verification + consent date; case studies require verification; placeholder portfolio items cannot be published.\n- **Semantics/accessibility**: single H1 per page (CMS H1s are demoted), skip link, keyboard-accessible menus/accordions/dialogs, focus styles, reduced-motion support, content visible without JavaScript.`],
  ['Caching and Performance', `${section('docs/ARCHITECTURE.md', '4. Next.js rendering strategy')}\n\n${section('docs/ARCHITECTURE.md', '6. Caching')}\n\n${section('docs/ARCHITECTURE.md', '7. Scalability notes')}\n\nOther measures: next/image optimisation and lazy loading, route-level code splitting, immutable caching of \`/_next/static\`, gzip at Nginx, paginated list endpoints with composite indexes, Prisma connection pooling. **No Lighthouse/Core Web Vitals scores are claimed** — performance testing on staging is pending.`],
  ['Testing Results', status.split('## Test results (latest run)')[1].split('## Completed modules')[0].trim()],
  ['Production Deployment Guide', [1, 2, 3, 6, 7, 9].map((n) => `### ${read('docs/DEPLOYMENT_GUIDE.md').match(new RegExp(`## (${n}\\. [^\\n]+)`))[1]}\n\n${section('docs/DEPLOYMENT_GUIDE.md', read('docs/DEPLOYMENT_GUIDE.md').match(new RegExp(`## (${n}\\. [^\\n]+)`))[1])}`).join('\n\n')],
  ['Domain and DNS Configuration', section('docs/DEPLOYMENT_GUIDE.md', '4. Domain & DNS')],
  ['SSL/HTTPS Configuration', `${section('docs/DEPLOYMENT_GUIDE.md', '5. TLS (Let\'s Encrypt)')}\n\nNginx (\`infrastructure/nginx/theseorush.conf\`) redirects HTTP→HTTPS and www→apex, enables TLS 1.2/1.3, HTTP/2 and HSTS; the API and web app add HSTS in production and the API refuses to start in production unless \`APP_URL\` is HTTPS.`],
  ['Database Migration Guide', section('docs/DATABASE_DOCUMENTATION.md', '6. Migrations')],
  ['Backup and Restore Guide', section('docs/DEPLOYMENT_GUIDE.md', '10. Backups & restore')],
  ['Monitoring and Troubleshooting', section('docs/DEPLOYMENT_GUIDE.md', '11. Monitoring & troubleshooting')],
  ['Rollback Procedures', section('docs/DEPLOYMENT_GUIDE.md', '12. Rollback')],
  ['Known Issues and Pending Features', `#### Pending / awaiting credentials or business input\n\n${status.split('## Pending, or awaiting credentials or business input')[1].split('## Known issues')[0].trim()}\n\n#### Known issues\n\n${status.split('## Known issues and limitations')[1].split('## Database migrations')[0].trim()}\n\n#### Next steps\n\n${status.split('## Next steps')[1].trim()}`],
];

// ---- HTML -------------------------------------------------------------------------------
const renderer = new marked.Renderer();
const baseCode = renderer.code.bind(renderer);
renderer.code = (token) => (token.lang === 'mermaid' ? `<div class="mermaid">${token.text}</div>` : baseCode(token));
marked.use({ renderer, gfm: true });

const toc = chapters.map(([t], i) => `<li><span>${i + 1}. ${t}</span></li>`).join('');
const content = chapters.map(([t, md], i) => `<section class="chapter"><h1 id="c${i + 1}"><span class="num">${i + 1}</span> ${t}</h1>${marked.parse(md)}</section>`).join('\n');
const date = new Date().toISOString().slice(0, 10);

const html = `<!doctype html><html><head><meta charset="utf-8"><title>The SEO Rush — Technical & Deployment Documentation</title>
<style>
  @page { size: A4; margin: 22mm 14mm 18mm 14mm; }
  body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0b1b2f; font-size: 9.5pt; line-height: 1.45; }
  .cover { height: 250mm; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(135deg,#071426,#102945); color: #f8fafc; padding: 22mm 18mm; margin: -22mm -14mm 0; page-break-after: always; }
  .cover h1 { font-size: 30pt; margin: 0; line-height: 1.1; border: 0; color: #f8fafc; }
  .cover .brand { font-size: 16pt; font-weight: 800; } .cover .brand b { color: #00c2ff; }
  .cover .meta { color: #9ca3af; font-size: 10pt; }
  .cover .bar { height: 4px; width: 90px; background: linear-gradient(90deg,#6366f1,#00c2ff); margin: 14px 0; }
  .toc { page-break-after: always; } .toc ol { list-style: none; padding: 0; columns: 2; } .toc li { padding: 3px 0; border-bottom: 1px dotted #cbd5e1; }
  h1 { font-size: 17pt; color: #071426; border-bottom: 3px solid #00c2ff; padding-bottom: 4px; margin-top: 0; }
  h1 .num { color: #00c2ff; }
  h2 { font-size: 13pt; color: #102945; } h3 { font-size: 11.5pt; color: #102945; margin-top: 16px; } h4 { font-size: 10pt; }
  .chapter { page-break-before: always; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 7.8pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th { background: #0d2038; color: #f8fafc; text-align: left; }
  th, td { border: 1px solid #cbd5e1; padding: 3px 5px; vertical-align: top; word-break: break-word; }
  tr:nth-child(even) td { background: #f1f5f9; }
  code { font-family: Consolas, monospace; font-size: 8pt; background: #eef2f7; padding: 0 3px; border-radius: 3px; }
  pre { background: #071426; color: #e2e8f0; padding: 8px; border-radius: 6px; white-space: pre-wrap; font-size: 7.8pt; }
  pre code { background: none; color: inherit; }
  blockquote { border-left: 3px solid #00c2ff; margin: 8px 0; padding: 2px 10px; color: #475569; }
  .mermaid { text-align: center; margin: 10px 0; page-break-inside: avoid; }
  .mermaid svg { max-width: 100% !important; height: auto; max-height: 230mm; }
</style></head><body>
<div class="cover"><div class="brand">The SEO <b>Rush</b></div>
<div><div class="bar"></div><h1>Complete Technical &amp;<br>Deployment Documentation</h1><p style="font-size:12pt;color:#cbd5e1">Digital agency platform — public website, admin dashboard, client portal, freelancer portal</p></div>
<div class="meta">theseorush.com · Version 1.0 · Generated ${date} from the implemented codebase<br>Confidential — internal use</div></div>
<div class="toc"><h1>Contents</h1><ol>${toc}</ol></div>
${content}
<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
<script>mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict', er: { useMaxWidth: true }, flowchart: { useMaxWidth: true } });
mermaid.run({ querySelector: '.mermaid' }).then(() => { window.__done = true; }).catch((e) => { console.error(e); window.__done = true; });</script>
</body></html>`;

const htmlPath = resolve(ROOT, 'docs/_documentation.html');
writeFileSync(htmlPath, html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('file:///' + htmlPath.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__done === true, null, { timeout: 120_000 });
const failed = await page.$$eval('.mermaid', (els) => els.filter((e) => !e.querySelector('svg')).length);
const out = resolve(ROOT, 'docs/THE_SEO_RUSH_COMPLETE_TECHNICAL_AND_DEPLOYMENT_DOCUMENTATION.pdf');
await page.pdf({
  path: out,
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  margin: { top: '22mm', bottom: '18mm', left: '14mm', right: '14mm' },
  headerTemplate: `<div style="font-size:7px;width:100%;padding:0 14mm;color:#64748b;display:flex;justify-content:space-between"><span>The SEO Rush — Technical &amp; Deployment Documentation</span><span>v1.0 · ${date}</span></div>`,
  footerTemplate: `<div style="font-size:7px;width:100%;padding:0 14mm;color:#64748b;display:flex;justify-content:space-between"><span>Confidential</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
});
await browser.close();
console.log(`PDF written: ${out} (${chapters.length} chapters, ${failed} diagrams failed to render)`);
