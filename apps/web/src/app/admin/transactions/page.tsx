'use client';

import { DataTable } from '@/components/dashboard/data-table';
import { useApi } from '@/components/dashboard/use-api';
import { MoneyList, PageHeader } from '@/components/dashboard/widgets';
import { Badge, Card } from '@/components/ui/card';
import { formatDateTime, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; type: string; direction: string; amount: string; currencyCode: string; description: string; referenceNumber: string | null; occurredAt: string; [k: string]: unknown };

export default function LedgerPage() {
  const { data } = useApi<{ totals: { currency: string; direction: string; amount: string }[] }>('/payments/transactions', { pageSize: 1 });
  const totals = data?.totals ?? [];
  return (
    <>
      <PageHeader title="Financial ledger" description="Append-only record of every money movement. Entries are never edited or deleted; corrections are reversal entries." />
      {totals.length > 0 && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Card className="p-4"><p className="text-xs uppercase text-muted-foreground">Credits</p><p className="mt-1 font-semibold"><MoneyList items={totals.filter((t) => t.direction === 'CREDIT').map((t) => ({ currency: t.currency, amount: t.amount }))} /></p></Card>
          <Card className="p-4"><p className="text-xs uppercase text-muted-foreground">Debits</p><p className="mt-1 font-semibold"><MoneyList items={totals.filter((t) => t.direction === 'DEBIT').map((t) => ({ currency: t.currency, amount: t.amount }))} /></p></Card>
        </div>
      )}
      <DataTable<Row>
        endpoint="/payments/transactions"
        filters={[{ key: 'type', label: 'Type', options: ['INVOICE_PAYMENT', 'REFUND', 'PAYOUT', 'ADJUSTMENT', 'REVERSAL'].map((t) => ({ value: t, label: humanize(t) })) }]}
        columns={[
          { key: 'occurredAt', header: 'Date', render: (r) => formatDateTime(r.occurredAt) },
          { key: 'type', header: 'Type', render: (r) => humanize(r.type) },
          { key: 'description', header: 'Description', hideOnMobile: true },
          { key: 'referenceNumber', header: 'Reference', hideOnMobile: true, render: (r) => <span className="font-mono text-xs">{r.referenceNumber ?? '—'}</span> },
          { key: 'amount', header: 'Amount', render: (r) => <span className={r.direction === 'CREDIT' ? 'text-success' : 'text-danger'}>{r.direction === 'CREDIT' ? '+' : '−'}{formatMoney(r.amount, r.currencyCode)}</span> },
          { key: 'direction', header: '', render: (r) => <Badge tone={r.direction === 'CREDIT' ? 'green' : 'red'}>{r.direction}</Badge> },
        ]}
      />
    </>
  );
}

