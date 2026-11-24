'use client';

import { Download, FileText, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/card';
import { apiDelete, downloadFile, errorMessage, uploadFile } from '@/lib/api-client';
import { cn, formatBytes, formatDate } from '@/lib/utils';

export interface FileItem { id: string; name: string; size: number; mimeType: string; createdAt?: string; uploadedBy?: string | null; url?: string | null }

/** Drag-and-drop uploader (server validates type, size and permissions). */
export function FileUploader({ category, projectId, clientId, onUploaded, accept, multiple = true, label = 'Drop files here or click to upload' }: {
  category: string;
  projectId?: string;
  clientId?: string;
  onUploaded: (f: FileItem) => void;
  accept?: string;
  multiple?: boolean;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const handle = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      setBusy(f.name);
      try {
        const res = await uploadFile(f, { category, projectId, clientId });
        onUploaded({ ...res, createdAt: new Date().toISOString() });
        toast.success(`Uploaded ${f.name}`);
      } catch (e) {
        toast.error(`${f.name}: ${errorMessage(e)}`);
      }
    }
    setBusy(null);
    if (input.current) input.current.value = '';
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void handle(e.dataTransfer.files); }}
      className={cn('flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors', drag ? 'border-primary bg-primary/5' : 'border-border')}
    >
      <UploadCloud className="size-7 text-primary" aria-hidden />
      <p className="mt-2 text-sm font-medium">{busy ? `Uploading ${busy}…` : label}</p>
      <p className="text-xs text-muted-foreground">PDF, images, Office documents, ZIP · max 25 MB</p>
      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => input.current?.click()} loading={!!busy}>Choose files</Button>
      <input ref={input} type="file" className="sr-only" multiple={multiple} accept={accept} onChange={(e) => void handle(e.target.files)} aria-label="Upload files" />
    </div>
  );
}

export function FileList({ files, onRemoved, canDelete }: { files: FileItem[]; onRemoved?: (id: string) => void; canDelete?: (f: FileItem) => boolean }) {
  if (!files.length) return <EmptyState title="No files yet" />;
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-4 py-3">
          <FileText className="size-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{f.name}</p>
            <p className="text-xs text-muted-foreground">{formatBytes(f.size)}{f.createdAt ? ` · ${formatDate(f.createdAt)}` : ''}{f.uploadedBy ? ` · ${f.uploadedBy}` : ''}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={() => downloadFile(f.id).catch((e) => toast.error(errorMessage(e)))} aria-label={`Download ${f.name}`}><Download /></Button>
          {onRemoved && (!canDelete || canDelete(f)) && (
            <Button variant="ghost" size="icon" aria-label={`Delete ${f.name}`} onClick={async () => {
              if (!confirm(`Delete ${f.name}?`)) return;
              try { await apiDelete(`/files/${f.id}`); onRemoved(f.id); } catch (e) { toast.error(errorMessage(e)); }
            }}><Trash2 className="text-danger" /></Button>
          )}
        </li>
      ))}
    </ul>
  );
}
