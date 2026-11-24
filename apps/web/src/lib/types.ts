/** Shapes returned by the public API (subset used by the website). */
export interface ServiceCard { name: string; slug: string; icon: string | null; shortDescription: string | null; startingPrice?: string | null; priceCurrency?: string | null }
export interface SiteData {
  organization: { name: string; legalName: string | null; email: string | null; phone: string | null; website: string | null; logoUrl: string | null; countryCode: string | null };
  contact: Record<string, string>;
  social: Record<string, string>;
  serviceCategories: { name: string; slug: string; services: ServiceCard[] }[];
  locations: { slug: string; h1: string; city: { name: string } | null; country: { name: string } }[];
}
export interface Faq { question: string; answer: string }
export interface PostCard { title: string; slug: string; excerpt: string | null; coverImageUrl: string | null; publishedAt: string | null; readingMinutes: number | null; category: { name: string; slug?: string } | null; author?: { fullName: string } | null }
export interface CaseStudyCard { title: string; slug: string; summary: string | null; coverImageUrl: string | null; clientName: string | null; metrics: { label: string; value: string }[] | null; industry?: { name: string } | null; service?: { name: string; slug: string } | null }
export interface PortfolioCard { title: string; slug: string; summary: string | null; coverImageUrl: string | null; clientName: string | null; projectUrl?: string | null; service?: { name: string; slug?: string } | null; industry?: { name: string } | null }
export interface Testimonial { authorName: string; authorTitle: string | null; company: string | null; content: string; rating: number | null; avatarUrl: string | null }
export interface LocationCard { slug: string; h1: string; heroDescription?: string | null; city: { name: string } | null; state?: { name: string } | null; country: { name: string; code?: string } }
export interface HomeData {
  seo: { title: string; description: string | null; canonicalUrl: string | null; ogImageUrl: string | null } | null;
  sections: Record<string, { type: string; title: string | null; content: Record<string, any> }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  services: ServiceCard[];
  industries: { name: string; slug: string; icon: string | null }[];
  portfolio: PortfolioCard[];
  caseStudies: CaseStudyCard[];
  testimonials: Testimonial[];
  posts: PostCard[];
  faqs: Faq[];
  locations: LocationCard[];
}
export interface LocationPage {
  publicId: string; slug: string; status: string; primaryKeyword: string; seoTitle: string; metaDescription: string; h1: string;
  heroDescription: string | null; introduction: string | null; localChallenges: string | null; industryInfo: string | null;
  cta: { title: string | null; text: string | null; buttonLabel: string | null; buttonUrl: string | null };
  heroImageUrl: string | null; canonicalUrl: string | null; robotsIndex: boolean; robotsFollow: boolean;
  schemaSettings: { serviceType?: string; areaServed?: string; includeFaqSchema?: boolean };
  updatedAt: string; country: { name: string; code: string }; state: { name: string } | null; city: { name: string } | null;
  services: (ServiceCard & { customDescription: string | null })[]; faqs: Faq[]; links: { label: string; url: string }[];
  caseStudies: { title: string; slug: string; summary: string | null }[]; testimonials: Testimonial[];
}
export interface CmsPage { slug: string; title: string; excerpt: string | null; content: string | null; seoTitle: string | null; metaDescription: string | null; canonicalUrl: string | null; robotsIndex: boolean; robotsFollow: boolean; ogImageUrl: string | null; isPlaceholder: boolean; updatedAt: string; pageType: string }
export interface JobCard { publicId: string; title: string; slug: string; budgetType: string; budgetMin: string | null; budgetMax: string | null; currencyCode: string; experienceLevel: string; locationType: string; applicationDeadline: string | null; publishedAt: string | null; category: { name: string }; skills: { skill: { name: string } }[]; description?: string; requirements?: string | null }
