'use client';

import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDateTime, humanize } from '@/lib/utils';

type Row = { id: number; provider: string; eventId: string; eventType: string; status: string; attempts: number; error: string | null; receivedAt: string; processedAt: string | null; [k: string]: unknown };

export default function WebhooksPage() {
  return (
    <>
      <PageHeader title="Payment webhook events" description="Signature-verified events from Razorpay and Stripe. Duplicates are rejected by (provider, event id); processing is idempotent and retried automatically." />
      <DataTable<Row>
        endpoint="/payments/webhook-events"
        filters={[
          { key: 'status', label: 'Status', options: ['RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED'].map((s) => ({ value: s, label: humanize(s) })) },
          { key: 'provider', label: 'Provider', options: ['RAZORPAY', 'STRIPE'].map((s) => ({ value: s, label: humanize(s) })) },
        ]}
        columns={[
          { key: 'receivedAt', header: 'Received', render: (r) => formatDateTime(r.receivedAt) },
          { key: 'provider', header: 'Provider', render: (r) => humanize(r.provider) },
          { key: 'eventType', header: 'Event', render: (r) => <span className="font-mono text-xs">{r.eventType}</span> },
          { key: 'eventId', header: 'Event ID', hideOnMobile: true, render: (r) => <span className="font-mono text-xs">{r.eventId}</span> },
          { key: 'attempts', header: 'Attempts', hideOnMobile: true },
          { key: 'status', header: 'Status', render: (r) => <span><StatusBadge status={r.status} />{r.error && <span className="mt-1 block max-w-xs truncate text-xs text-danger" title={r.error}>{r.error}</span>}</span> },
        ]}
      />
    </>
  );
}
