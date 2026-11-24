import { BILLING_PERIODS, CONTENT_STATUSES, SUPPORTED_CURRENCIES } from '@tsr/shared';
import type { PermissionKey } from '@tsr/shared';
import type { Column } from '@/components/dashboard/data-table';
import { Badge, StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

export type FieldDef =
  | { name: string; label: string; type: 'text' | 'textarea' | 'markdown' | 'url' | 'email'; required?: boolean; hint?: string; max?: number; full?: boolean }
  | { name: string; label: string; type: 'slug'; from: string; required?: boolean }
  | { name: string; label: string; type: 'number' | 'money'; required?: boolean; hint?: string; step?: string }
  | { name: string; label: string; type: 'boolean'; hint?: string }
  | { name: string; label: string; type: 'date' }
  | { name: string; label: string; type: 'select'; options: readonly string[]; required?: boolean; hint?: string }
  | { name: string; label: string; type: 'relation'; endpoint: string; labelKey: string; required?: boolean; query?: Record<string, string> }
  | { name: string; label: string; type: 'multi-relation'; endpoint: string; labelKey: string; valueFrom?: (row: Record<string, unknown>) => number[] }
  | { name: string; label: string; type: 'repeater'; fields: { name: string; label: string; type?: 'text' | 'textarea' | 'boolean' | 'icon' }[]; full?: boolean }
  | { name: string; label: string; type: 'json'; hint?: string; full?: boolean }
  | { name: string; label: string; type: 'string-list'; hint?: string };

export interface ResourceConfig {
  title: string;
  singular: string;
  endpoint: string;
  read: PermissionKey[];
  write: PermissionKey[];
  description?: string;
  columns: Column<Record<string, unknown>>[];
  filters?: { key: string; label: string; options: { value: string; label: string }[] }[];
  fields: FieldDef[];
  sections?: { title: string; fields: string[] }[];
  defaultSort?: string;
  defaults?: Record<string, unknown>;
  previewUrl?: (row: Record<string, unknown>) => string | null;
  /** Child editor rendered below the form (e.g. homepage sections) */
  childEditor?: 'page-sections';
}

const statusFilter = { key: 'status', label: 'Status', options: CONTENT_STATUSES.map((s) => ({ value: s, label: humanize(s) })) };
const statusField: FieldDef = { name: 'status', label: 'Status', type: 'select', options: CONTENT_STATUSES };
const seoFields: FieldDef[] = [
  { name: 'seoTitle', label: 'SEO title', type: 'text', max: 70, hint: '30–65 characters recommended' },
  { name: 'metaDescription', label: 'Meta description', type: 'textarea', max: 170, hint: '70–165 characters' },
  { name: 'canonicalUrl', label: 'Canonical URL', type: 'url', hint: 'Leave empty to use the page URL' },
  { name: 'robotsIndex', label: 'Allow search engines to index', type: 'boolean' },
];
const st = (r: Record<string, unknown>) => <StatusBadge status={r.status as string} />;
const date = (k: string) => (r: Record<string, unknown>) => formatDate(r[k] as string);
const yes = (k: string) => (r: Record<string, unknown>) => (r[k] ? <Badge tone="green">Yes</Badge> : <Badge>No</Badge>);

export const RESOURCES: Record<string, ResourceConfig> = {
  pages: {
    title: 'Pages', singular: 'page', endpoint: '/admin/pages', read: ['cms.read'], write: ['cms.manage'], defaultSort: 'updatedAt',
    description: 'Homepage, About and legal pages. Homepage sections are edited on the Home page record.',
    columns: [{ key: 'title', header: 'Title', sortable: true, render: (r) => <span className="font-medium">{String(r.title)}</span> }, { key: 'slug', header: 'Slug' }, { key: 'pageType', header: 'Type', render: (r) => humanize(r.pageType as string) }, { key: 'status', header: 'Status', render: st }, { key: 'updatedAt', header: 'Updated', render: date('updatedAt'), sortable: true, hideOnMobile: true }],
    filters: [statusFilter],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'title', required: true },
      { name: 'pageType', label: 'Type', type: 'select', options: ['HOME', 'STANDARD', 'LEGAL', 'LANDING'] }, statusField,
      { name: 'excerpt', label: 'Summary', type: 'textarea', max: 500 }, { name: 'content', label: 'Content (Markdown)', type: 'markdown', full: true },
      { name: 'isPlaceholder', label: 'Contains placeholder content (adds notice & noindex)', type: 'boolean' }, ...seoFields, { name: 'ogImageUrl', label: 'Social share image URL', type: 'url' },
    ],
    defaults: { pageType: 'STANDARD', status: 'DRAFT', robotsIndex: true },
    previewUrl: (r) => (r.status === 'PUBLISHED' ? (r.slug === 'home' ? '/' : `/${r.slug}`) : null),
    childEditor: 'page-sections',
  },
  services: {
    title: 'Services', singular: 'service', endpoint: '/admin/services', read: ['service.read'], write: ['service.manage'], defaultSort: 'sortOrder',
    columns: [{ key: 'name', header: 'Service', sortable: true, render: (r) => <span className="font-medium">{String(r.name)}</span> }, { key: 'category', header: 'Category', render: (r) => (r.category as { name: string } | null)?.name ?? '—', hideOnMobile: true }, { key: 'status', header: 'Status', render: st }, { key: 'sortOrder', header: 'Order', sortable: true, hideOnMobile: true }],
    filters: [statusFilter],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true },
      { name: 'categoryId', label: 'Category', type: 'relation', endpoint: '/admin/service-categories', labelKey: 'name' }, statusField,
      { name: 'icon', label: 'Icon name (Lucide)', type: 'text', hint: 'e.g. Search, MapPin, Target, Code' }, { name: 'sortOrder', label: 'Sort order', type: 'number' },
      { name: 'shortDescription', label: 'Short description', type: 'textarea', max: 500 }, { name: 'description', label: 'Full description (Markdown)', type: 'markdown', full: true },
      { name: 'startingPrice', label: 'Starting price (optional)', type: 'money' }, { name: 'priceCurrency', label: 'Price currency', type: 'select', options: SUPPORTED_CURRENCIES },
      { name: 'heroImageUrl', label: 'Hero image URL', type: 'url' },
      { name: 'features', label: 'Process / features', type: 'repeater', fields: [{ name: 'title', label: 'Title' }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'icon', label: 'Icon', type: 'icon' }], full: true },
      { name: 'faqs', label: 'FAQs', type: 'repeater', fields: [{ name: 'question', label: 'Question' }, { name: 'answer', label: 'Answer', type: 'textarea' }], full: true },
      ...seoFields,
    ],
    defaults: { status: 'DRAFT', robotsIndex: true },
    previewUrl: (r) => (r.status === 'PUBLISHED' ? `/services/${r.slug}` : null),
  },
  'service-categories': {
    title: 'Service categories', singular: 'category', endpoint: '/admin/service-categories', read: ['service.read'], write: ['service.manage'], defaultSort: 'sortOrder',
    columns: [{ key: 'name', header: 'Name' }, { key: 'slug', header: 'Slug' }, { key: 'sortOrder', header: 'Order' }],
    fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'sortOrder', label: 'Sort order', type: 'number' }],
  },
  'pricing-plans': {
    title: 'Pricing plans', singular: 'plan', endpoint: '/admin/pricing-plans', read: ['service.read'], write: ['service.manage'], defaultSort: 'sortOrder',
    description: 'Only published plans appear on the website. Seeded plans are placeholders — set real prices before publishing.',
    columns: [{ key: 'name', header: 'Plan', render: (r) => <span className="font-medium">{String(r.name)}</span> }, { key: 'price', header: 'Price', render: (r) => formatMoney(r.price as string, r.currencyCode as string) }, { key: 'billingPeriod', header: 'Billing', render: (r) => humanize(r.billingPeriod as string) }, { key: 'isPublished', header: 'Published', render: yes('isPublished') }],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true },
      { name: 'serviceId', label: 'Service (optional)', type: 'relation', endpoint: '/admin/services', labelKey: 'name' },
      { name: 'price', label: 'Price', type: 'money', required: true }, { name: 'currencyCode', label: 'Currency', type: 'select', options: SUPPORTED_CURRENCIES, required: true },
      { name: 'billingPeriod', label: 'Billing period', type: 'select', options: BILLING_PERIODS }, { name: 'sortOrder', label: 'Sort order', type: 'number' },
      { name: 'description', label: 'Description', type: 'textarea' }, { name: 'isFeatured', label: 'Highlight as most popular', type: 'boolean' }, { name: 'isPublished', label: 'Published', type: 'boolean' },
      { name: 'features', label: 'Plan features', type: 'repeater', fields: [{ name: 'label', label: 'Feature' }, { name: 'isIncluded', label: 'Included', type: 'boolean' }], full: true },
    ],
    defaults: { currencyCode: 'INR', billingPeriod: 'MONTHLY', isPublished: false },
  },
  'blog-posts': {
    title: 'Blog posts', singular: 'post', endpoint: '/admin/blog-posts', read: ['blog.read'], write: ['blog.write'], defaultSort: 'updatedAt',
    columns: [{ key: 'title', header: 'Title', sortable: true, render: (r) => <span className="font-medium">{String(r.title)}</span> }, { key: 'category', header: 'Category', render: (r) => (r.category as { name: string } | null)?.name ?? '—', hideOnMobile: true }, { key: 'author', header: 'Author', render: (r) => (r.author as { fullName: string } | null)?.fullName ?? '—', hideOnMobile: true }, { key: 'status', header: 'Status', render: st }, { key: 'publishedAt', header: 'Published', render: date('publishedAt'), sortable: true, hideOnMobile: true }],
    filters: [statusFilter],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'title', required: true },
      { name: 'categoryId', label: 'Category', type: 'relation', endpoint: '/admin/blog-categories', labelKey: 'name' }, statusField,
      { name: 'tagIds', label: 'Tags', type: 'multi-relation', endpoint: '/admin/blog-tags', labelKey: 'name', valueFrom: (r) => ((r.tags as { tagId: number }[]) ?? []).map((t) => t.tagId) },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', max: 500 }, { name: 'content', label: 'Content (Markdown)', type: 'markdown', required: true, full: true },
      { name: 'coverImageUrl', label: 'Cover image URL', type: 'url' }, { name: 'publishedAt', label: 'Publish date (optional schedule)', type: 'date' }, ...seoFields,
    ],
    defaults: { status: 'DRAFT', robotsIndex: true },
    previewUrl: (r) => (r.status === 'PUBLISHED' ? `/blog/${r.slug}` : null),
  },
  'blog-categories': { title: 'Blog categories', singular: 'category', endpoint: '/admin/blog-categories', read: ['blog.read'], write: ['blog.write'], columns: [{ key: 'name', header: 'Name' }, { key: 'slug', header: 'Slug' }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }, { name: 'description', label: 'Description', type: 'textarea' }] },
  'blog-tags': { title: 'Blog tags', singular: 'tag', endpoint: '/admin/blog-tags', read: ['blog.read'], write: ['blog.write'], columns: [{ key: 'name', header: 'Name' }, { key: 'slug', header: 'Slug' }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }] },
  portfolio: {
    title: 'Portfolio', singular: 'portfolio item', endpoint: '/admin/portfolio', read: ['portfolio.manage'], write: ['portfolio.manage'], defaultSort: 'sortOrder',
    description: 'Only publish projects you have permission to show. Placeholder items cannot be published.',
    columns: [{ key: 'title', header: 'Title', render: (r) => <span className="font-medium">{String(r.title)}</span> }, { key: 'clientName', header: 'Client', hideOnMobile: true }, { key: 'isPlaceholder', header: 'Placeholder', render: yes('isPlaceholder') }, { key: 'status', header: 'Status', render: st }],
    filters: [statusFilter],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'title', required: true }, { name: 'clientName', label: 'Client name', type: 'text' }, statusField,
      { name: 'serviceId', label: 'Service', type: 'relation', endpoint: '/admin/services', labelKey: 'name' }, { name: 'industryId', label: 'Industry', type: 'relation', endpoint: '/admin/industries', labelKey: 'name' },
      { name: 'summary', label: 'Summary', type: 'textarea', max: 500 }, { name: 'description', label: 'Description (Markdown)', type: 'markdown', full: true },
      { name: 'coverImageUrl', label: 'Cover image URL', type: 'url' }, { name: 'projectUrl', label: 'Live project URL', type: 'url' }, { name: 'gallery', label: 'Gallery image URLs', type: 'string-list' },
      { name: 'sortOrder', label: 'Sort order', type: 'number' }, { name: 'isPlaceholder', label: 'Placeholder content', type: 'boolean' },
    ],
    defaults: { status: 'DRAFT', isPlaceholder: false },
  },
  'case-studies': {
    title: 'Case studies', singular: 'case study', endpoint: '/admin/case-studies', read: ['portfolio.manage'], write: ['portfolio.manage'], defaultSort: 'updatedAt',
    description: 'Case studies can only be published when the results are verified with the client. Never publish invented metrics.',
    columns: [{ key: 'title', header: 'Title', render: (r) => <span className="font-medium">{String(r.title)}</span> }, { key: 'clientName', header: 'Client', hideOnMobile: true }, { key: 'isVerified', header: 'Verified', render: yes('isVerified') }, { key: 'status', header: 'Status', render: st }],
    filters: [statusFilter],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'title', required: true }, { name: 'clientName', label: 'Client name', type: 'text' }, statusField,
      { name: 'serviceId', label: 'Service', type: 'relation', endpoint: '/admin/services', labelKey: 'name' }, { name: 'industryId', label: 'Industry', type: 'relation', endpoint: '/admin/industries', labelKey: 'name' },
      { name: 'summary', label: 'Summary', type: 'textarea' }, { name: 'challenge', label: 'Challenge', type: 'markdown', full: true }, { name: 'solution', label: 'Solution', type: 'markdown', full: true }, { name: 'results', label: 'Results', type: 'markdown', full: true },
      { name: 'metrics', label: 'Verified metrics', type: 'repeater', fields: [{ name: 'label', label: 'Label' }, { name: 'value', label: 'Value' }], full: true },
      { name: 'coverImageUrl', label: 'Cover image URL', type: 'url' }, { name: 'seoTitle', label: 'SEO title', type: 'text', max: 70 }, { name: 'metaDescription', label: 'Meta description', type: 'textarea', max: 170 },
      { name: 'isVerified', label: 'Results verified with client', type: 'boolean' }, { name: 'isPlaceholder', label: 'Placeholder content', type: 'boolean' },
    ],
    defaults: { status: 'DRAFT', isVerified: false, isPlaceholder: false },
  },
  testimonials: {
    title: 'Testimonials', singular: 'testimonial', endpoint: '/admin/testimonials', read: ['portfolio.manage'], write: ['portfolio.manage'], defaultSort: 'sortOrder',
    description: 'Only genuine testimonials with recorded client consent can be published.',
    columns: [{ key: 'authorName', header: 'Author', render: (r) => <span className="font-medium">{String(r.authorName)}</span> }, { key: 'company', header: 'Company', hideOnMobile: true }, { key: 'isVerified', header: 'Verified', render: yes('isVerified') }, { key: 'status', header: 'Status', render: st }],
    filters: [statusFilter],
    fields: [
      { name: 'authorName', label: 'Author name', type: 'text', required: true }, { name: 'authorTitle', label: 'Author title', type: 'text' }, { name: 'company', label: 'Company', type: 'text' }, statusField,
      { name: 'content', label: 'Testimonial', type: 'textarea', required: true, full: true }, { name: 'rating', label: 'Rating (1–5)', type: 'number' }, { name: 'avatarUrl', label: 'Avatar URL', type: 'url' },
      { name: 'isVerified', label: 'Verified genuine', type: 'boolean' }, { name: 'consentObtainedAt', label: 'Consent obtained on', type: 'date' }, { name: 'isPlaceholder', label: 'Placeholder', type: 'boolean' }, { name: 'sortOrder', label: 'Sort order', type: 'number' },
    ],
    defaults: { status: 'DRAFT', isVerified: false, isPlaceholder: false },
  },
  faqs: {
    title: 'FAQs', singular: 'FAQ', endpoint: '/admin/faqs', read: ['cms.read'], write: ['cms.manage'], defaultSort: 'sortOrder',
    description: 'Category "home" appears on the homepage; "pricing" on the pricing page.',
    columns: [{ key: 'question', header: 'Question', render: (r) => <span className="font-medium">{String(r.question)}</span> }, { key: 'category', header: 'Category' }, { key: 'isPublished', header: 'Published', render: yes('isPublished') }],
    filters: [{ key: 'category', label: 'Category', options: ['home', 'pricing', 'general'].map((v) => ({ value: v, label: v })) }],
    fields: [{ name: 'question', label: 'Question', type: 'text', required: true, full: true }, { name: 'answer', label: 'Answer', type: 'textarea', required: true, full: true }, { name: 'category', label: 'Category', type: 'text' }, { name: 'sortOrder', label: 'Sort order', type: 'number' }, { name: 'isPublished', label: 'Published', type: 'boolean' }],
    defaults: { category: 'home', isPublished: true },
  },
  industries: { title: 'Industries', singular: 'industry', endpoint: '/admin/industries', read: ['cms.read'], write: ['cms.manage'], defaultSort: 'sortOrder', columns: [{ key: 'name', header: 'Name' }, { key: 'icon', header: 'Icon' }, { key: 'isPublished', header: 'Published', render: yes('isPublished') }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }, { name: 'icon', label: 'Icon', type: 'text' }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'sortOrder', label: 'Sort order', type: 'number' }, { name: 'isPublished', label: 'Published', type: 'boolean' }], defaults: { isPublished: true } },
  redirects: {
    title: 'URL redirects', singular: 'redirect', endpoint: '/admin/redirects', read: ['seo.manage'], write: ['seo.manage'], defaultSort: 'createdAt',
    description: 'Redirects apply site-wide within ~2 minutes. Use 301 for permanent moves and 410 for removed pages.',
    columns: [{ key: 'sourcePath', header: 'From' }, { key: 'targetUrl', header: 'To' }, { key: 'statusCode', header: 'Code' }, { key: 'hitCount', header: 'Hits', sortable: true }, { key: 'isActive', header: 'Active', render: yes('isActive') }],
    fields: [{ name: 'sourcePath', label: 'Source path', type: 'text', required: true, hint: 'e.g. /old-page' }, { name: 'targetUrl', label: 'Target', type: 'text', required: true, hint: 'Path or absolute URL' }, { name: 'statusCode', label: 'Status code', type: 'select', options: ['301', '302', '307', '308', '410'] }, { name: 'isActive', label: 'Active', type: 'boolean' }, { name: 'note', label: 'Note', type: 'text' }],
    defaults: { statusCode: '301', isActive: true },
  },
  'lead-sources': { title: 'Lead sources', singular: 'source', endpoint: '/admin/lead-sources', read: ['lead.read'], write: ['lead.manage'], columns: [{ key: 'name', header: 'Name' }, { key: 'key', header: 'Key' }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'key', label: 'Key', type: 'slug', from: 'name', required: true }] },
  'job-categories': { title: 'Job categories', singular: 'category', endpoint: '/admin/job-categories', read: ['job.read'], write: ['job.manage'], defaultSort: 'sortOrder', columns: [{ key: 'name', header: 'Name' }, { key: 'isActive', header: 'Active', render: yes('isActive') }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'sortOrder', label: 'Sort order', type: 'number' }, { name: 'isActive', label: 'Active', type: 'boolean' }], defaults: { isActive: true } },
  skills: { title: 'Skills', singular: 'skill', endpoint: '/admin/skills', read: ['job.read'], write: ['job.manage'], defaultSort: 'name', columns: [{ key: 'name', header: 'Name' }, { key: 'slug', header: 'Slug' }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }] },
  'tax-rates': { title: 'Tax rates', singular: 'tax rate', endpoint: '/admin/tax-rates', read: ['invoice.read'], write: ['settings.manage'], description: 'GST type is shown on invoices as CGST + SGST halves; IGST is shown as a single line.', columns: [{ key: 'name', header: 'Name' }, { key: 'code', header: 'Code' }, { key: 'rate', header: 'Rate', render: (r) => `${Number(r.rate)}%` }, { key: 'type', header: 'Type' }, { key: 'isActive', header: 'Active', render: yes('isActive') }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'code', label: 'Code', type: 'text', required: true }, { name: 'rate', label: 'Rate (%)', type: 'number', step: '0.01', required: true }, { name: 'type', label: 'Type', type: 'select', options: ['GST', 'IGST', 'VAT', 'OTHER'], required: true }, { name: 'isActive', label: 'Active', type: 'boolean' }], defaults: { type: 'GST', isActive: true } },
  countries: { title: 'Countries', singular: 'country', endpoint: '/admin/countries', read: ['location.read'], write: ['location.write'], defaultSort: 'name', columns: [{ key: 'name', header: 'Name' }, { key: 'code', header: 'Code' }, { key: 'currencyCode', header: 'Currency' }], fields: [{ name: 'name', label: 'Name', type: 'text', required: true }, { name: 'code', label: 'ISO code (2 letters)', type: 'text', required: true }, { name: 'currencyCode', label: 'Currency', type: 'text' }] },
  states: { title: 'States / regions', singular: 'state', endpoint: '/admin/states', read: ['location.read'], write: ['location.write'], defaultSort: 'name', columns: [{ key: 'name', header: 'Name' }, { key: 'country', header: 'Country', render: (r) => (r.country as { name: string })?.name }], fields: [{ name: 'countryId', label: 'Country', type: 'relation', endpoint: '/admin/countries', labelKey: 'name', required: true }, { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'code', label: 'Code', type: 'text', hint: 'GST state code for India' }] },
  cities: { title: 'Cities', singular: 'city', endpoint: '/admin/cities', read: ['location.read'], write: ['location.write'], defaultSort: 'name', description: 'Also manage countries and states from the links above the table.', columns: [{ key: 'name', header: 'City' }, { key: 'state', header: 'State', render: (r) => (r.state as { name: string } | null)?.name ?? '—' }, { key: 'country', header: 'Country', render: (r) => (r.country as { name: string })?.name }], fields: [{ name: 'countryId', label: 'Country', type: 'relation', endpoint: '/admin/countries', labelKey: 'name', required: true }, { name: 'stateId', label: 'State', type: 'relation', endpoint: '/admin/states', labelKey: 'name' }, { name: 'name', label: 'Name', type: 'text', required: true }, { name: 'slug', label: 'Slug', type: 'slug', from: 'name', required: true }] },
};
