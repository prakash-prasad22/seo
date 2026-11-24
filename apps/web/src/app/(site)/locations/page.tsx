import { MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero, Section } from '@/components/site/primitives';
import { EmptyState } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { LocationCard } from '@/lib/types';

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({
  title: 'Locations We Serve',
  description: 'The SEO Rush works with businesses across Indian cities and international markets. Find the page for your location.',
  path: '/locations',
});

export default async function LocationsPage() {
  const locs = (await publicApi<LocationCard[]>('/locations', { tags: ['locations'] })) ?? [];
  const byCountry = locs.reduce<Record<string, LocationCard[]>>((acc, l) => ((acc[l.country.name] ??= []).push(l), acc), {});
  return (
    <>
      <PageHero eyebrow="Locations" title="Where we work" description="We serve clients remotely across India and internationally. Each location page explains how we help businesses in that market." crumbs={[{ name: 'Locations', path: '/locations' }]} />
      <Section>
        {locs.length === 0 ? (
          <EmptyState title="Location pages coming soon" description="Our team is preparing genuinely useful, location-specific pages. In the meantime, get in touch — we work with businesses everywhere." />
        ) : (
          <div className="space-y-12">
            {Object.entries(byCountry).map(([country, list]) => (
              <div key={country}>
                <h2 className="mb-5 text-xl font-bold">{country}</h2>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((l) => (
                    <li key={l.slug}>
                      <Link href={`/${l.slug}`} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/60">
                        <span className="flex items-center gap-2 font-semibold"><MapPin className="size-4 text-primary" />{l.city?.name ?? l.state?.name ?? country}</span>
                        <span className="mt-1 text-sm text-muted-foreground group-hover:text-foreground">{l.h1}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
