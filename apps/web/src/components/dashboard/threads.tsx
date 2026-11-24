'use client';

import { Lock, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState } from '@/components/ui/card';
import { Checkbox, Textarea } from '@/components/ui/form';
import { apiPost, errorMessage } from '@/lib/api-client';
import { cn, initials, timeAgo } from '@/lib/utils';
import { useSession } from './session';
import { useApi } from './use-api';

interface Msg { publicId?: string; id?: number; content?: string; body?: string; isInternal: boolean; createdAt: string; author: { publicId: string; fullName: string; userType: string; avatarUrl?: string | null } }

function Bubble({ m, mine }: { m: Msg; mine: boolean }) {
  return (
    <li className={cn('flex gap-3', mine && 'flex-row-reverse')}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary-strong">{initials(m.author.fullName)}</span>
      <div className={cn('max-w-[85%] rounded-2xl px-4 py-2.5 text-sm', mine ? 'bg-primary/12' : 'bg-muted', m.isInternal && 'border border-dashed border-warning/60 bg-warning/10')}>
        <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{m.author.fullName}</span>
          {m.author.userType === 'STAFF' && <Badge tone="cyan">Team</Badge>}
          {m.isInternal && <span className="inline-flex items-center gap-1 text-amber-600"><Lock className="size-3" />Internal</span>}
          <span>{timeAgo(m.createdAt)}</span>
        </p>
        <p className="whitespace-pre-wrap leading-relaxed">{m.content ?? m.body}</p>
      </div>
    </li>
  );
}

function Composer({ onSend, allowInternal, placeholder }: { onSend: (text: string, internal: boolean) => Promise<void>; allowInternal?: boolean; placeholder: string }) {
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await onSend(text.trim(), internal);
      setText('');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2 border-t border-border pt-4">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} rows={3} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void send(); }} aria-label="Message" />
      <div className="flex items-center justify-between gap-3">
        {allowInternal ? <Checkbox label="Internal note (hidden from client)" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> : <span />}
        <Button onClick={send} loading={busy} disabled={!text.trim()}><Send />Send</Button>
      </div>
    </div>
  );
}

/** Project messages (comments). Clients never receive internal notes from the API. */
export function ProjectMessages({ projectId }: { projectId: string }) {
  const user = useSession();
  const { data, reload } = useApi<Msg[]>(`/projects/${projectId}/comments`);
  return (
    <Card className="p-5">
      {data?.length ? <ul className="mb-4 max-h-[32rem] space-y-4 overflow-y-auto pr-1">{data.map((m) => <Bubble key={m.publicId} m={m} mine={m.author.publicId === user.id} />)}</ul> : <EmptyState title="No messages yet" description="Start the conversation with your project team." />}
      <Composer allowInternal={user.userType === 'STAFF'} placeholder="Write a message…" onSend={async (content, isInternal) => { await apiPost(`/projects/${projectId}/comments`, { content, isInternal }); await reload(); }} />
    </Card>
  );
}

export function TicketThread({ ticket, onChange }: { ticket: { publicId: string; status: string; messages: Msg[] }; onChange: () => void }) {
  const user = useSession();
  const staff = user.userType === 'STAFF' && user.permissions.includes('ticket.manage');
  return (
    <Card className="p-5">
      <ul className="mb-4 space-y-4">{ticket.messages.map((m) => <Bubble key={m.id ?? m.createdAt} m={m} mine={m.author.publicId === user.id} />)}</ul>
      {ticket.status === 'CLOSED' ? (
        <p className="border-t border-border pt-4 text-sm text-muted-foreground">This ticket is closed.</p>
      ) : (
        <Composer allowInternal={staff} placeholder="Write a reply…" onSend={async (body, isInternal) => { await apiPost(`/tickets/${ticket.publicId}/messages`, { body, isInternal }); onChange(); }} />
      )}
    </Card>
  );
}
