'use client';

import { PRIORITIES, TICKET_STATUSES } from '@tsr/shared';
import { useParams } from 'next/navigation';
import { useStaffOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { TicketDetailPage } from '@/components/dashboard/shared-pages';
import { withToast } from '@/components/dashboard/widgets';
import { Select } from '@/components/ui/form';
import { apiPatch } from '@/lib/api-client';
import { humanize } from '@/lib/utils';

export default function AdminTicketPage() {
  const { id } = useParams<{ id: string }>();
  const can = useCan();
  const staff = useStaffOptions();
  return (
    <TicketDetailPage
      id={id}
      back="/admin/tickets"
      admin={can('ticket.manage') ? (t, reload) => {
        const patch = (body: Record<string, unknown>) => withToast(async () => { await apiPatch(`/tickets/${id}`, body); reload(); }, 'Ticket updated');
        return (
          <div className="mt-5 space-y-3 border-t border-border pt-5">
            <label className="block text-xs font-semibold uppercase text-muted-foreground" htmlFor="tk-status">Status</label>
            <Select id="tk-status" value={t.status} onChange={(e) => patch({ status: e.target.value })}>{TICKET_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select>
            <label className="block text-xs font-semibold uppercase text-muted-foreground" htmlFor="tk-pri">Priority</label>
            <Select id="tk-pri" value={t.priority} onChange={(e) => patch({ priority: e.target.value })}>{PRIORITIES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select>
            <label className="block text-xs font-semibold uppercase text-muted-foreground" htmlFor="tk-as">Assignee</label>
            <Select id="tk-as" value={t.assignedTo?.publicId ?? ''} onChange={(e) => patch({ assignedToId: e.target.value || null })}><option value="">Unassigned</option>{staff.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
          </div>
        );
      } : undefined}
    />
  );
}
