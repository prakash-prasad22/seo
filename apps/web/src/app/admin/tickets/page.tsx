'use client';

import { PRIORITIES, TICKET_STATUSES } from '@tsr/shared';
import { useState } from 'react';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { humanize, timeAgo } from '@/lib/utils';

type Row = { publicId: string; ticketNumber: string; subject: string; category: string; priority: string; status: string; updatedAt: string; requester: { fullName: string; userType: string }; assignedTo: { fullName: string } | null; client: { companyName: string } | null; [k: string]: unknown };

export default function AdminTicketsPage() {
  const [mine, setMine] = useState(false);
  return (
    <>
      <PageHeader title="Support tickets" actions={<Button variant={mine ? 'primary' : 'outline'} size="sm" onClick={() => setMine((m) => !m)}>{mine ? 'Showing mine' : 'Assigned to me'}</Button>} />
      <DataTable<Row>
        endpoint="/tickets"
        extraQuery={{ mine: mine || undefined }}
        rowHref={(r) => `/admin/tickets/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(TICKET_STATUSES, humanize) }, { key: 'priority', label: 'Priority', options: opts(PRIORITIES, humanize) }]}
        columns={[
          { key: 'ticketNumber', header: 'Ticket', render: (r) => <span className="font-mono text-xs">{r.ticketNumber}</span> },
          { key: 'subject', header: 'Subject', render: (r) => <span><span className="block font-medium">{r.subject}</span><span className="text-xs text-muted-foreground">{r.requester.fullName}{r.client ? ` · ${r.client.companyName}` : ''}</span></span> },
          { key: 'priority', header: 'Priority', render: (r) => <StatusBadge status={r.priority} />, hideOnMobile: true },
          { key: 'assignedTo', header: 'Assignee', render: (r) => r.assignedTo?.fullName ?? 'Unassigned', hideOnMobile: true },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'updatedAt', header: 'Updated', render: (r) => timeAgo(r.updatedAt), hideOnMobile: true },
        ]}
      />
    </>
  );
}
