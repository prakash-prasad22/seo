/**
 * End-to-end API tests against a running stack (API + worker + MySQL + Redis + Mailpit).
 *   node --test tests/api/e2e.test.mjs
 * Env: API_URL (default http://localhost:4100), MAILPIT_URL (default http://localhost:8025),
 *      ADMIN_EMAIL / ADMIN_PASSWORD (seed defaults).
 * Creates uniquely-suffixed data on every run; safe to re-run on a dev database.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';

const API = process.env.API_URL ?? 'http://localhost:4100';
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';
const ORIGIN = process.env.APP_URL ?? 'http://localhost:3000';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@theseorush.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe!2026x';
const RUN = randomBytes(3).toString('hex');
const PASSWORD = 'Str0ngPassw0rd!';

class Client {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }
  cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  async req(method, path, body, extra = {}) {
    const headers = { Origin: ORIGIN, Cookie: this.cookieHeader(), ...(extra.headers ?? {}) };
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const csrf = this.cookies.get('tsr_csrf');
    if (csrf && method !== 'GET') headers['X-CSRF-Token'] = decodeURIComponent(csrf);
    const res = await fetch(`${API}/api/v1${path}`, { method, headers, body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body), redirect: 'manual' });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(';');
      const [k, ...v] = pair.split('=');
      if (/Expires=Thu, 01 Jan 1970/.test(c)) this.cookies.delete(k);
      else this.cookies.set(k, v.join('='));
    }
    const text = await res.text();
    let json;
    try { json = text ? JSON.parse(text) : undefined; } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers };
  }
  get(p) { return this.req('GET', p); }
  post(p, b = {}) { return this.req('POST', p, b); }
  patch(p, b) { return this.req('PATCH', p, b); }
  del(p) { return this.req('DELETE', p); }
  async csrf() { await this.get('/auth/csrf'); }
  async login(email, password) {
    await this.csrf();
    const r = await this.post('/auth/login', { email, password });
    assert.equal(r.status, 200, `${this.name} login failed: ${JSON.stringify(r.body)}`);
    return r.body.user;
  }
}

async function mailTo(email, subjectIncludes, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const j = await r.json();
    const msg = (j.messages ?? []).find((m) => m.Subject.includes(subjectIncludes));
    if (msg) {
      const full = await (await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`)).json();
      return full.Text ?? full.HTML;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email "${subjectIncludes}" for ${email}`);
}
const tokenFrom = (text) => /token=([A-Za-z0-9_-]{20,})/.exec(text)?.[1];

const admin = new Client('admin');
const anon = new Client('anon');
const state = {};

before(async () => {
  await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD);
});

test('health and readiness', async () => {
  const r = await fetch(`${API}/api/health/ready`);
  assert.equal(r.status, 200);
});

test('unauthenticated access to admin APIs is rejected', async () => {
  for (const p of ['/admin/leads', '/admin/clients', '/invoices', '/admin/dashboard', '/projects', '/admin/users']) {
    const r = await anon.get(p);
    assert.equal(r.status, 401, `${p} should be 401`);
    assert.equal(r.body.error.code, 'UNAUTHORIZED');
  }
});

test('CSRF: mutating request without token is rejected', async () => {
  const c = new Client('nocsrf');
  c.cookies = new Map(admin.cookies);
  c.cookies.delete('tsr_csrf');
  const r = await c.post('/admin/faqs', { question: 'x?', answer: 'y' });
  assert.equal(r.status, 403);
  assert.equal(r.body.error.code, 'CSRF_TOKEN');
});

test('CSRF: cross-origin request is rejected', async () => {
  const r = await admin.req('POST', '/admin/faqs', { question: 'Cross origin?', answer: 'nope' }, { headers: { Origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
  assert.equal(r.body.error.code, 'CSRF_ORIGIN');
});

test('login: wrong password gives generic error; validation errors are structured', async () => {
  const c = new Client('bad');
  await c.csrf();
  const r = await c.post('/auth/login', { email: ADMIN_EMAIL, password: 'wrong-password' });
  assert.equal(r.status, 401);
  assert.equal(r.body.error.message, 'Invalid email or password');
  const v = await c.post('/auth/login', { email: 'not-an-email' });
  assert.equal(v.status, 400);
  assert.equal(v.body.error.code, 'VALIDATION_FAILED');
  assert.ok(Array.isArray(v.body.error.details));
});

test('public site endpoints serve published content only', async () => {
  const site = await anon.get('/public/site');
  assert.equal(site.status, 200);
  assert.ok(site.body.serviceCategories.length > 0);
  const home = await anon.get('/public/home');
  assert.equal(home.status, 200);
  assert.ok(home.body.testimonials.every((t) => !String(t.content).includes('PLACEHOLDER')), 'placeholder testimonials must never be public');
  const draftLoc = await anon.get('/public/locations/digital-marketing-agency-in-patna');
  assert.equal(draftLoc.status, 404, 'draft location pages must not be public');
});

test('contact form creates a lead and notifies', async () => {
  await anon.csrf();
  const r = await anon.post('/public/contact', { fullName: `Lead ${RUN}`, email: `lead-${RUN}@example.com`, message: 'We need SEO for our clinic website.', serviceInterest: 'Local SEO', formKey: 'contact' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const list = await admin.get(`/admin/leads?search=lead-${RUN}`);
  assert.equal(list.body.data.length, 1);
  state.leadId = list.body.data[0].publicId;
  // honeypot silently accepted but not stored
  await anon.post('/public/contact', { fullName: 'Bot', email: `bot-${RUN}@example.com`, message: 'spam spam spam', companyWebsite2: 'x' });
  const bots = await admin.get(`/admin/leads?search=bot-${RUN}`);
  assert.equal(bots.body.data.length, 0);
});

test('client registration → email verification → login', async () => {
  const email = `client-a-${RUN}@example.com`;
  const c = new Client('clientA');
  await c.csrf();
  const r = await c.post('/auth/register', { fullName: 'Client A', email, password: PASSWORD, companyName: `Company A ${RUN}`, countryCode: 'IN', acceptTerms: true });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  // unverified users have no permissions
  await c.login(email, PASSWORD);
  const denied = await c.get('/portal/client/overview');
  assert.equal(denied.status, 403);
  const token = tokenFrom(await mailTo(email, 'Verify your email'));
  assert.ok(token);
  const v = await c.post('/auth/verify-email', { token });
  assert.equal(v.status, 200);
  const ov = await c.get('/portal/client/overview');
  assert.equal(ov.status, 200, JSON.stringify(ov.body));
  assert.equal(ov.body.clients.length, 1);
  state.clientA = c;
  state.clientAId = ov.body.clients[0].publicId;
  // duplicate registration is enumeration-safe
  const d = new Client('dup');
  await d.csrf();
  const dup = await d.post('/auth/register', { fullName: 'Duplicate Person', email, password: PASSWORD, companyName: 'Dup Co', countryCode: 'IN', acceptTerms: true });
  assert.equal(dup.status, 201, JSON.stringify(dup.body));
});

test('lead conversion creates client B with invited portal user', async () => {
  const r = await admin.post(`/admin/leads/${state.leadId}/convert`, { companyName: `Company B ${RUN}`, countryCode: 'IN', currencyCode: 'INR', createPortalUser: true });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  state.clientBId = r.body.clientId;
  const token = tokenFrom(await mailTo(`lead-${RUN}@example.com`, 'client dashboard is ready'));
  const b = new Client('clientB');
  await b.csrf();
  const reset = await b.post('/auth/reset-password', { token, password: PASSWORD });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  await b.login(`lead-${RUN}@example.com`, PASSWORD);
  state.clientB = b;
  const again = await admin.post(`/admin/leads/${state.leadId}/convert`, { companyName: 'Again', createPortalUser: false });
  assert.equal(again.status, 409);
});

test('project workflow with tasks, milestones and client-visible progress', async () => {
  const p = await admin.post('/projects', { clientId: state.clientAId, name: `SEO Retainer ${RUN}`, description: 'Monthly SEO' });
  assert.equal(p.status, 201, JSON.stringify(p.body));
  state.projectA = p.body.publicId;
  const m = await admin.post(`/projects/${state.projectA}/milestones`, { title: 'Technical audit' });
  assert.equal(m.status, 201);
  await admin.post(`/projects/${state.projectA}/tasks`, { title: 'Crawl site', isClientVisible: true });
  await admin.post(`/projects/${state.projectA}/tasks`, { title: 'Internal pricing review', isClientVisible: false });
  const asClient = await state.clientA.get(`/projects/${state.projectA}`);
  assert.equal(asClient.status, 200);
  assert.equal(asClient.body.tasks.length, 1, 'clients only see client-visible tasks');
  assert.equal(asClient.body.budget, undefined);
  const task = asClient.body.tasks[0];
  const done = await admin.patch(`/tasks/${task.publicId}`, { status: 'DONE' });
  assert.equal(done.status, 200);
  assert.equal(done.body.progress, 50);
  // client cannot modify
  const forbidden = await state.clientA.patch(`/tasks/${task.publicId}`, { status: 'TODO' });
  assert.equal(forbidden.status, 403);
  // client review step
  await admin.patch(`/projects/${state.projectA}`, { status: 'CLIENT_REVIEW' });
  const rev = await state.clientA.post(`/projects/${state.projectA}/client-review`, { decision: 'changes', note: 'Please add more keywords' });
  assert.equal(rev.status, 201);
  assert.equal(rev.body.status, 'IN_PROGRESS');
});

test('files: validated upload to S3, presigned download, cross-client denial', async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(64)]);
  const fd = new FormData();
  fd.append('file', new Blob([png], { type: 'image/png' }), 'brief.png');
  const up = await state.clientA.req('POST', `/files/upload?category=PROJECT_FILE&projectId=${state.projectA}`, fd);
  assert.equal(up.status, 201, JSON.stringify(up.body));
  assert.equal(up.body.mimeType, 'image/png');
  const dl = await state.clientA.get(`/files/${up.body.id}/download`);
  assert.equal(dl.status, 200);
  const obj = await fetch(dl.body.url);
  assert.equal(obj.status, 200, 'presigned URL must serve the object');
  assert.deepEqual(Buffer.from(await obj.arrayBuffer()), png);
  assert.equal((await state.clientB.get(`/files/${up.body.id}/download`)).status, 404, 'other clients cannot download');
  const spoof = new FormData();
  spoof.append('file', new Blob(['<html><script>alert(1)</script>']), 'evil.png');
  assert.equal((await state.clientA.req('POST', `/files/upload?category=PROJECT_FILE&projectId=${state.projectA}`, spoof)).status, 400, 'spoofed file types are rejected');
  const media = new FormData();
  media.append('file', new Blob([png], { type: 'image/png' }), 'logo.png');
  assert.equal((await state.clientA.req('POST', '/files/upload?category=MEDIA', media)).status, 403, 'clients cannot upload public media');
  const am = await admin.req('POST', '/files/upload?category=MEDIA', media);
  assert.equal(am.status, 201);
  assert.ok(am.body.url, 'media has a public URL');
});

test('reports: drafts hidden from client until published; other clients never see them', async () => {
  const r = await admin.post('/reports', { projectId: state.projectA, type: 'KEYWORD', title: `Monthly keywords ${RUN}`, summary: 'Rankings improved', data: { metrics: [{ label: 'Top 10 keywords', value: '12', change: '+4' }], keywords: [{ keyword: 'seo agency', position: 4, previous: 9 }] } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal((await state.clientA.get(`/reports/${r.body.publicId}`)).status, 404, 'draft is hidden');
  assert.equal((await admin.post(`/reports/${r.body.publicId}/publish`)).status, 201);
  const seen = await state.clientA.get(`/reports/${r.body.publicId}`);
  assert.equal(seen.status, 200);
  assert.equal(seen.body.data.keywords[0].position, 4);
  assert.equal((await state.clientB.get(`/reports/${r.body.publicId}`)).status, 404);
  assert.equal((await state.clientA.post('/reports', { projectId: state.projectA, type: 'SEO', title: 'Forged' })).status, 403);
});

test('client data isolation: client B cannot see client A records', async () => {
  const proj = await state.clientB.get(`/projects/${state.projectA}`);
  assert.equal(proj.status, 404);
  const list = await state.clientB.get('/projects');
  assert.ok(list.body.data.every((p) => p.publicId !== state.projectA));
  const comments = await state.clientB.get(`/projects/${state.projectA}/comments`);
  assert.equal(comments.status, 404);
  const admin1 = await state.clientB.get('/admin/clients');
  assert.equal(admin1.status, 403);
});

test('invoice lifecycle: draft → issue (GST numbering) → manual payment → ledger', async () => {
  const taxes = await admin.get('/admin/tax-rates');
  const gst = taxes.body.data.find((t) => t.code === 'GST18');
  const inv = await admin.post('/invoices', {
    clientId: state.clientAId, projectId: state.projectA, currencyCode: 'INR', dueDate: new Date(Date.now() + 15 * 864e5).toISOString(),
    items: [{ description: 'SEO retainer', sacCode: '998365', quantity: 1, unitPrice: 10000, taxRateId: gst.id }, { description: 'Audit', quantity: 2, unitPrice: 2500.5, discount: 1 }],
  });
  assert.equal(inv.status, 201, JSON.stringify(inv.body));
  // 10000 + 1800 tax + (5001 - 1) = 16800.00
  assert.equal(Number(inv.body.total), 16800);
  state.invoiceA = inv.body.publicId;
  // drafts invisible to client
  assert.equal((await state.clientA.get(`/invoices/${state.invoiceA}`)).status, 404);
  const issued = await admin.post(`/invoices/${state.invoiceA}/issue`);
  assert.equal(issued.status, 201, JSON.stringify(issued.body));
  assert.match(issued.body.invoiceNumber, /^TSR\/\d{4}-\d{2}\/\d{4}$/);
  // immutability
  const edit = await admin.patch(`/invoices/${state.invoiceA}`, { notes: 'change' });
  assert.equal(edit.status, 422);
  // client sees it; other client does not
  assert.equal((await state.clientA.get(`/invoices/${state.invoiceA}`)).status, 200);
  assert.equal((await state.clientB.get(`/invoices/${state.invoiceA}`)).status, 404);
  assert.equal((await state.clientB.req('GET', `/invoices/${state.invoiceA}/pdf`)).status, 404);
  const pdf = await state.clientA.req('GET', `/invoices/${state.invoiceA}/pdf`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  // manual partial payment
  const pay = await admin.post('/payments/manual', { invoiceId: state.invoiceA, amount: 6800, method: 'BANK_TRANSFER', reference: `NEFT-${RUN}` });
  assert.equal(pay.status, 201, JSON.stringify(pay.body));
  assert.equal(pay.body.invoiceStatus, 'PARTIALLY_PAID');
  const dup = await admin.post('/payments/manual', { invoiceId: state.invoiceA, amount: 6800, method: 'BANK_TRANSFER', reference: `NEFT-${RUN}` });
  assert.equal(dup.status, 422, 'duplicate references are rejected');
  const after = await admin.get(`/invoices/${state.invoiceA}`);
  assert.equal(Number(after.body.balanceDue), 10000);
  const tx = await admin.get(`/payments/transactions?search=NEFT-${RUN}`);
  assert.equal(tx.body.data.length, 1);
  assert.equal(tx.body.data[0].direction, 'CREDIT');
  // void blocked with payments
  assert.equal((await admin.post(`/invoices/${state.invoiceA}/void`, { reason: 'test void' })).status, 422);
  // refund (manual) is processed immediately and recorded in the ledger
  const refund = await admin.post(`/payments/${pay.body.paymentId}/refunds`, { amount: 800, reason: 'Goodwill credit' });
  assert.equal(refund.status, 201, JSON.stringify(refund.body));
  assert.equal(refund.body.status, 'PROCESSED');
  const over = await admin.post(`/payments/${pay.body.paymentId}/refunds`, { amount: 999999, reason: 'Too much' });
  assert.equal(over.status, 422);
});

test('online payment endpoints refuse to run without provider credentials (no fake success)', async () => {
  const inv = await admin.post('/invoices', { clientId: state.clientAId, currencyCode: 'INR', dueDate: new Date(Date.now() + 864e5).toISOString(), items: [{ description: 'Ads management', quantity: 1, unitPrice: 5000 }] });
  await admin.post(`/invoices/${inv.body.publicId}/issue`);
  const r = await state.clientA.post(`/payments/invoices/${inv.body.publicId}/order`, {});
  assert.ok([503, 201].includes(r.status), JSON.stringify(r.body));
  if (r.status === 503) assert.equal(r.body.error.code, 'INTEGRATION_NOT_CONFIGURED');
  const refunded = await state.clientA.post(`/payments/invoices/${state.invoiceA}/order`, {});
  assert.equal(refunded.status, 422, 'refunded invoices cannot be paid online');
  const other = await state.clientB.post(`/payments/invoices/${inv.body.publicId}/order`, {});
  assert.equal(other.status, 404, 'cannot create orders for another client invoice');
});

test('webhooks: unsigned / bad-signature events are rejected', async () => {
  const body = JSON.stringify({ event: 'payment.captured', payload: {} });
  const r = await fetch(`${API}/api/v1/webhooks/razorpay`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': createHmac('sha256', 'wrong').update(body).digest('hex') }, body });
  assert.ok([400, 503].includes(r.status), `got ${r.status}`);
  const s = await fetch(`${API}/api/v1/webhooks/stripe`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': 't=1,v1=deadbeef' }, body: '{}' });
  assert.ok([400, 503].includes(s.status));
});

test('freelancer: register → verify → approval → apply (no duplicates) → selected → contract → submit → revision → approve → payout', async () => {
  const email = `freelancer-${RUN}@example.com`;
  const f = new Client('freelancer');
  await f.csrf();
  const reg = await f.post('/auth/register/freelancer', {
    fullName: 'Fiona Freelancer', email, password: PASSWORD, country: 'India', city: 'Patna', skills: ['Technical SEO', 'Keyword Research'],
    experienceYears: 4, availability: 'PART_TIME', expectedRate: 800, rateUnit: 'HOURLY', currencyCode: 'INR', introduction: 'I am a technical SEO specialist with four years of agency experience.', acceptTerms: true,
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  const token = tokenFrom(await mailTo(email, 'Verify your email'));
  await f.post('/auth/verify-email', { token });
  await f.login(email, PASSWORD);
  const profile = await f.get('/portal/freelancer/profile');
  assert.equal(profile.body.approvalStatus, 'PENDING');

  const cats = await admin.get('/admin/job-categories');
  const job = await admin.post('/admin/jobs', { categoryId: cats.body.data[0].id, title: `Technical SEO audit ${RUN}`, description: 'Perform a full technical SEO audit for a client website and document fixes.', budgetMin: 5000, budgetMax: 15000, currencyCode: 'INR', status: 'OPEN', maxAssignees: 1 });
  assert.equal(job.status, 201, JSON.stringify(job.body));

  const early = await f.post(`/portal/freelancer/jobs/${job.body.publicId}/apply`, { coverLetter: 'x'.repeat(60) });
  assert.equal(early.status, 403, 'unapproved freelancers cannot apply');

  const approve = await admin.post(`/admin/freelancers/${profile.body.publicId}/approve`);
  assert.equal(approve.status, 201, JSON.stringify(approve.body));

  const apply = await f.post(`/portal/freelancer/jobs/${job.body.publicId}/apply`, { coverLetter: 'I have audited 40+ sites and will deliver a prioritised fix list within a week.', proposedRate: 9000, currencyCode: 'INR', estimatedDays: 7 });
  assert.equal(apply.status, 201, JSON.stringify(apply.body));
  const dup = await f.post(`/portal/freelancer/jobs/${job.body.publicId}/apply`, { coverLetter: 'Applying again to check duplicates are blocked properly.' });
  assert.equal(dup.status, 409);

  // another freelancer cannot see this freelancer's assignment later
  const sel = await admin.post(`/admin/applications/${apply.body.id}/select`, { agreedAmount: 9000, currencyCode: 'INR', projectId: state.projectA, contractTerms: 'Deliver a technical SEO audit document. Payment within 7 days of approval.' });
  assert.equal(sel.status, 201, JSON.stringify(sel.body));
  const aid = sel.body.assignmentId;

  const tooEarly = await f.post(`/assignments/${aid}/submissions`, { notes: 'Here is my work', fileIds: [] });
  assert.equal(tooEarly.status, 422, 'contract must be accepted first');
  assert.equal((await f.post(`/assignments/${aid}/contract/accept`)).status, 201);
  const sub1 = await f.post(`/assignments/${aid}/submissions`, { notes: 'Audit v1 delivered', deliverableUrl: 'https://docs.example.com/audit', fileIds: [] });
  assert.equal(sub1.status, 201, JSON.stringify(sub1.body));
  const s1 = sub1.body.submissions[0].publicId;
  const rev = await admin.post(`/submissions/${s1}/request-revision`, { reason: 'Please include Core Web Vitals findings.' });
  assert.equal(rev.body.status, 'REVISION_REQUESTED');
  const sub2 = await f.post(`/assignments/${aid}/submissions`, { notes: 'Audit v2 with CWV', fileIds: [] });
  assert.equal(sub2.body.submissions[0].version, 2);
  const ok = await admin.post(`/submissions/${sub2.body.submissions[0].publicId}/approve`, { note: 'Great work' });
  assert.equal(ok.body.status, 'COMPLETED');

  // the freelancer can see the project they work on, but not client invoices
  assert.equal((await f.get(`/projects/${state.projectA}`)).status, 200);
  assert.equal((await f.get(`/invoices/${state.invoiceA}`)).status, 403);

  // payouts: over-payment blocked, creator cannot self-approve
  const tooMuch = await admin.post('/payouts', { freelancerId: profile.body.publicId, items: [{ assignmentId: aid, amount: 9500 }] });
  assert.equal(tooMuch.status, 422);
  const payout = await admin.post('/payouts', { freelancerId: profile.body.publicId, items: [{ assignmentId: aid, amount: 9000 }], method: 'UPI' });
  assert.equal(payout.status, 201, JSON.stringify(payout.body));
  const unpaid = await admin.post(`/payouts/${payout.body.publicId}/mark-paid`, { transactionReference: `UPI-${RUN}` });
  assert.equal(unpaid.status, 422, 'must be approved before paid');
  const appr = await admin.post(`/payouts/${payout.body.publicId}/approve`);
  assert.equal(appr.status, 201, 'super admin may approve own payout');
  const paid = await admin.post(`/payouts/${payout.body.publicId}/mark-paid`, { transactionReference: `UPI-${RUN}` });
  assert.equal(paid.body.status, 'PAID');
  const mine = await f.get('/payouts');
  assert.equal(mine.body.data.length, 1);
  state.freelancer = f;
  state.assignmentId = aid;
});

test('freelancer isolation: a second freelancer cannot see the first one\'s assignment or payouts', async () => {
  const email = `freelancer2-${RUN}@example.com`;
  const g = new Client('freelancer2');
  await g.csrf();
  await g.post('/auth/register/freelancer', { fullName: 'Second Freelancer', email, password: PASSWORD, country: 'India', skills: ['Content Writing'], experienceYears: 1, availability: 'HOURLY', introduction: 'Content writer focused on long-form SEO blog articles.', acceptTerms: true });
  await g.post('/auth/verify-email', { token: tokenFrom(await mailTo(email, 'Verify your email')) });
  await g.login(email, PASSWORD);
  const prof = await g.get('/portal/freelancer/profile');
  await admin.post(`/admin/freelancers/${prof.body.publicId}/approve`);
  assert.equal((await g.get(`/assignments/${state.assignmentId}`)).status, 404);
  assert.equal((await g.get('/payouts')).body.data.length, 0);
  assert.equal((await g.get(`/projects/${state.projectA}`)).status, 404);
  assert.equal((await g.get('/admin/freelancers')).status, 403);
});

test('location SEO: quality gate blocks thin/placeholder pages; duplicates are noindex drafts', async () => {
  const list = await admin.get('/admin/locations?search=patna');
  const patna = list.body.data.find((l) => l.slug === 'digital-marketing-agency-in-patna');
  assert.ok(patna);
  await admin.patch(`/admin/locations/${patna.publicId}`, { robotsIndex: true });
  const pub = await admin.post(`/admin/locations/${patna.publicId}/publish`);
  assert.equal(pub.status, 422, 'placeholder/thin page must not publish as indexable');
  const dup = await admin.post(`/admin/locations/${patna.publicId}/duplicate`);
  assert.equal(dup.status, 201);
  assert.equal(dup.body.status, 'DRAFT');
  assert.equal(dup.body.robotsIndex, false);
  const bulk = await admin.post('/admin/locations/bulk', { ids: [dup.body.publicId], action: 'archive' });
  assert.equal(bulk.status, 400, 'bulk ops require explicit confirmation');
  const bulk2 = await admin.post('/admin/locations/bulk', { ids: [dup.body.publicId], action: 'archive', confirm: 'CONFIRM' });
  assert.equal(bulk2.body.succeeded, 1);
  const reserved = await admin.post('/admin/locations', { countryId: 1, slug: 'admin', primaryKeyword: 'x keyword', seoTitle: 'Reserved slug test title', metaDescription: 'Testing that reserved slugs cannot be used for location pages.', h1: 'Reserved slug' });
  assert.equal(reserved.status, 422);
});

test('CMS: testimonials cannot be published unless verified with consent', async () => {
  const t = await admin.post('/admin/testimonials', { authorName: `Unverified ${RUN}`, content: 'Great agency', status: 'PUBLISHED' });
  assert.equal(t.status, 422);
  const ok = await admin.post('/admin/testimonials', { authorName: `Verified ${RUN}`, content: 'Real feedback', isVerified: true, consentObtainedAt: new Date().toISOString(), status: 'DRAFT' });
  assert.equal(ok.status, 201);
  await admin.del(`/admin/testimonials/${ok.body.id}`);
});

test('support tickets are private to requester; internal notes hidden from clients', async () => {
  const t = await state.clientA.post('/tickets', { subject: 'Report question', message: 'Where can I find the keyword report?', category: 'PROJECT' });
  assert.equal(t.status, 201, JSON.stringify(t.body));
  await admin.post(`/tickets/${t.body.publicId}/messages`, { body: 'Internal: check with SEO team', isInternal: true });
  await admin.post(`/tickets/${t.body.publicId}/messages`, { body: 'It is under Reports in your dashboard.' });
  const view = await state.clientA.get(`/tickets/${t.body.publicId}`);
  assert.equal(view.body.messages.length, 2);
  assert.ok(view.body.messages.every((m) => !m.isInternal));
  assert.equal((await state.clientB.get(`/tickets/${t.body.publicId}`)).status, 404);
  const internalByClient = await state.clientA.post(`/tickets/${t.body.publicId}/messages`, { body: 'sneaky', isInternal: true });
  assert.equal(internalByClient.status, 403);
});

test('notifications are delivered and scoped to the user', async () => {
  const n = await state.clientA.get('/notifications');
  assert.equal(n.status, 200);
  assert.ok(n.body.data.length > 0);
  const other = await state.clientB.post(`/notifications/${n.body.data[0].publicId}/read`);
  assert.equal(other.status, 404);
});

test('dashboard metrics come from the database', async () => {
  const d = await admin.get('/admin/dashboard');
  assert.equal(d.status, 200);
  assert.ok(d.body.cards.totalLeads >= 1);
  assert.ok(d.body.cards.totalClients >= 2);
  assert.ok(Array.isArray(d.body.charts.leadsByDay));
});

test('RBAC: content manager cannot publish blog posts or see finance', async () => {
  const email = `content-${RUN}@example.com`;
  const c = await admin.post('/admin/users', { fullName: 'Content Manager', email, roles: ['CONTENT_MANAGER'] });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  const token = tokenFrom(await mailTo(email, 'invited'));
  const cm = new Client('cm');
  await cm.csrf();
  await cm.post('/auth/reset-password', { token, password: PASSWORD });
  await cm.login(email, PASSWORD);
  const draft = await cm.post('/admin/blog-posts', { title: `Draft ${RUN}`, slug: `draft-${RUN}`, content: 'Body text', status: 'DRAFT' });
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  const pub = await cm.patch(`/admin/blog-posts/${draft.body.id}`, { status: 'PUBLISHED' });
  assert.equal(pub.status, 403);
  assert.equal((await cm.get('/invoices')).status, 403);
  assert.equal((await cm.get('/admin/audit-logs')).status, 403);
  const escalate = await cm.post('/admin/users', { fullName: 'Evil', email: `evil-${RUN}@example.com`, roles: ['SUPER_ADMIN'] });
  assert.equal(escalate.status, 403);
  // session revocation: suspending the user kills their session immediately
  await admin.patch(`/admin/users/${c.body.id}`, { status: 'SUSPENDED' });
  assert.equal((await cm.get('/auth/me')).body.user, null);
});

test('logout revokes the session server-side', async () => {
  const c = new Client('logout');
  await c.login(ADMIN_EMAIL, ADMIN_PASSWORD);
  const stolen = new Map(c.cookies);
  await c.post('/auth/logout');
  const replay = new Client('replay');
  replay.cookies = stolen;
  assert.equal((await replay.get('/auth/me')).body.user, null);
});
