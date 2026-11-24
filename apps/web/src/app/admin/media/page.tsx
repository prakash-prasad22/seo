'use client';

import { Copy, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { FileUploader } from '@/components/dashboard/files';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, EmptyState } from '@/components/ui/card';
import { apiDelete, errorMessage } from '@/lib/api-client';
import { formatBytes } from '@/lib/utils';

type Asset = { id: number; url: string; title: string | null; altText: string | null; file: { publicId: string; mimeType: string; sizeBytes: number; originalName: string } };

export default function MediaPage() {
  const can = useCan();
  const { data, loading, reload } = useApi<Paged<Asset>>('/files/media', { pageSize: 60 });
  return (
    <>
      <PageHeader title="Media library" description="Public images and documents for website content. Copy the URL into any image field." />
      {can('media.manage') && <div className="mb-6"><FileUploader category="MEDIA" accept="image/*,application/pdf,video/mp4" onUploaded={() => reload()} label="Drop images here or click to upload (PNG, JPG, WebP, AVIF, GIF, PDF, MP4)" /></div>}
      {loading && !data ? <LoadingBlock /> : !data?.data.length ? <EmptyState title="No media yet" /> : (
        <ul className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {data.data.map((a) => (
            <li key={a.id}>
              <Card className="group overflow-hidden">
                <div className="aspect-video overflow-hidden bg-muted">
                  {a.file.mimeType.startsWith('image/') ? <img src={a.url} alt={a.altText ?? ''} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" /> : <div className="flex size-full items-center justify-center text-xs text-muted-foreground">{a.file.mimeType}</div>}
                </div>
                <div className="p-3">
                  <p className="truncate text-xs font-medium">{a.file.originalName}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(a.file.sizeBytes)}</p>
                  <div className="mt-2 flex gap-1">
                    <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(a.url); toast.success('URL copied'); }}><Copy />URL</Button>
                    {can('media.manage') && <Button variant="ghost" size="icon" aria-label="Delete" onClick={async () => { if (!confirm('Delete this file?')) return; try { await apiDelete(`/files/${a.file.publicId}`); void reload(); } catch (e) { toast.error(errorMessage(e)); } }}><Trash2 className="text-danger" /></Button>}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
