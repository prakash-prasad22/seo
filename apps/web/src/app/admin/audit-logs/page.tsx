'use client';

import { useState } from 'react';
import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { formatDateTime } from '@/lib/utils';

type Row = { id: number; action: string; entityType: string; entityId: string | null; actorType: string; actor: { fullName: string; email: string } | null; changes: unknown; ipAddress: string | null; correlationId: string | null; createdAt: string; [k: string]: unknown };

export default function AuditLogsPage() {
  const [action, setAction] = useState('');
  return (
    <>
      <PageHeader title="Audit log" description="Append-only record of security-relevant and business actions (sensitive fields are redacted)." />
      <DataTable<Row>
        endpoint="/admin/audit-logs"
        extraQuery={{ action: action || undefined }}
        filters={[{ key: 'entityType', label: 'Entity', options: ['user', 'session', 'lead', 'client', 'project', 'invoice', 'payment', 'refund', 'payout', 'location_page', 'file', 'freelancer', 'assignment', 'application'].map((x) => ({ value: x, label: x })) }]}
        toolbar={<input className="h-9 rounded-lg border border-input bg-background px-3 text-sm" placeholder="Action prefix, e.g. payment." value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by action" />}
        columns={[
          { key: 'createdAt', header: 'When', render: (r) => <span className="whitespace-nowrap text-xs">{formatDateTime(r.createdAt)}</span> },
          { key: 'actor', header: 'Actor', render: (r) => r.actor?.fullName ?? r.actorType },
          { key: 'action', header: 'Action', render: (r) => <span className="font-mono text-xs">{r.action}</span> },
          { key: 'entity', header: 'Entity', hideOnMobile: true, render: (r) => <span className="font-mono text-xs">{r.entityType}{r.entityId ? `:${r.entityId.slice(0, 12)}` : ''}</span> },
          { key: 'ipAddress', header: 'IP', hideOnMobile: true },
          {
            key: 'changes', header: '', render: (r) => r.changes ? (
              <Dialog><DialogTrigger className="text-xs text-primary-strong hover:underline">Details</DialogTrigger><DialogContent title={r.action} wide><pre className="max-h-[60vh] overflow-auto rounded-lg bg-muted p-4 text-xs">{JSON.stringify({ changes: r.changes, correlationId: r.correlationId }, null, 2)}</pre></DialogContent></Dialog>
            ) : null,
          },
        ]}
      />
    </>
  );
}
