'use client';

import { useState } from 'react';
import { DataTable } from '@/components/dashboard/data-table';
import { useCan } from '@/components/dashboard/session';
import { PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { formatDateTime } from '@/lib/utils';

type Row = { id: number; toEmail: string; template: string; subject: string; provider: string; status: string; attempts: number; error: string | null; createdAt: string; sentAt: string | null; [k: string]: unknown };

export default function EmailLogsPage() {
  const can = useCan();
  const [k, setK] = useState(0);
  return (
    <>
      <PageHeader title="Email logs" description="Every transactional email with delivery status. Bodies are not stored (they may contain one-time links)." />
      <DataTable<Row>
        endpoint="/admin/settings/email-logs"
        reloadKey={k}
        filters={[{ key: 'status', label: 'Status', options: ['QUEUED', 'SENT', 'FAILED'].map((s) => ({ value: s, label: s })) }]}
        columns={[
          { key: 'createdAt', header: 'Queued', render: (r) => <span className="text-xs">{formatDateTime(r.createdAt)}</span> },
          { key: 'toEmail', header: 'To' },
          { key: 'subject', header: 'Subject', hideOnMobile: true },
          { key: 'template', header: 'Template', hideOnMobile: true, render: (r) => <span className="font-mono text-xs">{r.template}</span> },
          { key: 'status', header: 'Status', render: (r) => <span><StatusBadge status={r.status} />{r.error && <span className="block max-w-xs truncate text-xs text-danger" title={r.error}>{r.error}</span>}</span> },
          { key: 'retry', header: '', render: (r) => r.status === 'FAILED' && can('settings.manage') ? <Button variant="ghost" size="sm" onClick={() => withToast(async () => { await apiPost(`/admin/settings/email-logs/${r.id}/retry`); setK((x) => x + 1); }, 'Retry attempted')}>Retry</Button> : null },
        ]}
      />
    </>
  );
}
