# API endpoint inventory

> Generated from the running API's OpenAPI document (2026-11-24). 314 operations across 218 paths.
> Base URL: `/api/v1` (health endpoints are version-neutral under `/api/health`). Interactive docs: `/api/docs` (non-production).

**Conventions** — Authentication: HTTP-only `tsr_session` cookie. Mutating requests require the `X-CSRF-Token` header (double-submit of the `tsr_csrf` cookie) and a same-site Origin. "Required permission" lists alternatives (any one is sufficient); `.own` permissions are additionally restricted to records the caller owns. Fields marked `*` are required. Errors use `{ error: { code, message, details? }, correlationId }`.

| Tag | Operations |
|---|---|
| Admin · Audit | 1 |
| Admin · Blog categories | 6 |
| Admin · Blog posts | 6 |
| Admin · Blog tags | 6 |
| Admin · Case studies | 6 |
| Admin · Cities | 6 |
| Admin · Clients | 9 |
| Admin · Countries | 6 |
| Admin · CRM | 8 |
| Admin · Dashboard | 1 |
| Admin · FAQs | 6 |
| Admin · Freelancers | 5 |
| Admin · Industries | 6 |
| Admin · Job categories | 6 |
| Admin · Jobs | 9 |
| Admin · Lead sources | 6 |
| Admin · Location SEO | 14 |
| Admin · Page sections | 6 |
| Admin · Pages | 6 |
| Admin · Portfolio | 6 |
| Admin · Pricing plans | 6 |
| Admin · Redirects | 6 |
| Admin · Service categories | 6 |
| Admin · Services | 6 |
| Admin · Settings | 6 |
| Admin · Skills | 6 |
| Admin · States | 6 |
| Admin · Tax rates | 6 |
| Admin · Testimonials | 6 |
| Admin · Users & roles | 6 |
| Assignments | 11 |
| Auth | 15 |
| Client portal | 3 |
| Files | 5 |
| Finance · Invoices | 8 |
| Finance · Payments | 8 |
| Finance · Payouts | 8 |
| Finance · Webhooks | 2 |
| Freelancer portal | 9 |
| Health | 2 |
| Notifications | 6 |
| Projects | 16 |
| Public website | 23 |
| Reports | 7 |
| Support | 6 |

## Admin · Audit

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/audit-logs` | Session | audit.read | — | — |

## Admin · Blog categories

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/blog-categories` | Session | blog.read | — | — |
| POST | `/api/v1/admin/blog-categories` | Session | blog.write | — | name*: string, slug*: string, description: string |
| DELETE | `/api/v1/admin/blog-categories/{id}` | Session | blog.write | id (path) | — |
| GET | `/api/v1/admin/blog-categories/{id}` | Session | blog.read | id (path) | — |
| PATCH | `/api/v1/admin/blog-categories/{id}` | Session | blog.write | id (path) | name: string, slug: string, description: string |
| GET | `/api/v1/admin/blog-categories/{id}/revisions` | Session | blog.read | id (path) | — |

## Admin · Blog posts

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/blog-posts` | Session | blog.read | — | — |
| POST | `/api/v1/admin/blog-posts` | Session | blog.write | — | title*: string, slug*: string, categoryId: integer, excerpt: string, content*: string, coverImageUrl: string, status: string, readingMinutes: integer, publishedAt: string, tagIds: array, seoTitle: string, metaDescription: string, canonicalUrl: string, robotsIndex: boolean |
| DELETE | `/api/v1/admin/blog-posts/{id}` | Session | blog.write | id (path) | — |
| GET | `/api/v1/admin/blog-posts/{id}` | Session | blog.read | id (path) | — |
| PATCH | `/api/v1/admin/blog-posts/{id}` | Session | blog.write | id (path) | title: string, slug: string, categoryId: integer, excerpt: string, content: string, coverImageUrl: string, status: string, readingMinutes: integer, publishedAt: string, tagIds: array, seoTitle: string, metaDescription: string, canonicalUrl: string, robotsIndex: boolean |
| GET | `/api/v1/admin/blog-posts/{id}/revisions` | Session | blog.read | id (path) | — |

## Admin · Blog tags

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/blog-tags` | Session | blog.read | — | — |
| POST | `/api/v1/admin/blog-tags` | Session | blog.write | — | name*: string, slug*: string |
| DELETE | `/api/v1/admin/blog-tags/{id}` | Session | blog.write | id (path) | — |
| GET | `/api/v1/admin/blog-tags/{id}` | Session | blog.read | id (path) | — |
| PATCH | `/api/v1/admin/blog-tags/{id}` | Session | blog.write | id (path) | name: string, slug: string |
| GET | `/api/v1/admin/blog-tags/{id}/revisions` | Session | blog.read | id (path) | — |

## Admin · Case studies

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/case-studies` | Session | portfolio.manage | — | — |
| POST | `/api/v1/admin/case-studies` | Session | portfolio.manage | — | title*: string, slug*: string, clientName: string, industryId: integer, serviceId: integer, summary: string, challenge: string, solution: string, results: string, metrics: array, coverImageUrl: string, seoTitle: string, metaDescription: string, isPlaceholder: boolean, isVerified: boolean, status: string |
| DELETE | `/api/v1/admin/case-studies/{id}` | Session | portfolio.manage | id (path) | — |
| GET | `/api/v1/admin/case-studies/{id}` | Session | portfolio.manage | id (path) | — |
| PATCH | `/api/v1/admin/case-studies/{id}` | Session | portfolio.manage | id (path) | title: string, slug: string, clientName: string, industryId: integer, serviceId: integer, summary: string, challenge: string, solution: string, results: string, metrics: array, coverImageUrl: string, seoTitle: string, metaDescription: string, isPlaceholder: boolean, isVerified: boolean, status: string |
| GET | `/api/v1/admin/case-studies/{id}/revisions` | Session | portfolio.manage | id (path) | — |

## Admin · Cities

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/cities` | Session | location.read | — | — |
| POST | `/api/v1/admin/cities` | Session | location.write | — | countryId*: integer, stateId: integer, name*: string, slug*: string |
| DELETE | `/api/v1/admin/cities/{id}` | Session | location.write | id (path) | — |
| GET | `/api/v1/admin/cities/{id}` | Session | location.read | id (path) | — |
| PATCH | `/api/v1/admin/cities/{id}` | Session | location.write | id (path) | countryId: integer, stateId: integer, name: string, slug: string |
| GET | `/api/v1/admin/cities/{id}/revisions` | Session | location.read | id (path) | — |

## Admin · Clients

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| PATCH | `/api/v1/admin/client-services/{id}` | Session | client.manage | id (path) | serviceId: integer, pricingPlanId: integer, agreedPrice: number, currencyCode: string, billingPeriod: string, startDate: string, endDate: string, notes: string, status: string |
| GET | `/api/v1/admin/clients` | Session | client.read | — | — |
| POST | `/api/v1/admin/clients` | Session | client.manage | — | companyName*: string, legalName: string, gstin: union, website: string, industryId: integer, email*: string, phone: string, addressLine1: string, addressLine2: string, city: string, state: string, stateCode: string, countryCode: string, postalCode: string, currencyCode: string, accountManagerId: string, status: string, notes: string |
| DELETE | `/api/v1/admin/clients/{id}` | Session | client.manage | id (path) | — |
| GET | `/api/v1/admin/clients/{id}` | Session | client.read | id (path) | — |
| PATCH | `/api/v1/admin/clients/{id}` | Session | client.manage | id (path) | companyName: string, legalName: string, gstin: union, website: string, industryId: integer, email: string, phone: string, addressLine1: string, addressLine2: string, city: string, state: string, stateCode: string, countryCode: string, postalCode: string, currencyCode: string, accountManagerId: string, status: string, notes: string |
| POST | `/api/v1/admin/clients/{id}/contacts` | Session | client.manage | id (path) | fullName*: string, email*: string, phone: string, designation: string, isPrimary: boolean, canViewBilling: boolean, createPortalUser: boolean |
| DELETE | `/api/v1/admin/clients/{id}/contacts/{contactId}` | Session | client.manage | id (path), contactId (path) | — |
| POST | `/api/v1/admin/clients/{id}/services` | Session | client.manage | id (path) | serviceId*: integer, pricingPlanId: integer, agreedPrice*: number, currencyCode*: string, billingPeriod: string, startDate: string, endDate: string, notes: string |

## Admin · Countries

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/countries` | Session | location.read | — | — |
| POST | `/api/v1/admin/countries` | Session | location.write | — | code*: string, name*: string, currencyCode: string |
| DELETE | `/api/v1/admin/countries/{id}` | Session | location.write | id (path) | — |
| GET | `/api/v1/admin/countries/{id}` | Session | location.read | id (path) | — |
| PATCH | `/api/v1/admin/countries/{id}` | Session | location.write | id (path) | code: string, name: string, currencyCode: string |
| GET | `/api/v1/admin/countries/{id}/revisions` | Session | location.read | id (path) | — |

## Admin · CRM

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/leads` | Session | lead.read | — | — |
| POST | `/api/v1/admin/leads` | Session | lead.manage | — | fullName*: string, email*: string, phone: string, company: string, website: string, country: string, city: string, serviceInterest: string, budget: string, message: string, sourceId: integer, priority: string |
| DELETE | `/api/v1/admin/leads/{id}` | Session | lead.manage | id (path) | — |
| GET | `/api/v1/admin/leads/{id}` | Session | lead.read | id (path) | — |
| PATCH | `/api/v1/admin/leads/{id}` | Session | lead.manage | id (path) | fullName: string, email: string, phone: string, company: string, website: string, country: string, city: string, serviceInterest: string, budget: string, message: string, sourceId: integer, priority: string, status: string, assignedToId: string |
| POST | `/api/v1/admin/leads/{id}/activities` | Session | lead.manage | id (path) | type*: string, description*: string |
| POST | `/api/v1/admin/leads/{id}/convert` | Session | lead.manage \| client.manage | id (path) | companyName*: string, countryCode: string, currencyCode: string, accountManagerId: string, createPortalUser: boolean |
| POST | `/api/v1/admin/leads/{id}/notes` | Session | lead.manage | id (path) | content*: string |

## Admin · Dashboard

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/dashboard` | Session | dashboard.view | — | — |

## Admin · FAQs

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/faqs` | Session | cms.read | — | — |
| POST | `/api/v1/admin/faqs` | Session | cms.manage | — | question*: string, answer*: string, category: string, sortOrder: integer, isPublished: boolean |
| DELETE | `/api/v1/admin/faqs/{id}` | Session | cms.manage | id (path) | — |
| GET | `/api/v1/admin/faqs/{id}` | Session | cms.read | id (path) | — |
| PATCH | `/api/v1/admin/faqs/{id}` | Session | cms.manage | id (path) | question: string, answer: string, category: string, sortOrder: integer, isPublished: boolean |
| GET | `/api/v1/admin/faqs/{id}/revisions` | Session | cms.read | id (path) | — |

## Admin · Freelancers

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/freelancers` | Session | freelancer.read | — | — |
| GET | `/api/v1/admin/freelancers/{id}` | Session | freelancer.read | id (path) | — |
| POST | `/api/v1/admin/freelancers/{id}/approve` | Session | freelancer.manage | id (path) | — |
| POST | `/api/v1/admin/freelancers/{id}/reject` | Session | freelancer.manage | id (path) | reason: string |
| POST | `/api/v1/admin/freelancers/{id}/suspend` | Session | freelancer.manage | id (path) | reason: string |

## Admin · Industries

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/industries` | Session | cms.read | — | — |
| POST | `/api/v1/admin/industries` | Session | cms.manage | — | name*: string, slug*: string, description: string, icon: string, sortOrder: integer, isPublished: boolean |
| DELETE | `/api/v1/admin/industries/{id}` | Session | cms.manage | id (path) | — |
| GET | `/api/v1/admin/industries/{id}` | Session | cms.read | id (path) | — |
| PATCH | `/api/v1/admin/industries/{id}` | Session | cms.manage | id (path) | name: string, slug: string, description: string, icon: string, sortOrder: integer, isPublished: boolean |
| GET | `/api/v1/admin/industries/{id}/revisions` | Session | cms.read | id (path) | — |

## Admin · Job categories

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/job-categories` | Session | job.read | — | — |
| POST | `/api/v1/admin/job-categories` | Session | job.manage | — | name*: string, slug*: string, description: string, sortOrder: integer, isActive: boolean |
| DELETE | `/api/v1/admin/job-categories/{id}` | Session | job.manage | id (path) | — |
| GET | `/api/v1/admin/job-categories/{id}` | Session | job.read | id (path) | — |
| PATCH | `/api/v1/admin/job-categories/{id}` | Session | job.manage | id (path) | name: string, slug: string, description: string, sortOrder: integer, isActive: boolean |
| GET | `/api/v1/admin/job-categories/{id}/revisions` | Session | job.read | id (path) | — |

## Admin · Jobs

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/applications` | Session | application.read | — | — |
| GET | `/api/v1/admin/applications/{id}` | Session | application.read | id (path) | — |
| POST | `/api/v1/admin/applications/{id}/select` | Session | application.manage | id (path) | title: string, description: string, agreedAmount*: number, currencyCode*: string, dueDate: string, projectId: string, contractTerms: string |
| PATCH | `/api/v1/admin/applications/{id}/status` | Session | application.manage | id (path) | status*: string, note: string |
| GET | `/api/v1/admin/jobs` | Session | job.read | — | — |
| POST | `/api/v1/admin/jobs` | Session | job.manage | — | categoryId*: integer, projectId: string, title*: string, description*: string, requirements: string, budgetType: string, budgetMin: number, budgetMax: number, currencyCode: string, experienceLevel: string, locationType: string, status: string, applicationDeadline: string, maxAssignees: integer, skillIds: array |
| DELETE | `/api/v1/admin/jobs/{id}` | Session | job.manage | id (path) | — |
| GET | `/api/v1/admin/jobs/{id}` | Session | job.read | id (path) | — |
| PATCH | `/api/v1/admin/jobs/{id}` | Session | job.manage | id (path) | categoryId: integer, projectId: string, title: string, description: string, requirements: string, budgetType: string, budgetMin: number, budgetMax: number, currencyCode: string, experienceLevel: string, locationType: string, status: string, applicationDeadline: string, maxAssignees: integer, skillIds: array |

## Admin · Lead sources

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/lead-sources` | Session | lead.read | — | — |
| POST | `/api/v1/admin/lead-sources` | Session | lead.manage | — | key*: string, name*: string |
| DELETE | `/api/v1/admin/lead-sources/{id}` | Session | lead.manage | id (path) | — |
| GET | `/api/v1/admin/lead-sources/{id}` | Session | lead.read | id (path) | — |
| PATCH | `/api/v1/admin/lead-sources/{id}` | Session | lead.manage | id (path) | key: string, name: string |
| GET | `/api/v1/admin/lead-sources/{id}/revisions` | Session | lead.read | id (path) | — |

## Admin · Location SEO

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/locations` | Session | location.read | — | — |
| POST | `/api/v1/admin/locations` | Session | location.write | — | countryId*: integer, stateId: integer, cityId: integer, slug*: string, primaryKeyword*: string, secondaryKeywords: array, seoTitle*: string, metaDescription*: string, h1*: string, heroDescription: string, introduction: string, localChallenges: string, industryInfo: string, ctaTitle: string, ctaText: string, ctaButtonLabel: string, ctaButtonUrl: string, heroImageUrl: string, galleryImages: array, canonicalUrl: string, robotsIndex: boolean, robotsFollow: boolean, schemaSettings: object, services: array, faqs: array, links: array, caseStudyIds: array, testimonialIds: array |
| DELETE | `/api/v1/admin/locations/{id}` | Session | location.publish | id (path) | — |
| GET | `/api/v1/admin/locations/{id}` | Session | location.read | id (path) | — |
| PATCH | `/api/v1/admin/locations/{id}` | Session | location.write | id (path) | countryId: integer, stateId: integer, cityId: integer, slug: string, primaryKeyword: string, secondaryKeywords: array, seoTitle: string, metaDescription: string, h1: string, heroDescription: string, introduction: string, localChallenges: string, industryInfo: string, ctaTitle: string, ctaText: string, ctaButtonLabel: string, ctaButtonUrl: string, heroImageUrl: string, galleryImages: array, canonicalUrl: string, robotsIndex: boolean, robotsFollow: boolean, schemaSettings: object, services: array, faqs: array, links: array, caseStudyIds: array, testimonialIds: array |
| POST | `/api/v1/admin/locations/{id}/archive` | Session | location.publish | id (path) | — |
| POST | `/api/v1/admin/locations/{id}/duplicate` | Session | location.write | id (path) | — |
| GET | `/api/v1/admin/locations/{id}/preview` | Session | location.read | id (path) | — |
| POST | `/api/v1/admin/locations/{id}/publish` | Session | location.publish | id (path) | — |
| POST | `/api/v1/admin/locations/{id}/quality` | Session | location.read | id (path) | — |
| GET | `/api/v1/admin/locations/{id}/revisions` | Session | location.read | id (path) | — |
| POST | `/api/v1/admin/locations/{id}/submit-review` | Session | location.write | id (path) | — |
| POST | `/api/v1/admin/locations/{id}/unpublish` | Session | location.publish | id (path) | — |
| POST | `/api/v1/admin/locations/bulk` | Session | location.write | — | ids*: array, action*: string, confirm*: string |

## Admin · Page sections

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/page-sections` | Session | cms.read | — | — |
| POST | `/api/v1/admin/page-sections` | Session | cms.manage | — | pageId*: integer, sectionKey*: string, type*: string, title: string, content*: object, sortOrder: integer, isVisible: boolean |
| DELETE | `/api/v1/admin/page-sections/{id}` | Session | cms.manage | id (path) | — |
| GET | `/api/v1/admin/page-sections/{id}` | Session | cms.read | id (path) | — |
| PATCH | `/api/v1/admin/page-sections/{id}` | Session | cms.manage | id (path) | pageId: integer, sectionKey: string, type: string, title: string, content: object, sortOrder: integer, isVisible: boolean |
| GET | `/api/v1/admin/page-sections/{id}/revisions` | Session | cms.read | id (path) | — |

## Admin · Pages

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/pages` | Session | cms.read | — | — |
| POST | `/api/v1/admin/pages` | Session | cms.manage | — | slug*: string, title*: string, pageType: string, status: string, excerpt: string, content: string, ogImageUrl: string, robotsFollow: boolean, isPlaceholder: boolean, seoTitle: string, metaDescription: string, canonicalUrl: string, robotsIndex: boolean |
| DELETE | `/api/v1/admin/pages/{id}` | Session | cms.manage | id (path) | — |
| GET | `/api/v1/admin/pages/{id}` | Session | cms.read | id (path) | — |
| PATCH | `/api/v1/admin/pages/{id}` | Session | cms.manage | id (path) | slug: string, title: string, pageType: string, status: string, excerpt: string, content: string, ogImageUrl: string, robotsFollow: boolean, isPlaceholder: boolean, seoTitle: string, metaDescription: string, canonicalUrl: string, robotsIndex: boolean |
| GET | `/api/v1/admin/pages/{id}/revisions` | Session | cms.read | id (path) | — |

## Admin · Portfolio

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/portfolio` | Session | portfolio.manage | — | — |
| POST | `/api/v1/admin/portfolio` | Session | portfolio.manage | — | title*: string, slug*: string, clientName: string, industryId: integer, serviceId: integer, summary: string, description: string, coverImageUrl: string, gallery: array, projectUrl: string, isPlaceholder: boolean, status: string, sortOrder: integer |
| DELETE | `/api/v1/admin/portfolio/{id}` | Session | portfolio.manage | id (path) | — |
| GET | `/api/v1/admin/portfolio/{id}` | Session | portfolio.manage | id (path) | — |
| PATCH | `/api/v1/admin/portfolio/{id}` | Session | portfolio.manage | id (path) | title: string, slug: string, clientName: string, industryId: integer, serviceId: integer, summary: string, description: string, coverImageUrl: string, gallery: array, projectUrl: string, isPlaceholder: boolean, status: string, sortOrder: integer |
| GET | `/api/v1/admin/portfolio/{id}/revisions` | Session | portfolio.manage | id (path) | — |

## Admin · Pricing plans

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/pricing-plans` | Session | service.read | — | — |
| POST | `/api/v1/admin/pricing-plans` | Session | service.manage | — | name*: string, slug*: string, serviceId: integer, description: string, price*: number, currencyCode*: string, billingPeriod: string, isFeatured: boolean, isPublished: boolean, sortOrder: integer, features: array |
| DELETE | `/api/v1/admin/pricing-plans/{id}` | Session | service.manage | id (path) | — |
| GET | `/api/v1/admin/pricing-plans/{id}` | Session | service.read | id (path) | — |
| PATCH | `/api/v1/admin/pricing-plans/{id}` | Session | service.manage | id (path) | name: string, slug: string, serviceId: integer, description: string, price: number, currencyCode: string, billingPeriod: string, isFeatured: boolean, isPublished: boolean, sortOrder: integer, features: array |
| GET | `/api/v1/admin/pricing-plans/{id}/revisions` | Session | service.read | id (path) | — |

## Admin · Redirects

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/redirects` | Session | seo.manage | — | — |
| POST | `/api/v1/admin/redirects` | Session | seo.manage | — | sourcePath*: string, targetUrl*: string, statusCode: union, isActive: boolean, note: string |
| DELETE | `/api/v1/admin/redirects/{id}` | Session | seo.manage | id (path) | — |
| GET | `/api/v1/admin/redirects/{id}` | Session | seo.manage | id (path) | — |
| PATCH | `/api/v1/admin/redirects/{id}` | Session | seo.manage | id (path) | sourcePath: string, targetUrl: string, statusCode: union, isActive: boolean, note: string |
| GET | `/api/v1/admin/redirects/{id}/revisions` | Session | seo.manage | id (path) | — |

## Admin · Service categories

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/service-categories` | Session | service.read | — | — |
| POST | `/api/v1/admin/service-categories` | Session | service.manage | — | name*: string, slug*: string, description: string, sortOrder: integer |
| DELETE | `/api/v1/admin/service-categories/{id}` | Session | service.manage | id (path) | — |
| GET | `/api/v1/admin/service-categories/{id}` | Session | service.read | id (path) | — |
| PATCH | `/api/v1/admin/service-categories/{id}` | Session | service.manage | id (path) | name: string, slug: string, description: string, sortOrder: integer |
| GET | `/api/v1/admin/service-categories/{id}/revisions` | Session | service.read | id (path) | — |

## Admin · Services

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/services` | Session | service.read | — | — |
| POST | `/api/v1/admin/services` | Session | service.manage | — | name*: string, slug*: string, categoryId: integer, shortDescription: string, description: string, icon: string, heroImageUrl: string, status: string, sortOrder: integer, startingPrice: number, priceCurrency: string, seoTitle: string, metaDescription: string, canonicalUrl: string, robotsIndex: boolean, features: array, faqs: array |
| DELETE | `/api/v1/admin/services/{id}` | Session | service.manage | id (path) | — |
| GET | `/api/v1/admin/services/{id}` | Session | service.read | id (path) | — |
| PATCH | `/api/v1/admin/services/{id}` | Session | service.manage | id (path) | name: string, slug: string, categoryId: integer, shortDescription: string, description: string, icon: string, heroImageUrl: string, status: string, sortOrder: integer, startingPrice: number, priceCurrency: string, seoTitle: string, metaDescription: string, canonicalUrl: string, robotsIndex: boolean, features: array, faqs: array |
| GET | `/api/v1/admin/services/{id}/revisions` | Session | service.read | id (path) | — |

## Admin · Settings

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/settings` | Session | settings.read | — | — |
| GET | `/api/v1/admin/settings/email-logs` | Session | settings.read | — | — |
| POST | `/api/v1/admin/settings/email-logs/{id}/retry` | Session | settings.manage | id (path) | — |
| GET | `/api/v1/admin/settings/integrations` | Session | settings.read \| integration.manage | — | — |
| PATCH | `/api/v1/admin/settings/organization` | Session | settings.manage | — | name: string, legalName: string, email: string, phone: string, website: string, addressLine1: string, addressLine2: string, city: string, state: string, stateCode: string, countryCode: string, postalCode: string, gstin: string, pan: string, defaultCurrency: string, timezone: string, logoUrl: string |
| PUT | `/api/v1/admin/settings/system/{key}` | Session | settings.manage | key (path) | — |

## Admin · Skills

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/skills` | Session | job.read \| freelancer.read | — | — |
| POST | `/api/v1/admin/skills` | Session | job.manage | — | name*: string, slug*: string |
| DELETE | `/api/v1/admin/skills/{id}` | Session | job.manage | id (path) | — |
| GET | `/api/v1/admin/skills/{id}` | Session | job.read \| freelancer.read | id (path) | — |
| PATCH | `/api/v1/admin/skills/{id}` | Session | job.manage | id (path) | name: string, slug: string |
| GET | `/api/v1/admin/skills/{id}/revisions` | Session | job.read \| freelancer.read | id (path) | — |

## Admin · States

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/states` | Session | location.read | — | — |
| POST | `/api/v1/admin/states` | Session | location.write | — | countryId*: integer, name*: string, code: string |
| DELETE | `/api/v1/admin/states/{id}` | Session | location.write | id (path) | — |
| GET | `/api/v1/admin/states/{id}` | Session | location.read | id (path) | — |
| PATCH | `/api/v1/admin/states/{id}` | Session | location.write | id (path) | countryId: integer, name: string, code: string |
| GET | `/api/v1/admin/states/{id}/revisions` | Session | location.read | id (path) | — |

## Admin · Tax rates

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/tax-rates` | Session | invoice.read | — | — |
| POST | `/api/v1/admin/tax-rates` | Session | settings.manage | — | name*: string, code*: string, rate*: number, type*: string, isActive: boolean |
| DELETE | `/api/v1/admin/tax-rates/{id}` | Session | settings.manage | id (path) | — |
| GET | `/api/v1/admin/tax-rates/{id}` | Session | invoice.read | id (path) | — |
| PATCH | `/api/v1/admin/tax-rates/{id}` | Session | settings.manage | id (path) | name: string, code: string, rate: number, type: string, isActive: boolean |
| GET | `/api/v1/admin/tax-rates/{id}/revisions` | Session | invoice.read | id (path) | — |

## Admin · Testimonials

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/testimonials` | Session | portfolio.manage | — | — |
| POST | `/api/v1/admin/testimonials` | Session | portfolio.manage | — | authorName*: string, authorTitle: string, company: string, content*: string, rating: integer, avatarUrl: string, isVerified: boolean, consentObtainedAt: string, isPlaceholder: boolean, status: string, sortOrder: integer |
| DELETE | `/api/v1/admin/testimonials/{id}` | Session | portfolio.manage | id (path) | — |
| GET | `/api/v1/admin/testimonials/{id}` | Session | portfolio.manage | id (path) | — |
| PATCH | `/api/v1/admin/testimonials/{id}` | Session | portfolio.manage | id (path) | authorName: string, authorTitle: string, company: string, content: string, rating: integer, avatarUrl: string, isVerified: boolean, consentObtainedAt: string, isPlaceholder: boolean, status: string, sortOrder: integer |
| GET | `/api/v1/admin/testimonials/{id}/revisions` | Session | portfolio.manage | id (path) | — |

## Admin · Users & roles

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/admin/users` | Session | user.read | — | — |
| POST | `/api/v1/admin/users` | Session | user.manage | — | fullName*: string, email*: string, phone: string, roles*: array |
| PATCH | `/api/v1/admin/users/{id}` | Session | user.manage | id (path) | fullName: string, phone: string, status: string |
| PUT | `/api/v1/admin/users/{id}/roles` | Session | role.manage | id (path) | roles*: array |
| GET | `/api/v1/admin/users/roles` | Session | user.read | — | — |
| GET | `/api/v1/admin/users/staff-options` | Session | dashboard.view | — | — |

## Assignments

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/assignments` | Session | assignment.read \| assignment.own | — | — |
| POST | `/api/v1/assignments` | Session | assignment.manage | — | title*: string, description: string, agreedAmount*: number, currencyCode*: string, dueDate: string, projectId: string, contractTerms: string, freelancerId*: string |
| GET | `/api/v1/assignments/{id}` | Session | assignment.read \| assignment.own | id (path) | — |
| PATCH | `/api/v1/assignments/{id}` | Session | assignment.manage | id (path) | status: string, dueDate: string, description: string |
| POST | `/api/v1/assignments/{id}/contract` | Session | assignment.manage | id (path) | terms*: string, startDate: string, endDate: string |
| POST | `/api/v1/assignments/{id}/contract/accept` | Session | assignment.own | id (path) | — |
| POST | `/api/v1/assignments/{id}/contract/decline` | Session | assignment.own | id (path) | — |
| POST | `/api/v1/assignments/{id}/start` | Session | assignment.own | id (path) | — |
| POST | `/api/v1/assignments/{id}/submissions` | Session | assignment.own | id (path) | notes*: string, deliverableUrl: union, taskId: string, fileIds: array |
| POST | `/api/v1/submissions/{id}/approve` | Session | assignment.manage | id (path) | note: string |
| POST | `/api/v1/submissions/{id}/request-revision` | Session | assignment.manage | id (path) | reason*: string |

## Auth

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/change-password` | Session | Any authenticated user | — | currentPassword*: string, newPassword*: string |
| GET | `/api/v1/auth/csrf` | Public | — | — | — |
| POST | `/api/v1/auth/forgot-password` | Public | — | — | email*: string |
| POST | `/api/v1/auth/login` | Public | — | — | email*: string, password*: string |
| POST | `/api/v1/auth/logout` | Session | Any authenticated user | — | — |
| GET | `/api/v1/auth/me` | Public | — | — | — |
| PATCH | `/api/v1/auth/profile` | Session | Any authenticated user | — | fullName: string, phone: string |
| POST | `/api/v1/auth/register` | Public | — | — | fullName*: string, email*: string, phone: union, password*: string, companyName*: string, website: union, countryCode: string, acceptTerms*: boolean |
| POST | `/api/v1/auth/register/freelancer` | Public | — | — | fullName*: string, email*: string, phone: union, password*: string, country*: string, city: union, headline: union, skills*: array, experienceYears*: integer, portfolioUrl: union, availability*: string, expectedRate: number, rateUnit: string, currencyCode: string, introduction*: string, acceptTerms*: boolean |
| POST | `/api/v1/auth/resend-verification` | Session | Any authenticated user | — | — |
| POST | `/api/v1/auth/reset-password` | Public | — | — | token*: string, password*: string |
| GET | `/api/v1/auth/sessions` | Session | Any authenticated user | — | — |
| DELETE | `/api/v1/auth/sessions/{id}` | Session | Any authenticated user | id (path) | — |
| POST | `/api/v1/auth/sessions/revoke-others` | Session | Any authenticated user | — | — |
| POST | `/api/v1/auth/verify-email` | Public | — | — | token*: string |

## Client portal

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/portal/client/company` | Session | client.portal | — | — |
| PATCH | `/api/v1/portal/client/company` | Session | client.portal | — | legalName: string, gstin: union, website: string, phone: string, addressLine1: string, addressLine2: string, city: string, state: string, stateCode: string, postalCode: string |
| GET | `/api/v1/portal/client/overview` | Session | client.portal | — | — |

## Files

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| DELETE | `/api/v1/files/{id}` | Session | Any authenticated user | id (path) | — |
| GET | `/api/v1/files/{id}/download` | Session | Any authenticated user | id (path) | — |
| GET | `/api/v1/files/media` | Session | media.read | — | — |
| GET | `/api/v1/files/project/{projectId}` | Session | Any authenticated user | projectId (path) | — |
| POST | `/api/v1/files/upload` | Session | Any authenticated user | — | file: string |

## Finance · Invoices

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/invoices` | Session | invoice.read \| invoice.read.own | — | — |
| POST | `/api/v1/invoices` | Session | invoice.manage | — | clientId*: string, projectId: string, currencyCode*: string, dueDate*: string, placeOfSupply: string, notes: string, terms: string, items*: array |
| DELETE | `/api/v1/invoices/{id}` | Session | invoice.manage | id (path) | — |
| GET | `/api/v1/invoices/{id}` | Session | invoice.read \| invoice.read.own | id (path) | — |
| PATCH | `/api/v1/invoices/{id}` | Session | invoice.manage | id (path) | projectId: string, currencyCode: string, dueDate: string, placeOfSupply: string, notes: string, terms: string, items: array |
| POST | `/api/v1/invoices/{id}/issue` | Session | invoice.manage | id (path) | — |
| GET | `/api/v1/invoices/{id}/pdf` | Session | invoice.read \| invoice.read.own | id (path) | — |
| POST | `/api/v1/invoices/{id}/void` | Session | invoice.manage | id (path) | reason*: string |

## Finance · Payments

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/payments` | Session | payment.read \| invoice.read.own | — | — |
| POST | `/api/v1/payments/{id}/refunds` | Session | payment.manage | id (path) | amount*: number, reason*: string |
| POST | `/api/v1/payments/invoices/{invoiceId}/order` | Session | payment.pay.own \| payment.manage | invoiceId (path), idempotency-key | provider: string |
| POST | `/api/v1/payments/manual` | Session | payment.manage | — | invoiceId*: string, amount*: number, method*: string, reference*: string, paidAt: string, note: string |
| POST | `/api/v1/payments/orders/{id}/reconcile` | Session | payment.manage | id (path) | — |
| POST | `/api/v1/payments/razorpay/verify` | Session | payment.pay.own \| payment.manage | — | razorpay_order_id*: string, razorpay_payment_id*: string, razorpay_signature*: string |
| GET | `/api/v1/payments/transactions` | Session | payment.read | — | — |
| GET | `/api/v1/payments/webhook-events` | Session | payment.read | — | — |

## Finance · Payouts

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/payouts` | Session | payout.read \| payout.read.own | — | — |
| POST | `/api/v1/payouts` | Session | payout.manage | — | freelancerId*: string, method: string, notes: string, items*: array |
| GET | `/api/v1/payouts/{id}` | Session | payout.read \| payout.read.own | id (path) | — |
| POST | `/api/v1/payouts/{id}/approve` | Session | payout.approve | id (path) | — |
| POST | `/api/v1/payouts/{id}/cancel` | Session | payout.manage | id (path) | reason*: string |
| GET | `/api/v1/payouts/{id}/destination` | Session | payout.approve | id (path) | — |
| POST | `/api/v1/payouts/{id}/mark-failed` | Session | payout.approve | id (path) | reason*: string |
| POST | `/api/v1/payouts/{id}/mark-paid` | Session | payout.approve | id (path) | transactionReference*: string, paidAt: string, method: string |

## Finance · Webhooks

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| POST | `/api/v1/webhooks/razorpay` | Public | — | — | — |
| POST | `/api/v1/webhooks/stripe` | Public | — | — | — |

## Freelancer portal

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/portal/freelancer/applications` | Session | freelancer.portal | — | — |
| POST | `/api/v1/portal/freelancer/applications/{id}/withdraw` | Session | freelancer.portal | id (path) | — |
| GET | `/api/v1/portal/freelancer/jobs` | Session | freelancer.portal | — | — |
| POST | `/api/v1/portal/freelancer/jobs/{id}/apply` | Session | job.apply | id (path) | coverLetter*: string, proposedRate: number, currencyCode: string, estimatedDays: integer |
| GET | `/api/v1/portal/freelancer/overview` | Session | freelancer.portal | — | — |
| POST | `/api/v1/portal/freelancer/portfolio` | Session | Any authenticated user | — | title*: string, description: string, url: string |
| DELETE | `/api/v1/portal/freelancer/portfolio/{id}` | Session | Any authenticated user | id (path) | — |
| GET | `/api/v1/portal/freelancer/profile` | Session | Any authenticated user | — | — |
| PATCH | `/api/v1/portal/freelancer/profile` | Session | Any authenticated user | — | fullName: string, phone: string, headline: string, introduction: string, country: string, city: string, experienceYears: integer, availability: string, expectedRate: number, rateUnit: string, currencyCode: string, portfolioUrl: string, skills: array, payoutDetails: object |

## Health

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/health` | Public | — | — | — |
| GET | `/api/health/ready` | Public | — | — | — |

## Notifications

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/notifications` | Session | Any authenticated user | page, pageSize, search, sort, order | — |
| POST | `/api/v1/notifications/{id}/read` | Session | Any authenticated user | id (path) | — |
| GET | `/api/v1/notifications/preferences` | Session | Any authenticated user | — | — |
| PUT | `/api/v1/notifications/preferences` | Session | Any authenticated user | — | — |
| POST | `/api/v1/notifications/read-all` | Session | Any authenticated user | — | — |
| GET | `/api/v1/notifications/unread-count` | Session | Any authenticated user | — | — |

## Projects

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| DELETE | `/api/v1/milestones/{id}` | Session | project.manage | id (path) | — |
| PATCH | `/api/v1/milestones/{id}` | Session | project.manage | id (path) | title: string, description: string, dueDate: string, status: string, sortOrder: integer |
| GET | `/api/v1/projects` | Session | project.read \| project.read.own \| assignment.own | — | — |
| POST | `/api/v1/projects` | Session | project.manage | — | clientId*: string, clientServiceId: string, name*: string, description: string, status: string, priority: string, startDate: string, dueDate: string, managerId: string, budget: number, currencyCode: string |
| DELETE | `/api/v1/projects/{id}` | Session | project.manage | id (path) | — |
| GET | `/api/v1/projects/{id}` | Session | project.read \| project.read.own \| assignment.own | id (path) | — |
| PATCH | `/api/v1/projects/{id}` | Session | project.manage | id (path) | clientServiceId: string, name: string, description: string, status: string, priority: string, startDate: string, dueDate: string, managerId: string, budget: number, currencyCode: string |
| POST | `/api/v1/projects/{id}/client-review` | Session | project.read.own | id (path) | decision*: string, note: string |
| GET | `/api/v1/projects/{id}/comments` | Session | project.read \| project.read.own \| assignment.own | id (path) | — |
| POST | `/api/v1/projects/{id}/comments` | Session | project.read \| project.read.own \| assignment.own | id (path) | content*: string, taskId: string, parentId: string, isInternal: boolean |
| POST | `/api/v1/projects/{id}/members` | Session | project.manage | id (path) | userId*: string, role: string |
| DELETE | `/api/v1/projects/{id}/members/{userId}` | Session | project.manage | id (path), userId (path) | — |
| POST | `/api/v1/projects/{id}/milestones` | Session | project.manage | id (path) | title*: string, description: string, dueDate: string, status: string, sortOrder: integer |
| POST | `/api/v1/projects/{id}/tasks` | Session | project.manage | id (path) | title*: string, description: string, milestoneId: string, status: string, priority: string, dueDate: string, isClientVisible: boolean, assigneeIds: array, sortOrder: integer |
| DELETE | `/api/v1/tasks/{id}` | Session | project.manage | id (path) | — |
| PATCH | `/api/v1/tasks/{id}` | Session | project.manage \| assignment.own | id (path) | title: string, description: string, milestoneId: string, status: string, priority: string, dueDate: string, isClientVisible: boolean, assigneeIds: array, sortOrder: integer |

## Public website

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/public/blog` | Public | — | — | — |
| GET | `/api/v1/public/blog-categories` | Public | — | — | — |
| GET | `/api/v1/public/blog/{slug}` | Public | — | slug (path) | — |
| GET | `/api/v1/public/case-studies` | Public | — | — | — |
| GET | `/api/v1/public/case-studies/{slug}` | Public | — | slug (path) | — |
| POST | `/api/v1/public/contact` | Public | — | — | fullName*: string, email*: string, phone: union, company: union, website: union, serviceInterest: union, budget: union, message*: string, formKey: string, landingPage: string, utmSource: string, utmMedium: string, utmCampaign: string, turnstileToken: string, companyWebsite2: union |
| GET | `/api/v1/public/faqs/{category}` | Public | — | category (path) | — |
| GET | `/api/v1/public/home` | Public | — | — | — |
| GET | `/api/v1/public/jobs` | Public | — | — | — |
| GET | `/api/v1/public/jobs/{slug}` | Public | — | slug (path) | — |
| GET | `/api/v1/public/locations` | Public | — | — | — |
| GET | `/api/v1/public/locations/{slug}` | Public | — | slug (path) | — |
| GET | `/api/v1/public/pages/{slug}` | Public | — | slug (path) | — |
| GET | `/api/v1/public/portfolio` | Public | — | — | — |
| GET | `/api/v1/public/portfolio/{slug}` | Public | — | slug (path) | — |
| GET | `/api/v1/public/pricing` | Public | — | — | — |
| GET | `/api/v1/public/redirects` | Public | — | — | — |
| POST | `/api/v1/public/redirects/hit` | Public | — | — | — |
| GET | `/api/v1/public/reference` | Public | — | — | — |
| GET | `/api/v1/public/services` | Public | — | — | — |
| GET | `/api/v1/public/services/{slug}` | Public | — | slug (path) | — |
| GET | `/api/v1/public/site` | Public | — | — | — |
| GET | `/api/v1/public/sitemap` | Public | — | — | — |

## Reports

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/reports` | Session | report.read \| report.read.own | — | — |
| POST | `/api/v1/reports` | Session | report.manage | — | projectId*: string, type*: string, title*: string, summary: string, periodStart: string, periodEnd: string, data: object, fileIds: array |
| DELETE | `/api/v1/reports/{id}` | Session | report.manage | id (path) | — |
| GET | `/api/v1/reports/{id}` | Session | report.read \| report.read.own | id (path) | — |
| PATCH | `/api/v1/reports/{id}` | Session | report.manage | id (path) | projectId: string, type: string, title: string, summary: string, periodStart: string, periodEnd: string, data: object, fileIds: array |
| POST | `/api/v1/reports/{id}/publish` | Session | report.manage | id (path) | — |
| POST | `/api/v1/reports/{id}/unpublish` | Session | report.manage | id (path) | — |

## Support

| Method | Endpoint | Auth | Required permission | Parameters | Request body |
|---|---|---|---|---|---|
| GET | `/api/v1/tickets` | Session | ticket.read \| ticket.own | — | — |
| POST | `/api/v1/tickets` | Session | ticket.own \| ticket.manage | — | subject*: string, category: string, priority: string, projectId: union, message*: string |
| GET | `/api/v1/tickets/{id}` | Session | ticket.read \| ticket.own | id (path) | — |
| PATCH | `/api/v1/tickets/{id}` | Session | ticket.manage | id (path) | status: string, priority: string, category: string, assignedToId: string |
| POST | `/api/v1/tickets/{id}/close` | Session | ticket.own | id (path) | — |
| POST | `/api/v1/tickets/{id}/messages` | Session | ticket.own \| ticket.manage | id (path) | body*: string, isInternal: boolean |

