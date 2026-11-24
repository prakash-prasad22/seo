/**
 * Generates reference documentation FROM THE IMPLEMENTATION:
 *  - docs/api/ENDPOINTS.md        (from the running API's OpenAPI document, incl. x-permissions)
 *  - docs/database/TABLES.md      (from packages/db/prisma/schema.prisma)
 *  - docs/database/ER_DIAGRAMS.md (Mermaid ER diagrams per module, from the schema)
 * Usage: API_URL=http://localhost:4100 node apps/web/scripts/generate-docs.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const API = process.env.API_URL ?? 'http://localhost:4100';

// ------------------------------------------------------------------ API inventory
const spec = await (await fetch(`${API}/api/docs-json`)).json();
const ops = [];
for (const [path, methods] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    const perms = op['x-permissions'];
    const pub = op['x-auth'] === 'public';
    const params = (op.parameters ?? []).map((p) => `${p.name}${p.in === 'path' ? ' (path)' : ''}`);
    const body = op.requestBody?.content?.['application/json']?.schema ?? op.requestBody?.content?.['multipart/form-data']?.schema;
    const bodyFields = body?.properties ? Object.entries(body.properties).map(([k, v]) => `${k}${(body.required ?? []).includes(k) ? '*' : ''}: ${v.type ?? (v.enum ? 'enum' : v.anyOf ? 'union' : 'object')}`) : [];
    ops.push({ tag: op.tags?.[0] ?? 'Other', method: method.toUpperCase(), path, summary: op.summary ?? '', auth: pub ? 'Public' : perms ? 'Session' : 'Session', perms: pub ? '—' : perms ? perms.join(' \\| ') : 'Any authenticated user', params, bodyFields });
  }
}
ops.sort((a, b) => a.tag.localeCompare(b.tag) || a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
const tags = [...new Set(ops.map((o) => o.tag))];
let md = `# API endpoint inventory\n\n> Generated from the running API's OpenAPI document (${new Date().toISOString().slice(0, 10)}). ${ops.length} operations across ${Object.keys(spec.paths).length} paths.\n> Base URL: \`/api/v1\` (health endpoints are version-neutral under \`/api/health\`). Interactive docs: \`/api/docs\` (non-production).\n\n`;
md += `**Conventions** — Authentication: HTTP-only \`tsr_session\` cookie. Mutating requests require the \`X-CSRF-Token\` header (double-submit of the \`tsr_csrf\` cookie) and a same-site Origin. "Required permission" lists alternatives (any one is sufficient); \`.own\` permissions are additionally restricted to records the caller owns. Fields marked \`*\` are required. Errors use \`{ error: { code, message, details? }, correlationId }\`.\n\n`;
md += `| Tag | Operations |\n|---|---|\n${tags.map((t) => `| ${t} | ${ops.filter((o) => o.tag === t).length} |`).join('\n')}\n\n`;
for (const t of tags) {
  md += `## ${t}\n\n| Method | Endpoint | Auth | Required permission | Parameters | Request body |\n|---|---|---|---|---|---|\n`;
  for (const o of ops.filter((x) => x.tag === t)) {
    md += `| ${o.method} | \`${o.path}\` | ${o.auth} | ${o.perms} | ${o.params.join(', ') || '—'} | ${o.bodyFields.join(', ') || '—'} |\n`;
  }
  md += '\n';
}
mkdirSync(resolve(ROOT, 'docs/api'), { recursive: true });
writeFileSync(resolve(ROOT, 'docs/api/ENDPOINTS.md'), md);
writeFileSync(resolve(ROOT, 'docs/api/openapi.json'), JSON.stringify(spec, null, 2));

// ------------------------------------------------------------------ Database reference
const schema = readFileSync(resolve(ROOT, 'packages/db/prisma/schema.prisma'), 'utf8');
const models = [];
const re = /\/\/ ([^\n]*)\n|model (\w+) \{([\s\S]*?)\n\}/g;
let section = 'Other';
for (const m of schema.matchAll(/(?:\/\/ -{10,}\n\/\/ ([^\n]+)\n\/\/ -{10,})|model (\w+) \{([\s\S]*?)\n\}/g)) {
  if (m[1]) { section = m[1].trim(); continue; }
  const name = m[2];
  const body = m[3];
  const table = /@@map\("([^"]+)"\)/.exec(body)?.[1] ?? name;
  const fields = [];
  const relations = [];
  for (const line of body.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !l.startsWith('@@'))) {
    const [fname, ftype, ...rest] = line.split(/\s+/);
    const attrs = rest.join(' ');
    const base = ftype.replace(/[?[\]]/g, '');
    const isRel = /^[A-Z]/.test(base) && (attrs.includes('@relation') || schema.includes(`model ${base} {`));
    if (isRel && schema.includes(`model ${base} {`)) {
      relations.push({ name: fname, target: base, many: ftype.endsWith('[]'), optional: ftype.endsWith('?'), owning: attrs.includes('fields:') });
      continue;
    }
    const db = /@db\.(\w+(?:\([^)]*\))?)/.exec(attrs)?.[1];
    fields.push({ name: fname, type: `${base}${db ? ` (${db})` : ''}`, nullable: ftype.endsWith('?'), pk: attrs.includes('@id'), unique: attrs.includes('@unique'), def: /@default\(([^)]*\)?)\)/.exec(attrs)?.[1] });
  }
  const indexes = [...body.matchAll(/@@(unique|index|id)\(\[([^\]]+)\]/g)].map((x) => `${x[1]}(${x[2]})`);
  models.push({ section, name, table, fields, relations, indexes });
}
let db = `# Database table reference\n\n> Generated from \`packages/db/prisma/schema.prisma\`. ${models.length} tables (MySQL 8.4, InnoDB, utf8mb4).\n\n`;
for (const sec of [...new Set(models.map((x) => x.section))]) {
  db += `## ${sec}\n\n`;
  for (const mm of models.filter((x) => x.section === sec)) {
    db += `### \`${mm.table}\` (${mm.name})\n\n| Column | Type | Null | Key / default |\n|---|---|---|---|\n`;
    for (const f of mm.fields) db += `| ${f.name} | ${f.type} | ${f.nullable ? 'yes' : 'no'} | ${[f.pk && 'PK', f.unique && 'UNIQUE', f.def && `default ${f.def}`].filter(Boolean).join(', ') || ''} |\n`;
    const owning = mm.relations.filter((r) => r.owning);
    if (owning.length) db += `\n**Foreign keys:** ${owning.map((r) => `${r.name} → \`${models.find((x) => x.name === r.target)?.table ?? r.target}\``).join('; ')}\n`;
    if (mm.indexes.length) db += `\n**Indexes / constraints:** ${mm.indexes.join('; ')}\n`;
    db += '\n';
  }
}
mkdirSync(resolve(ROOT, 'docs/database'), { recursive: true });
writeFileSync(resolve(ROOT, 'docs/database/TABLES.md'), db);

// ------------------------------------------------------------------ ER diagrams per module
let er = `# Entity-relationship diagrams\n\n> Generated from the Prisma schema. One diagram per module; cross-module relations point to tables shown in other diagrams.\n\n`;
for (const sec of [...new Set(models.map((x) => x.section))]) {
  const inSec = models.filter((x) => x.section === sec);
  const lines = new Set();
  for (const mm of inSec) {
    for (const r of mm.relations.filter((x) => x.owning)) {
      const target = models.find((x) => x.name === r.target);
      if (!target) continue;
      lines.add(`  ${target.table} ${r.optional ? '|o' : '||'}--o{ ${mm.table} : "${r.name}"`);
    }
  }
  const entities = inSec.map((mm) => `  ${mm.table} {\n${mm.fields.filter((f) => f.pk || f.unique || /Id$/.test(f.name) || ['status', 'slug', 'amount', 'total'].includes(f.name)).slice(0, 8).map((f) => `    ${f.type.split(' ')[0].replace(/[^A-Za-z]/g, '')} ${f.name}${f.pk ? ' PK' : /Id$/.test(f.name) && f.name !== 'publicId' ? ' FK' : f.unique ? ' UK' : ''}`).join('\n')}\n  }`).join('\n');
  er += `## ${sec}\n\n\`\`\`mermaid\nerDiagram\n${[...lines].join('\n')}\n${entities}\n\`\`\`\n\n`;
}
writeFileSync(resolve(ROOT, 'docs/database/ER_DIAGRAMS.md'), er);
console.log(`Generated: ${ops.length} API operations, ${models.length} tables`);
