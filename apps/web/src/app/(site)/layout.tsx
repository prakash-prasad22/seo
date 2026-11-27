import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { ScrollProgress } from '@/components/site/effects';
import { JsonLd } from '@/components/site/primitives';
import { publicApi } from '@/lib/api-server';
import { organizationLd } from '@/lib/seo';
import type { SiteData } from '@/lib/types';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await publicApi<SiteData>('/site', { tags: ['services', 'locations'] });
  const categories = site?.serviceCategories ?? [];
  return (
    <>
      <ScrollProgress />
      <SiteHeader categories={categories} />
      <main id="main" className="min-h-[60vh]">{children}</main>
      <SiteFooter
        categories={categories}
        contact={site?.contact ?? {}}
        social={site?.social ?? {}}
        locations={site?.locations ?? []}
        orgName={site?.organization.legalName ?? site?.organization.name ?? 'The SEO Rush'}
      />
      {site && <JsonLd data={organizationLd(site)} />}
    </>
  );
}
