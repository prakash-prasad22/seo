import { Injectable } from '@nestjs/common';
import { NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { CacheService } from '../../common/redis.service';

const TTL = 300;
const LIVE = 'PUBLISHED' as const;

/**
 * Read-only, cache-friendly data for the public website. Only published,
 * non-placeholder social proof is ever returned. Cached under `public:*` and
 * invalidated by any CMS write.
 */
@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  private async orgId() {
    return this.cache.wrap('public:org-id', 3600, async () => (await this.prisma.organization.findFirstOrThrow({ orderBy: { id: 'asc' } })).id);
  }

  private async setting<T>(key: string, fallback: T): Promise<T> {
    const s = await this.prisma.systemSetting.findUnique({ where: { key } });
    return (s?.value as T) ?? fallback;
  }

  site() {
    return this.cache.wrap('public:site', TTL, async () => {
      const orgId = await this.orgId();
      const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
      const [categories, contact, social, locations] = await Promise.all([
        this.prisma.serviceCategory.findMany({
          where: { organizationId: orgId },
          orderBy: { sortOrder: 'asc' },
          select: {
            name: true,
            slug: true,
            services: { where: { status: LIVE, deletedAt: null }, orderBy: { sortOrder: 'asc' }, select: { name: true, slug: true, icon: true, shortDescription: true } },
          },
        }),
        this.setting('site.contact', {} as Record<string, string>),
        this.setting('site.social', {} as Record<string, string>),
        this.prisma.locationPage.findMany({
          where: { organizationId: orgId, status: LIVE, deletedAt: null },
          orderBy: { h1: 'asc' },
          take: 24,
          select: { slug: true, h1: true, city: { select: { name: true } }, country: { select: { name: true } } },
        }),
      ]);
      return {
        organization: { name: org.name, legalName: org.legalName, email: org.email, phone: org.phone, website: org.website, logoUrl: org.logoUrl, countryCode: org.countryCode },
        contact,
        social,
        serviceCategories: categories.filter((c) => c.services.length),
        locations,
      };
    });
  }

  home() {
    return this.cache.wrap('public:home', TTL, async () => {
      const orgId = await this.orgId();
      const page = await this.prisma.page.findFirst({
        where: { organizationId: orgId, slug: 'home', status: LIVE, deletedAt: null },
        include: { sections: { where: { isVisible: true }, orderBy: { sortOrder: 'asc' } } },
      });
      const [services, industries, portfolio, caseStudies, testimonials, posts, faqs, locations] = await Promise.all([
        this.prisma.service.findMany({ where: { organizationId: orgId, status: LIVE, deletedAt: null }, orderBy: { sortOrder: 'asc' }, select: { name: true, slug: true, icon: true, shortDescription: true } }),
        this.prisma.industry.findMany({ where: { organizationId: orgId, isPublished: true }, orderBy: { sortOrder: 'asc' }, select: { name: true, slug: true, icon: true } }),
        this.prisma.portfolioItem.findMany({ where: { organizationId: orgId, status: LIVE, isPlaceholder: false, deletedAt: null }, orderBy: { sortOrder: 'asc' }, take: 6, select: { title: true, slug: true, summary: true, coverImageUrl: true, clientName: true, service: { select: { name: true } } } }),
        this.prisma.caseStudy.findMany({ where: { organizationId: orgId, status: LIVE, isPlaceholder: false, isVerified: true, deletedAt: null }, orderBy: { publishedAt: 'desc' }, take: 3, select: { title: true, slug: true, summary: true, coverImageUrl: true, metrics: true, clientName: true } }),
        this.prisma.testimonial.findMany({ where: { organizationId: orgId, status: LIVE, isPlaceholder: false, isVerified: true, consentObtainedAt: { not: null } }, orderBy: { sortOrder: 'asc' }, take: 6, select: { authorName: true, authorTitle: true, company: true, content: true, rating: true, avatarUrl: true } }),
        this.prisma.blogPost.findMany({ where: { organizationId: orgId, status: LIVE, deletedAt: null, publishedAt: { lte: new Date() } }, orderBy: { publishedAt: 'desc' }, take: 3, select: { title: true, slug: true, excerpt: true, coverImageUrl: true, publishedAt: true, readingMinutes: true, category: { select: { name: true } } } }),
        this.prisma.faq.findMany({ where: { organizationId: orgId, isPublished: true, category: 'home' }, orderBy: { sortOrder: 'asc' }, select: { question: true, answer: true } }),
        this.prisma.locationPage.findMany({ where: { organizationId: orgId, status: LIVE, deletedAt: null }, orderBy: { h1: 'asc' }, take: 12, select: { slug: true, h1: true, city: { select: { name: true } }, country: { select: { name: true } } } }),
      ]);
      return {
        seo: page ? { title: page.seoTitle ?? page.title, description: page.metaDescription, canonicalUrl: page.canonicalUrl, ogImageUrl: page.ogImageUrl } : null,
        sections: Object.fromEntries((page?.sections ?? []).map((s) => [s.sectionKey, { type: s.type, title: s.title, content: s.content }])),
        services, industries, portfolio, caseStudies, testimonials, posts, faqs, locations,
      };
    });
  }

  page(slug: string) {
    return this.cache.wrap(`public:page:${slug}`, TTL, async () => {
      const page = await this.prisma.page.findFirst({
        where: { organizationId: await this.orgId(), slug, status: LIVE, deletedAt: null },
        select: { slug: true, title: true, excerpt: true, content: true, seoTitle: true, metaDescription: true, canonicalUrl: true, robotsIndex: true, robotsFollow: true, ogImageUrl: true, isPlaceholder: true, updatedAt: true, pageType: true },
      });
      if (!page) throw NotFound('Page');
      return page;
    });
  }

  services() {
    return this.cache.wrap('public:services', TTL, async () =>
      this.prisma.serviceCategory.findMany({
        where: { organizationId: await this.orgId() },
        orderBy: { sortOrder: 'asc' },
        select: {
          name: true, slug: true, description: true,
          services: { where: { status: LIVE, deletedAt: null }, orderBy: { sortOrder: 'asc' }, select: { name: true, slug: true, icon: true, shortDescription: true, startingPrice: true, priceCurrency: true } },
        },
      }),
    );
  }

  service(slug: string) {
    return this.cache.wrap(`public:service:${slug}`, TTL, async () => {
      const orgId = await this.orgId();
      const s = await this.prisma.service.findFirst({
        where: { organizationId: orgId, slug, status: LIVE, deletedAt: null },
        include: {
          category: { select: { name: true, slug: true } },
          features: { orderBy: { sortOrder: 'asc' } },
          faqs: { orderBy: { sortOrder: 'asc' } },
          pricingPlans: { where: { isPublished: true }, orderBy: { sortOrder: 'asc' }, include: { features: { orderBy: { sortOrder: 'asc' } } } },
          caseStudies: { where: { status: LIVE, isVerified: true, isPlaceholder: false, deletedAt: null }, take: 3, select: { title: true, slug: true, summary: true, coverImageUrl: true } },
        },
      });
      if (!s) throw NotFound('Service');
      const related = await this.prisma.service.findMany({
        where: { organizationId: orgId, status: LIVE, deletedAt: null, categoryId: s.categoryId, id: { not: s.id } },
        take: 4, orderBy: { sortOrder: 'asc' }, select: { name: true, slug: true, icon: true, shortDescription: true },
      });
      return { ...s, related };
    });
  }

  pricing() {
    return this.cache.wrap('public:pricing', TTL, async () =>
      this.prisma.pricingPlan.findMany({
        where: { organizationId: await this.orgId(), isPublished: true },
        orderBy: { sortOrder: 'asc' },
        include: { features: { orderBy: { sortOrder: 'asc' } }, service: { select: { name: true, slug: true } } },
      }),
    );
  }

  async blog(page: number, pageSize: number, category?: string, tag?: string) {
    const key = `public:blog:${page}:${pageSize}:${category ?? ''}:${tag ?? ''}`;
    return this.cache.wrap(key, TTL, async () => {
      const where = {
        organizationId: await this.orgId(), status: LIVE, deletedAt: null, publishedAt: { lte: new Date() },
        ...(category ? { category: { slug: category } } : {}),
        ...(tag ? { tags: { some: { tag: { slug: tag } } } } : {}),
      };
      const [data, total] = await Promise.all([
        this.prisma.blogPost.findMany({
          where, orderBy: { publishedAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize,
          select: { title: true, slug: true, excerpt: true, coverImageUrl: true, publishedAt: true, readingMinutes: true, category: { select: { name: true, slug: true } }, author: { select: { fullName: true } } },
        }),
        this.prisma.blogPost.count({ where }),
      ]);
      return { data, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
    });
  }

  blogCategories() {
    return this.cache.wrap('public:blog-categories', TTL, async () =>
      this.prisma.blogCategory.findMany({ where: { organizationId: await this.orgId(), posts: { some: { status: LIVE, deletedAt: null } } }, orderBy: { name: 'asc' }, select: { name: true, slug: true } }),
    );
  }

  blogPost(slug: string) {
    return this.cache.wrap(`public:post:${slug}`, TTL, async () => {
      const orgId = await this.orgId();
      const post = await this.prisma.blogPost.findFirst({
        where: { organizationId: orgId, slug, status: LIVE, deletedAt: null, publishedAt: { lte: new Date() } },
        include: { category: { select: { name: true, slug: true } }, author: { select: { fullName: true } }, tags: { include: { tag: { select: { name: true, slug: true } } } } },
      });
      if (!post) throw NotFound('Post');
      const related = await this.prisma.blogPost.findMany({
        where: { organizationId: orgId, status: LIVE, deletedAt: null, id: { not: post.id }, categoryId: post.categoryId },
        orderBy: { publishedAt: 'desc' }, take: 3, select: { title: true, slug: true, excerpt: true, publishedAt: true, coverImageUrl: true },
      });
      const { id: _id, organizationId: _o, authorId: _a, ...rest } = post;
      return { ...rest, tags: post.tags.map((t) => t.tag), related };
    });
  }

  portfolio() {
    return this.cache.wrap('public:portfolio', TTL, async () =>
      this.prisma.portfolioItem.findMany({
        where: { organizationId: await this.orgId(), status: LIVE, isPlaceholder: false, deletedAt: null },
        orderBy: { sortOrder: 'asc' },
        select: { title: true, slug: true, summary: true, coverImageUrl: true, clientName: true, projectUrl: true, industry: { select: { name: true } }, service: { select: { name: true, slug: true } } },
      }),
    );
  }

  portfolioItem(slug: string) {
    return this.cache.wrap(`public:portfolio:${slug}`, TTL, async () => {
      const p = await this.prisma.portfolioItem.findFirst({
        where: { organizationId: await this.orgId(), slug, status: LIVE, isPlaceholder: false, deletedAt: null },
        include: { industry: { select: { name: true } }, service: { select: { name: true, slug: true } } },
      });
      if (!p) throw NotFound('Portfolio item');
      return p;
    });
  }

  caseStudies() {
    return this.cache.wrap('public:case-studies', TTL, async () =>
      this.prisma.caseStudy.findMany({
        where: { organizationId: await this.orgId(), status: LIVE, isPlaceholder: false, isVerified: true, deletedAt: null },
        orderBy: { publishedAt: 'desc' },
        select: { title: true, slug: true, summary: true, coverImageUrl: true, clientName: true, metrics: true, industry: { select: { name: true } }, service: { select: { name: true, slug: true } } },
      }),
    );
  }

  caseStudy(slug: string) {
    return this.cache.wrap(`public:case-study:${slug}`, TTL, async () => {
      const c = await this.prisma.caseStudy.findFirst({
        where: { organizationId: await this.orgId(), slug, status: LIVE, isPlaceholder: false, isVerified: true, deletedAt: null },
        include: { industry: { select: { name: true } }, service: { select: { name: true, slug: true } } },
      });
      if (!c) throw NotFound('Case study');
      return c;
    });
  }

  faqs(category: string) {
    return this.cache.wrap(`public:faqs:${category}`, TTL, async () =>
      this.prisma.faq.findMany({ where: { organizationId: await this.orgId(), category, isPublished: true }, orderBy: { sortOrder: 'asc' }, select: { question: true, answer: true } }),
    );
  }

  locations() {
    return this.cache.wrap('public:locations', TTL, async () =>
      this.prisma.locationPage.findMany({
        where: { organizationId: await this.orgId(), status: LIVE, deletedAt: null },
        orderBy: [{ country: { name: 'asc' } }, { h1: 'asc' }],
        select: { slug: true, h1: true, heroDescription: true, city: { select: { name: true } }, state: { select: { name: true } }, country: { select: { name: true, code: true } } },
      }),
    );
  }

  location(slug: string) {
    return this.cache.wrap(`public:location:${slug}`, TTL, async () => {
      const loc = await this.prisma.locationPage.findFirst({
        where: { organizationId: await this.orgId(), slug, status: LIVE, deletedAt: null },
        include: LOCATION_INCLUDE,
      });
      if (!loc) throw NotFound('Location');
      return presentLocation(loc);
    });
  }

  jobs() {
    return this.cache.wrap('public:jobs', 120, async () =>
      this.prisma.job.findMany({
        where: { organizationId: await this.orgId(), status: 'OPEN', deletedAt: null, OR: [{ applicationDeadline: null }, { applicationDeadline: { gt: new Date() } }] },
        orderBy: { publishedAt: 'desc' },
        select: {
          publicId: true, title: true, slug: true, budgetType: true, budgetMin: true, budgetMax: true, currencyCode: true, experienceLevel: true,
          locationType: true, applicationDeadline: true, publishedAt: true, category: { select: { name: true, slug: true } }, skills: { select: { skill: { select: { name: true } } } },
        },
      }),
    );
  }

  job(slug: string) {
    return this.cache.wrap(`public:job:${slug}`, 120, async () => {
      const job = await this.prisma.job.findFirst({
        where: { organizationId: await this.orgId(), slug, status: 'OPEN', deletedAt: null },
        select: {
          publicId: true, title: true, slug: true, description: true, requirements: true, budgetType: true, budgetMin: true, budgetMax: true, currencyCode: true,
          experienceLevel: true, locationType: true, applicationDeadline: true, publishedAt: true, category: { select: { name: true } }, skills: { select: { skill: { select: { name: true } } } },
        },
      });
      if (!job) throw NotFound('Job');
      return job;
    });
  }

  reference() {
    return this.cache.wrap('public:reference', 3600, async () => {
      const [currencies, countries, skills, jobCategories] = await Promise.all([
        this.prisma.currency.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } }),
        this.prisma.country.findMany({ orderBy: { name: 'asc' }, select: { code: true, name: true } }),
        this.prisma.skill.findMany({ orderBy: { name: 'asc' }, select: { name: true, slug: true } }),
        this.prisma.jobCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' }, select: { name: true, slug: true } }),
      ]);
      return { currencies, countries, skills, jobCategories };
    });
  }

  /** All indexable URLs for the XML sitemap. */
  sitemap() {
    return this.cache.wrap('public:sitemap', TTL, async () => {
      const orgId = await this.orgId();
      const live = { organizationId: orgId, status: LIVE, deletedAt: null };
      const [pages, services, posts, locations, portfolio, caseStudies, jobs] = await Promise.all([
        this.prisma.page.findMany({ where: { ...live, robotsIndex: true }, select: { slug: true, updatedAt: true } }),
        this.prisma.service.findMany({ where: { ...live, robotsIndex: true }, select: { slug: true, updatedAt: true } }),
        this.prisma.blogPost.findMany({ where: { ...live, robotsIndex: true, publishedAt: { lte: new Date() } }, select: { slug: true, updatedAt: true } }),
        this.prisma.locationPage.findMany({ where: { ...live, robotsIndex: true }, select: { slug: true, updatedAt: true } }),
        this.prisma.portfolioItem.findMany({ where: { ...live, isPlaceholder: false }, select: { slug: true, updatedAt: true } }),
        this.prisma.caseStudy.findMany({ where: { ...live, isPlaceholder: false, isVerified: true }, select: { slug: true, updatedAt: true } }),
        this.prisma.job.findMany({ where: { organizationId: orgId, status: 'OPEN', deletedAt: null }, select: { slug: true, updatedAt: true } }),
      ]);
      const pageUrl = (slug: string) => (slug === 'home' ? '/' : `/${slug}`);
      return [
        ...pages.map((p) => ({ path: pageUrl(p.slug), lastModified: p.updatedAt, priority: p.slug === 'home' ? 1 : 0.5 })),
        ...services.map((s) => ({ path: `/services/${s.slug}`, lastModified: s.updatedAt, priority: 0.9 })),
        ...locations.map((l) => ({ path: `/${l.slug}`, lastModified: l.updatedAt, priority: 0.8 })),
        ...posts.map((p) => ({ path: `/blog/${p.slug}`, lastModified: p.updatedAt, priority: 0.6 })),
        ...portfolio.map((p) => ({ path: `/portfolio/${p.slug}`, lastModified: p.updatedAt, priority: 0.5 })),
        ...caseStudies.map((c) => ({ path: `/case-studies/${c.slug}`, lastModified: c.updatedAt, priority: 0.6 })),
        ...jobs.map((j) => ({ path: `/careers/${j.slug}`, lastModified: j.updatedAt, priority: 0.4 })),
      ];
    });
  }

  redirects() {
    return this.cache.wrap('public:redirects', 120, async () =>
      this.prisma.urlRedirect.findMany({ where: { organizationId: await this.orgId(), isActive: true }, select: { sourcePath: true, targetUrl: true, statusCode: true } }),
    );
  }

  async recordRedirectHit(sourcePath: string) {
    await this.prisma.urlRedirect.updateMany({ where: { sourcePath, isActive: true }, data: { hitCount: { increment: 1 }, lastHitAt: new Date() } });
  }
}

export const LOCATION_INCLUDE = {
  country: { select: { name: true, code: true } },
  state: { select: { name: true } },
  city: { select: { name: true } },
  services: { orderBy: { sortOrder: 'asc' as const }, include: { service: { select: { name: true, slug: true, icon: true, shortDescription: true, status: true } } } },
  faqs: { orderBy: { sortOrder: 'asc' as const } },
  links: { orderBy: { sortOrder: 'asc' as const } },
  caseStudies: { include: { caseStudy: { select: { title: true, slug: true, summary: true, status: true, isVerified: true, isPlaceholder: true } } } },
  testimonials: { include: { testimonial: { select: { authorName: true, authorTitle: true, company: true, content: true, status: true, isVerified: true, isPlaceholder: true, consentObtainedAt: true } } } },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function presentLocation(loc: any) {
  return {
    publicId: loc.publicId,
    slug: loc.slug,
    status: loc.status,
    primaryKeyword: loc.primaryKeyword,
    seoTitle: loc.seoTitle,
    metaDescription: loc.metaDescription,
    h1: loc.h1,
    heroDescription: loc.heroDescription,
    introduction: loc.introduction,
    localChallenges: loc.localChallenges,
    industryInfo: loc.industryInfo,
    cta: { title: loc.ctaTitle, text: loc.ctaText, buttonLabel: loc.ctaButtonLabel, buttonUrl: loc.ctaButtonUrl },
    heroImageUrl: loc.heroImageUrl,
    galleryImages: loc.galleryImages ?? [],
    canonicalUrl: loc.canonicalUrl,
    robotsIndex: loc.robotsIndex,
    robotsFollow: loc.robotsFollow,
    schemaSettings: loc.schemaSettings ?? {},
    updatedAt: loc.updatedAt,
    country: loc.country,
    state: loc.state,
    city: loc.city,
    services: loc.services.filter((s: any) => s.service.status === 'PUBLISHED').map((s: any) => ({ ...s.service, customDescription: s.customDescription })),
    faqs: loc.faqs.map((f: any) => ({ question: f.question, answer: f.answer })),
    links: loc.links.map((l: any) => ({ label: l.label, url: l.url })),
    caseStudies: loc.caseStudies.map((c: any) => c.caseStudy).filter((c: any) => c.status === 'PUBLISHED' && c.isVerified && !c.isPlaceholder),
    testimonials: loc.testimonials.map((t: any) => t.testimonial).filter((t: any) => t.status === 'PUBLISHED' && t.isVerified && !t.isPlaceholder && t.consentObtainedAt),
  };
}
