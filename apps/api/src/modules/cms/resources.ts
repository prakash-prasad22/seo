import { BILLING_PERIODS, CONTENT_STATUSES, SUPPORTED_CURRENCIES } from '@tsr/shared';
import { z } from 'zod';
import { BadRequest, Unprocessable } from '../../common/errors';
import type { ResourceDef } from './crud.factory';

// ---- field helpers --------------------------------------------------------
const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const req = (max: number, min = 1) => z.string().trim().min(min).max(max);
const slug = z.string().trim().toLowerCase().min(2).max(191).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens');
const url = z.string().trim().max(500).refine((v) => v === '' || /^https?:\/\//.test(v) || v.startsWith('/'), 'Must be an absolute URL or a path').nullable().optional();
const status = z.enum(CONTENT_STATUSES).optional();
const money = z.coerce.number().min(0).max(1e12);
const sortOrder = z.coerce.number().int().min(0).max(100000).optional();
const fk = z.coerce.number().int().positive().nullable().optional();
const seo = {
  seoTitle: opt(70),
  metaDescription: opt(170),
  canonicalUrl: url,
  robotsIndex: z.boolean().optional(),
};
const mdContent = z.string().max(500_000).nullable().optional();

/** Replace a child collection on update (deleteMany + create). */
const replaceChildren = <T>(items: T[] | undefined, mode: 'create' | 'update') =>
  items === undefined ? undefined : mode === 'create' ? { create: items } : { deleteMany: {}, create: items };

const connectFk = (field: string, id: unknown, mode: 'create' | 'update') => {
  if (id === undefined) return {};
  if (id === null) return mode === 'update' ? { [field]: { disconnect: true } } : {};
  return { [field]: { connect: { id } } };
};

// ---- definitions ------------------------------------------------------------

const pages: ResourceDef = {
  path: 'pages', model: 'page', tag: 'Pages', read: ['cms.read'], write: ['cms.manage'],
  schema: z.object({
    slug, title: req(200), pageType: z.enum(['HOME', 'STANDARD', 'LEGAL', 'LANDING']).optional(), status,
    excerpt: opt(500), content: mdContent, ogImageUrl: url, robotsFollow: z.boolean().optional(), isPlaceholder: z.boolean().optional(), ...seo,
  }),
  filters: { status: status, pageType: z.string().max(30).optional() },
  searchFields: ['title', 'slug'], sortFields: ['title', 'updatedAt', 'createdAt'], defaultSort: 'updatedAt',
  softDelete: true, revisions: true, include: { sections: { orderBy: { sortOrder: 'asc' } } },
  toData: (d, mode, { actor }) => ({ ...d, ...(mode === 'create' ? { createdById: actor.userId } : {}), updatedById: actor.userId }),
  tags: ['pages', 'site'],
};

const pageSections: ResourceDef = {
  path: 'page-sections', model: 'pageSection', tag: 'Page sections', read: ['cms.read'], write: ['cms.manage'], orgScoped: false,
  schema: z.object({
    pageId: z.coerce.number().int().positive(), sectionKey: req(60), type: req(40), title: opt(200),
    content: z.record(z.unknown()), sortOrder, isVisible: z.boolean().optional(),
  }),
  filters: { pageId: z.coerce.number().int().positive().optional() },
  searchFields: ['sectionKey', 'title'], sortFields: ['sortOrder'], defaultSort: 'sortOrder',
  validate: async (d, { actor, prisma }) => {
    const page = await prisma.page.findFirst({ where: { id: Number(d.pageId), organizationId: actor.orgId } });
    if (!page) throw BadRequest('Unknown page');
  },
  toData: (d) => {
    const { pageId, content, ...rest } = d;
    return { ...rest, ...(content !== undefined ? { content } : {}), ...(pageId !== undefined ? { page: { connect: { id: pageId } } } : {}) };
  },
  tags: ['pages', 'site'],
};

const faqs: ResourceDef = {
  path: 'faqs', model: 'faq', tag: 'FAQs', read: ['cms.read'], write: ['cms.manage'],
  schema: z.object({ question: req(300), answer: req(5000), category: z.string().trim().max(50).optional(), sortOrder, isPublished: z.boolean().optional() }),
  filters: { category: z.string().max(50).optional() },
  searchFields: ['question'], sortFields: ['sortOrder', 'createdAt'], defaultSort: 'sortOrder', tags: ['faqs', 'site'],
};

const industries: ResourceDef = {
  path: 'industries', model: 'industry', tag: 'Industries', read: ['cms.read'], write: ['cms.manage'],
  schema: z.object({ name: req(120), slug, description: opt(5000), icon: opt(60), sortOrder, isPublished: z.boolean().optional() }),
  searchFields: ['name'], sortFields: ['sortOrder', 'name'], defaultSort: 'sortOrder', tags: ['industries', 'site'],
};

const redirects: ResourceDef = {
  path: 'redirects', model: 'urlRedirect', tag: 'Redirects', read: ['seo.manage'], write: ['seo.manage'],
  schema: z.object({
    sourcePath: z.string().trim().max(500).regex(/^\/[^\s?#]*$/, 'Must be a path starting with / (no query string)'),
    targetUrl: z.string().trim().max(500).refine((v) => v.startsWith('/') || /^https?:\/\//.test(v), 'Target must be a path or absolute URL'),
    statusCode: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308), z.literal(410)]).optional(),
    isActive: z.boolean().optional(), note: opt(255),
  }),
  filters: { isActive: z.coerce.boolean().optional() },
  searchFields: ['sourcePath', 'targetUrl'], sortFields: ['sourcePath', 'hitCount', 'createdAt'], defaultSort: 'createdAt',
  validate: (d) => {
    if (d.sourcePath === d.targetUrl) throw Unprocessable('A redirect cannot point to itself');
  },
  toData: (d, mode, { actor }) => ({ ...d, sourcePath: typeof d.sourcePath === 'string' ? d.sourcePath.replace(/\/+$/, '') || '/' : undefined, ...(mode === 'create' ? { createdById: actor.userId } : {}) }),
  tags: ['redirects'],
};

const serviceCategories: ResourceDef = {
  path: 'service-categories', model: 'serviceCategory', tag: 'Service categories', read: ['service.read'], write: ['service.manage'],
  schema: z.object({ name: req(120), slug, description: opt(5000), sortOrder }),
  searchFields: ['name'], sortFields: ['sortOrder', 'name'], defaultSort: 'sortOrder', tags: ['services', 'site'],
};

const featureSchema = z.object({ title: req(160), description: opt(2000), icon: opt(60), sortOrder });
const qaSchema = z.object({ question: req(300), answer: req(5000), sortOrder });

const services: ResourceDef = {
  path: 'services', model: 'service', tag: 'Services', read: ['service.read'], write: ['service.manage'],
  schema: z.object({
    name: req(120), slug, categoryId: fk, shortDescription: opt(500), description: mdContent, icon: opt(60), heroImageUrl: url,
    status, sortOrder, startingPrice: money.nullable().optional(), priceCurrency: z.enum(SUPPORTED_CURRENCIES).nullable().optional(), ...seo,
    features: z.array(featureSchema).max(30).optional(), faqs: z.array(qaSchema).max(30).optional(),
  }),
  filters: { status, categoryId: z.coerce.number().int().optional() },
  searchFields: ['name', 'slug'], sortFields: ['sortOrder', 'name', 'updatedAt'], defaultSort: 'sortOrder', softDelete: true, revisions: true,
  include: { features: { orderBy: { sortOrder: 'asc' } }, faqs: { orderBy: { sortOrder: 'asc' } }, category: true },
  listInclude: { category: { select: { name: true } } },
  toData: (d, mode) => {
    const { features, faqs, categoryId, ...rest } = d as Record<string, never>;
    return { ...rest, ...connectFk('category', categoryId, mode), features: replaceChildren(features, mode), faqs: replaceChildren(faqs, mode) };
  },
  tags: ['services', 'site'],
};

const pricingPlans: ResourceDef = {
  path: 'pricing-plans', model: 'pricingPlan', tag: 'Pricing plans', read: ['service.read'], write: ['service.manage'],
  schema: z.object({
    name: req(120), slug, serviceId: fk, description: opt(5000), price: money, currencyCode: z.enum(SUPPORTED_CURRENCIES),
    billingPeriod: z.enum(BILLING_PERIODS).optional(), isFeatured: z.boolean().optional(), isPublished: z.boolean().optional(), sortOrder,
    features: z.array(z.object({ label: req(200), isIncluded: z.boolean().optional(), sortOrder })).max(40).optional(),
  }),
  searchFields: ['name'], sortFields: ['sortOrder', 'price'], defaultSort: 'sortOrder',
  include: { features: { orderBy: { sortOrder: 'asc' } }, service: { select: { name: true } } },
  toData: (d, mode) => {
    const { features, serviceId, currencyCode, ...rest } = d as Record<string, never>;
    return {
      ...rest,
      ...connectFk('service', serviceId, mode),
      ...(currencyCode ? { currency: { connect: { code: currencyCode } } } : {}),
      features: replaceChildren(features, mode),
    };
  },
  tags: ['pricing', 'site'],
};

const blogCategories: ResourceDef = {
  path: 'blog-categories', model: 'blogCategory', tag: 'Blog categories', read: ['blog.read'], write: ['blog.write'],
  schema: z.object({ name: req(120), slug, description: opt(2000) }),
  searchFields: ['name'], sortFields: ['name'], defaultSort: 'name', tags: ['blog'],
};

const blogTags: ResourceDef = {
  path: 'blog-tags', model: 'blogTag', tag: 'Blog tags', read: ['blog.read'], write: ['blog.write'],
  schema: z.object({ name: req(80), slug }),
  searchFields: ['name'], sortFields: ['name'], defaultSort: 'name', tags: ['blog'],
};

const blogPosts: ResourceDef = {
  path: 'blog-posts', model: 'blogPost', tag: 'Blog posts', read: ['blog.read'], write: ['blog.write'], publish: ['blog.publish'],
  schema: z.object({
    title: req(200), slug, categoryId: fk, excerpt: opt(500), content: z.string().min(1).max(500_000), coverImageUrl: url, status,
    readingMinutes: z.coerce.number().int().min(1).max(240).nullable().optional(), publishedAt: z.coerce.date().nullable().optional(),
    tagIds: z.array(z.coerce.number().int().positive()).max(30).optional(), ...seo,
  }),
  filters: { status, categoryId: z.coerce.number().int().optional() },
  searchFields: ['title', 'slug'], sortFields: ['publishedAt', 'updatedAt', 'title'], defaultSort: 'updatedAt', softDelete: true, revisions: true,
  include: { tags: { include: { tag: true } }, category: true, author: { select: { fullName: true } } },
  listInclude: { category: { select: { name: true } }, author: { select: { fullName: true } } },
  toData: (d, mode, { actor }) => {
    const { tagIds, categoryId, ...rest } = d as Record<string, never>;
    const words = typeof rest['content'] === 'string' ? (rest['content'] as string).split(/\s+/).length : 0;
    return {
      ...rest,
      ...(words && !rest['readingMinutes'] ? { readingMinutes: Math.max(1, Math.round(words / 220)) } : {}),
      ...connectFk('category', categoryId, mode),
      ...(mode === 'create' ? { author: { connect: { id: actor.userId } } } : {}),
      ...(tagIds !== undefined ? { tags: replaceChildren((tagIds as number[]).map((tagId) => ({ tagId })), mode) } : {}),
    };
  },
  tags: ['blog', 'site'],
};

const portfolio: ResourceDef = {
  path: 'portfolio', model: 'portfolioItem', tag: 'Portfolio', read: ['portfolio.manage'], write: ['portfolio.manage'],
  schema: z.object({
    title: req(200), slug, clientName: opt(160), industryId: fk, serviceId: fk, summary: opt(500), description: mdContent,
    coverImageUrl: url, gallery: z.array(z.string().max(500)).max(30).optional(), projectUrl: url, isPlaceholder: z.boolean().optional(), status, sortOrder,
  }),
  filters: { status },
  searchFields: ['title', 'clientName'], sortFields: ['sortOrder', 'updatedAt'], defaultSort: 'sortOrder', softDelete: true,
  listInclude: { industry: { select: { name: true } }, service: { select: { name: true } } },
  validate: (d) => {
    if (d.status === 'PUBLISHED' && d.isPlaceholder) throw Unprocessable('Placeholder content cannot be published. Replace it with a real project first.');
  },
  toData: (d, mode) => {
    const { industryId, serviceId, ...rest } = d;
    return { ...rest, ...connectFk('industry', industryId, mode), ...connectFk('service', serviceId, mode) };
  },
  tags: ['portfolio', 'site'],
};

const caseStudies: ResourceDef = {
  path: 'case-studies', model: 'caseStudy', tag: 'Case studies', read: ['portfolio.manage'], write: ['portfolio.manage'],
  schema: z.object({
    title: req(200), slug, clientName: opt(160), industryId: fk, serviceId: fk, summary: opt(500), challenge: mdContent, solution: mdContent,
    results: mdContent, metrics: z.array(z.object({ label: req(80), value: req(40) })).max(12).optional(), coverImageUrl: url,
    seoTitle: opt(70), metaDescription: opt(170), isPlaceholder: z.boolean().optional(), isVerified: z.boolean().optional(), status,
  }),
  filters: { status },
  searchFields: ['title', 'clientName'], sortFields: ['publishedAt', 'updatedAt'], defaultSort: 'updatedAt', softDelete: true, revisions: true,
  listInclude: { industry: { select: { name: true } }, service: { select: { name: true } } },
  validate: (d) => {
    if (d.status === 'PUBLISHED' && (d.isPlaceholder || !d.isVerified)) {
      throw Unprocessable('Only verified, non-placeholder case studies can be published. Confirm the results are accurate and mark it verified.');
    }
  },
  toData: (d, mode) => {
    const { industryId, serviceId, ...rest } = d;
    return { ...rest, ...connectFk('industry', industryId, mode), ...connectFk('service', serviceId, mode) };
  },
  tags: ['case-studies', 'site'],
};

const testimonials: ResourceDef = {
  path: 'testimonials', model: 'testimonial', tag: 'Testimonials', read: ['portfolio.manage'], write: ['portfolio.manage'],
  hasPublishedAt: false,
  schema: z.object({
    authorName: req(160), authorTitle: opt(160), company: opt(160), content: req(3000), rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
    avatarUrl: url, isVerified: z.boolean().optional(), consentObtainedAt: z.coerce.date().nullable().optional(), isPlaceholder: z.boolean().optional(),
    status, sortOrder,
  }),
  filters: { status },
  searchFields: ['authorName', 'company'], sortFields: ['sortOrder', 'createdAt'], defaultSort: 'sortOrder',
  validate: (d) => {
    if (d.status === 'PUBLISHED' && (d.isPlaceholder || !d.isVerified || !d.consentObtainedAt)) {
      throw Unprocessable('Testimonials can only be published when they are genuine (not placeholder), verified, and the client consent date is recorded.');
    }
  },
  tags: ['testimonials', 'site'],
};

const leadSources: ResourceDef = {
  path: 'lead-sources', model: 'leadSource', tag: 'Lead sources', read: ['lead.read'], write: ['lead.manage'],
  schema: z.object({ key: slug, name: req(100) }), searchFields: ['name'], sortFields: ['name'], defaultSort: 'name',
};

const jobCategories: ResourceDef = {
  path: 'job-categories', model: 'jobCategory', tag: 'Job categories', read: ['job.read'], write: ['job.manage'],
  schema: z.object({ name: req(120), slug, description: opt(2000), sortOrder, isActive: z.boolean().optional() }),
  searchFields: ['name'], sortFields: ['sortOrder', 'name'], defaultSort: 'sortOrder', tags: ['careers'],
};

const skills: ResourceDef = {
  path: 'skills', model: 'skill', tag: 'Skills', read: ['job.read', 'freelancer.read'], write: ['job.manage'], orgScoped: false,
  schema: z.object({ name: req(100), slug }), searchFields: ['name'], sortFields: ['name'], defaultSort: 'name',
};

const taxRates: ResourceDef = {
  path: 'tax-rates', model: 'taxRate', tag: 'Tax rates', read: ['invoice.read'], write: ['settings.manage'],
  schema: z.object({ name: req(80), code: req(30), rate: z.coerce.number().min(0).max(100), type: z.enum(['GST', 'IGST', 'VAT', 'OTHER']), isActive: z.boolean().optional() }),
  searchFields: ['name', 'code'], sortFields: ['name'], defaultSort: 'name',
};

const countries: ResourceDef = {
  path: 'countries', model: 'country', tag: 'Countries', read: ['location.read'], write: ['location.write'], orgScoped: false,
  schema: z.object({ code: z.string().trim().toUpperCase().length(2), name: req(100), currencyCode: z.string().length(3).nullable().optional() }),
  searchFields: ['name', 'code'], sortFields: ['name'], defaultSort: 'name',
};

const states: ResourceDef = {
  path: 'states', model: 'state', tag: 'States', read: ['location.read'], write: ['location.write'], orgScoped: false,
  schema: z.object({ countryId: z.coerce.number().int().positive(), name: req(100), code: opt(10) }),
  filters: { countryId: z.coerce.number().int().optional() },
  searchFields: ['name'], sortFields: ['name'], defaultSort: 'name', listInclude: { country: { select: { name: true } } },
  toData: (d) => {
    const { countryId, ...rest } = d;
    return { ...rest, ...(countryId ? { country: { connect: { id: countryId } } } : {}) };
  },
};

const cities: ResourceDef = {
  path: 'cities', model: 'city', tag: 'Cities', read: ['location.read'], write: ['location.write'], orgScoped: false,
  schema: z.object({ countryId: z.coerce.number().int().positive(), stateId: fk, name: req(100), slug }),
  filters: { countryId: z.coerce.number().int().optional(), stateId: z.coerce.number().int().optional() },
  searchFields: ['name'], sortFields: ['name'], defaultSort: 'name',
  listInclude: { country: { select: { name: true } }, state: { select: { name: true } } },
  toData: (d, mode) => {
    const { countryId, stateId, ...rest } = d;
    return { ...rest, ...(countryId ? { country: { connect: { id: countryId } } } : {}), ...connectFk('state', stateId, mode) };
  },
};

export const RESOURCES: ResourceDef[] = [
  pages, pageSections, faqs, industries, redirects, serviceCategories, services, pricingPlans, blogCategories, blogTags, blogPosts,
  portfolio, caseStudies, testimonials, leadSources, jobCategories, skills, taxRates, countries, states, cities,
];
