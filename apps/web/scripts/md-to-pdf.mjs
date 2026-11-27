/**
 * Render a Markdown document to a branded A4 PDF (cover, contents, page numbers).
 *   node apps/web/scripts/md-to-pdf.mjs <input.md> <output.pdf> "<Cover title>" "<Cover subtitle>"
 */
import { chromium } from '@playwright/test';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { marked } from 'marked';

const [input, output, title = 'Document', subtitle = ''] = process.argv.slice(2);
if (!input || !output) {
  console.error('usage: md-to-pdf.mjs <input.md> <output.pdf> [title] [subtitle]');
  process.exit(1);
}
const md = readFileSync(resolve(input), 'utf8').replace(/^# .*\n/, '');
const headings = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
let n = 0;
const renderer = new marked.Renderer();
renderer.heading = ({ tokens, depth }) => {
  const text = marked.Parser.parseInline(tokens);
  if (depth === 2) return `<h2 id="s${++n}">${text}</h2>`;
  return `<h${depth}>${text}</h${depth}>`;
};
marked.use({ renderer, gfm: true });
const date = new Date().toISOString().slice(0, 10);

const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
  body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0a1428; font-size: 10pt; line-height: 1.55; }
  .cover { height: 250mm; display: flex; flex-direction: column; justify-content: space-between; color: #f5f8fc; padding: 22mm 18mm; margin: -22mm -14mm 0; page-break-after: always;
    background: radial-gradient(700px 400px at 10% 0%, rgba(0,194,255,.35), transparent 60%), radial-gradient(600px 400px at 100% 20%, rgba(124,92,255,.45), transparent 60%), #050b18; }
  .cover .brand { font-size: 16pt; font-weight: 800; } .cover .brand b { background: linear-gradient(110deg,#00c2ff,#a855f7); -webkit-background-clip: text; color: transparent; }
  .cover h1 { font-size: 30pt; line-height: 1.1; margin: 0; color: #fff; }
  .cover .bar { height: 4px; width: 90px; background: linear-gradient(90deg,#00c2ff,#a855f7); margin: 14px 0; }
  .cover .meta { color: #96a3b8; font-size: 10pt; }
  .toc { page-break-after: always; } .toc ol { padding-left: 18px; } .toc li { padding: 4px 0; border-bottom: 1px dotted #cbd5e1; }
  h1.toc-title { font-size: 18pt; border-bottom: 3px solid #00c2ff; padding-bottom: 4px; }
  h2 { font-size: 15pt; color: #050b18; border-bottom: 2px solid #00c2ff; padding-bottom: 4px; margin-top: 26px; page-break-after: avoid; }
  h3 { font-size: 12pt; color: #0f1e3a; page-break-after: avoid; }
  p, li { orphans: 3; widows: 3; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 8.8pt; }
  tr { page-break-inside: avoid; }
  th { background: #0a1428; color: #f5f8fc; text-align: left; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 7px; vertical-align: top; word-break: break-word; }
  tr:nth-child(even) td { background: #f1f5f9; }
  code { font-family: Consolas, monospace; font-size: 8.8pt; background: #eef2f8; padding: 1px 4px; border-radius: 3px; }
  pre { background: #050b18; color: #e2e8f0; padding: 10px 12px; border-radius: 8px; white-space: pre-wrap; page-break-inside: avoid; }
  pre code { background: none; color: inherit; }
  blockquote { border-left: 4px solid #00c2ff; background: #ecfaff; margin: 10px 0; padding: 6px 12px; color: #0f1e3a; border-radius: 0 6px 6px 0; }
  hr { border: 0; border-top: 1px solid #e3e8f1; margin: 18px 0; }
</style></head><body>
<div class="cover"><div class="brand">The SEO <b>Rush</b></div>
<div><div class="bar"></div><h1>${title}</h1><p style="font-size:12pt;color:#cbd5e1;max-width:150mm">${subtitle}</p></div>
<div class="meta">Generated ${date} · Matches the repository's render.yaml and Dockerfiles</div></div>
<div class="toc"><h1 class="toc-title">Contents</h1><ol>${headings.map((h) => `<li>${marked.parseInline(h)}</li>`).join('')}</ol></div>
${marked.parse(md)}
</body></html>`;

const tmp = resolve(output + '.html');
writeFileSync(tmp, html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('file:///' + tmp.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.pdf({
  path: resolve(output),
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  margin: { top: '20mm', bottom: '18mm', left: '14mm', right: '14mm' },
  headerTemplate: `<div style="font-size:7px;width:100%;padding:0 14mm;color:#64748b;display:flex;justify-content:space-between"><span>The SEO Rush — ${title}</span><span>${date}</span></div>`,
  footerTemplate: `<div style="font-size:7px;width:100%;padding:0 14mm;color:#64748b;text-align:right">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
});
await browser.close();
if (!process.env.KEEP_HTML) unlinkSync(tmp);
console.log(`PDF written: ${resolve(output)}`);
