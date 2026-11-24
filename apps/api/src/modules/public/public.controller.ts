import { Controller, Get, HttpCode, Module, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public, SkipCsrf } from '../../common/auth/actor';
import { ZBody, ZQuery, z } from '../../common/zod';
import { PublicService } from './public.service';

const slugParam = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,191}$/);
const blogQuery = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(30).default(9),
  category: z.string().max(140).optional(),
  tag: z.string().max(100).optional(),
});

/** Public, unauthenticated, cacheable website content. */
@ApiTags('Public website')
@Public()
@Controller({ path: 'public', version: '1' })
export class PublicController {
  constructor(private readonly svc: PublicService) {}

  private slug(v: string) {
    const r = slugParam.safeParse(v);
    return r.success ? r.data : '__invalid__';
  }

  @Get('site') site() { return this.svc.site(); }
  @Get('home') home() { return this.svc.home(); }
  @Get('pages/:slug') page(@Param('slug') slug: string) { return this.svc.page(this.slug(slug)); }
  @Get('services') services() { return this.svc.services(); }
  @Get('services/:slug') service(@Param('slug') slug: string) { return this.svc.service(this.slug(slug)); }
  @Get('pricing') pricing() { return this.svc.pricing(); }
  @Get('blog') blog(@ZQuery(blogQuery) q: z.infer<typeof blogQuery>) { return this.svc.blog(q.page, q.pageSize, q.category, q.tag); }
  @Get('blog-categories') blogCategories() { return this.svc.blogCategories(); }
  @Get('blog/:slug') post(@Param('slug') slug: string) { return this.svc.blogPost(this.slug(slug)); }
  @Get('portfolio') portfolio() { return this.svc.portfolio(); }
  @Get('portfolio/:slug') portfolioItem(@Param('slug') slug: string) { return this.svc.portfolioItem(this.slug(slug)); }
  @Get('case-studies') caseStudies() { return this.svc.caseStudies(); }
  @Get('case-studies/:slug') caseStudy(@Param('slug') slug: string) { return this.svc.caseStudy(this.slug(slug)); }
  @Get('faqs/:category') faqs(@Param('category') c: string) { return this.svc.faqs(this.slug(c)); }
  @Get('locations') locations() { return this.svc.locations(); }
  @Get('locations/:slug') location(@Param('slug') slug: string) { return this.svc.location(this.slug(slug)); }
  @Get('jobs') jobs() { return this.svc.jobs(); }
  @Get('jobs/:slug') job(@Param('slug') slug: string) { return this.svc.job(this.slug(slug)); }
  @Get('reference') reference() { return this.svc.reference(); }
  @Get('sitemap') sitemap() { return this.svc.sitemap(); }
  @Get('redirects') redirects() { return this.svc.redirects(); }

  @Post('redirects/hit')
  @SkipCsrf()
  @HttpCode(204)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async hit(@ZBody(z.object({ path: z.string().max(500) })) body: { path: string }) {
    await this.svc.recordRedirectHit(body.path);
  }
}

@Module({ controllers: [PublicController], providers: [PublicService], exports: [PublicService] })
export class PublicModule {}
