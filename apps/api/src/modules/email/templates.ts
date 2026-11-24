import { env } from '../../config/env';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Inter,Arial,sans-serif;color:#0f172a">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;max-width:100%">
<tr><td style="background:#071426;padding:20px 28px;color:#F8FAFC;font-weight:700;font-size:18px">The SEO <span style="color:#00C2FF">Rush</span></td></tr>
<tr><td style="padding:28px">
<h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.6;color:#334155">${body}</div>
${cta ? `<p style="margin:28px 0 8px"><a href="${esc(cta.url)}" style="background:#00C2FF;color:#071426;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block">${esc(cta.label)}</a></p>
<p style="font-size:12px;color:#64748b;word-break:break-all">Or open: ${esc(cta.url)}</p>` : ''}
</td></tr>
<tr><td style="padding:16px 28px;background:#f8fafc;font-size:12px;color:#64748b">You received this email because of activity on your The SEO Rush account. ${esc(env.APP_URL)}</td></tr>
</table></td></tr></table></body></html>`;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export const templates = {
  verifyEmail: (name: string, url: string): RenderedEmail => ({
    subject: 'Verify your email address',
    html: layout(`Welcome, ${name}`, '<p>Please confirm your email address to activate your account. This link expires in 24 hours.</p>', { label: 'Verify email', url }),
    text: `Welcome ${name}. Verify your email: ${url}`,
  }),
  resetPassword: (name: string, url: string): RenderedEmail => ({
    subject: 'Reset your password',
    html: layout('Password reset requested', `<p>Hi ${esc(name)}, we received a request to reset your password. This link expires in 1 hour. If you did not request this, you can ignore this email.</p>`, { label: 'Reset password', url }),
    text: `Reset your password: ${url}`,
  }),
  passwordChanged: (name: string): RenderedEmail => ({
    subject: 'Your password was changed',
    html: layout('Password changed', `<p>Hi ${esc(name)}, your password was just changed and other sessions were signed out. If this was not you, reset your password immediately and contact support.</p>`),
    text: 'Your password was changed.',
  }),
  newLead: (lead: { fullName: string; email: string; phone?: string | null; serviceInterest?: string | null; message?: string | null }, url: string): RenderedEmail => ({
    subject: `New enquiry from ${lead.fullName}`,
    html: layout('New website enquiry', `<p><b>${esc(lead.fullName)}</b> &lt;${esc(lead.email)}&gt; ${lead.phone ? esc(lead.phone) : ''}</p><p>Interest: ${esc(lead.serviceInterest ?? '—')}</p><p style="white-space:pre-wrap">${esc(lead.message ?? '')}</p>`, { label: 'Open lead', url }),
    text: `New lead ${lead.fullName} ${lead.email}`,
  }),
  leadAcknowledgement: (name: string): RenderedEmail => ({
    subject: 'We received your enquiry — The SEO Rush',
    html: layout(`Thanks, ${name}`, '<p>We have received your message and a member of our team will get back to you within one business day.</p>'),
    text: 'Thanks for contacting The SEO Rush. We will reply within one business day.',
  }),
  notification: (title: string, body: string | null | undefined, url?: string): RenderedEmail => ({
    subject: title,
    html: layout(title, `<p>${esc(body ?? '')}</p>`, url ? { label: 'Open dashboard', url } : undefined),
    text: `${title}\n${body ?? ''}\n${url ?? ''}`,
  }),
};
