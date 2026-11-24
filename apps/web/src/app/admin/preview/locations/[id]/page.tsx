import { notFound } from 'next/navigation';
import { LocationView } from '@/components/site/location-view';
import { privateApi } from '@/lib/api-server';
import type { LocationPage } from '@/lib/types';

export const metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Authenticated, server-rendered preview of any location page status (never cached). */
export default async function LocationPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data } = await privateApi<LocationPage>(`/admin/locations/${id}/preview`);
  if (!data) notFound();
  return (
    <div className="-mx-4 -my-6 bg-background text-foreground sm:-mx-6 lg:-my-8">
      <LocationView loc={data} preview />
    </div>
  );
}
