import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHero, Prose, Section } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { renderMarkdown } from '@/lib/markdown';
import { buildMetadata } from '@/lib/seo';
import type { JobCard } from '@/lib/types';
import { formatDate, humanize } from '@/lib/utils';
import { jobBudget as budget } from '@/lib/jobs';

export const revalidate = 120;
type Props = { params: Promise<{ slug: string }> };
const load = (slug: string) => publicApi<JobCard>(`/jobs/${slug}`, { tags: ['careers'], revalidate: 120 });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const j = await load((await params).slug);
  return j ? buildMetadata({ title: `${j.title} — Freelance`, description: j.description?.slice(0, 160), path: `/careers/${j.slug}` }) : {};
}

export default async function JobPage({ params }: Props) {
  const j = await load((await params).slug);
  if (!j) notFound();
  return (
    <>
      <PageHero eyebrow={j.category.name} title={j.title} crumbs={[{ name: 'Careers', path: '/careers' }, { name: j.title, path: `/careers/${j.slug}` }]}>
        <div className="mt-6 flex flex-wrap gap-2">
          <Badge tone="cyan">{humanize(j.locationType)}</Badge>
          <Badge tone="indigo">{humanize(j.experienceLevel)}</Badge>
          <Badge tone="gray">{budget(j)}</Badge>
        </div>
      </PageHero>
      <Section>
        <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_18rem]">
          <div className="space-y-8">
            <Prose html={renderMarkdown(j.description)} />
            {j.requirements && <div><h2 className="mb-3 text-xl font-bold">Requirements</h2><Prose html={renderMarkdown(j.requirements)} /></div>}
          </div>
          <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-24">
            <p className="text-sm text-muted-foreground">Posted {formatDate(j.publishedAt)}</p>
            {j.applicationDeadline && <p className="text-sm">Apply by <b>{formatDate(j.applicationDeadline)}</b></p>}
            {j.skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">{j.skills.map((s) => <span key={s.skill.name} className="rounded-md bg-muted px-2 py-1 text-xs">{s.skill.name}</span>)}</div>
            )}
            <Button asChild className="w-full"><Link href={`/freelancer/jobs?apply=${j.publicId}`}>Apply as freelancer</Link></Button>
            <p className="text-xs text-muted-foreground">New here? <Link href="/join-as-freelancer" className="text-primary-strong underline">Register</Link> first — applications open after profile approval.</p>
          </aside>
        </div>
      </Section>
    </>
  );
}
