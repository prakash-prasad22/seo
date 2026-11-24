import { Briefcase, Clock, MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero, Section, SectionHeading } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { JobCard } from '@/lib/types';
import { jobBudget as budget } from '@/lib/jobs';
import { formatDate, humanize } from '@/lib/utils';

export const revalidate = 120;
export const metadata: Metadata = buildMetadata({ title: 'Careers & Freelance Opportunities', description: 'Join The SEO Rush network of SEO specialists, writers, designers, developers and ads experts. Browse open freelance projects.', path: '/careers' });

export default async function CareersPage() {
  const [jobs, ref] = await Promise.all([
    publicApi<JobCard[]>('/jobs', { tags: ['careers'], revalidate: 120 }),
    publicApi<{ jobCategories: { name: string; slug: string }[] }>('/reference', { revalidate: 3600 }),
  ]);
  return (
    <>
      <PageHero eyebrow="Careers" title="Work with The SEO Rush" description="We collaborate with talented freelancers across India and worldwide. Register once, get approved, and apply to projects that match your skills." crumbs={[{ name: 'Careers', path: '/careers' }]}>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href="/join-as-freelancer">Join as a freelancer</Link></Button>
          <Button asChild size="lg" variant="glass"><Link href="/login">Freelancer login</Link></Button>
        </div>
      </PageHero>
      <Section>
        <SectionHeading eyebrow="Open projects" title={`${jobs?.length ?? 0} open opportunities`} />
        {jobs?.length ? (
          <ul className="space-y-4">
            {jobs.map((j) => (
              <li key={j.slug}>
                <Link href={`/careers/${j.slug}`} className="group flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-primary/60 md:flex-row md:items-center md:justify-between">
                  <div>
                    <Badge tone="cyan">{j.category.name}</Badge>
                    <h3 className="mt-2 text-lg font-bold group-hover:text-primary-strong">{j.title}</h3>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1"><MapPin className="size-4" />{humanize(j.locationType)}</span>
                      <span className="flex items-center gap-1"><Briefcase className="size-4" />{humanize(j.experienceLevel)}</span>
                      {j.applicationDeadline && <span className="flex items-center gap-1"><Clock className="size-4" />Apply by {formatDate(j.applicationDeadline)}</span>}
                    </div>
                  </div>
                  <span className="font-semibold">{budget(j)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No open projects right now" description="Register your profile and we'll notify you when matching work is posted." action={<Button asChild><Link href="/join-as-freelancer">Register now</Link></Button>} />
        )}
      </Section>
      {!!ref?.jobCategories.length && (
        <Section className="bg-muted/50">
          <SectionHeading title="Roles we hire for" center />
          <div className="flex flex-wrap justify-center gap-2">{ref.jobCategories.map((c) => <span key={c.slug} className="rounded-full border border-border bg-card px-4 py-2 text-sm">{c.name}</span>)}</div>
        </Section>
      )}
    </>
  );
}
