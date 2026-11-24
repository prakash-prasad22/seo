'use client';

import { Check, Minus } from 'lucide-react';
import { Fragment } from 'react';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Card } from '@/components/ui/card';
import { humanize } from '@/lib/utils';

interface RolesData { roles: { key: string; name: string; users: number; permissions: string[] }[]; permissions: { key: string; description: string; module: string }[] }

/** Read-only RBAC matrix (role definitions are versioned in code and seeded; assignments are managed in Users). */
export default function RolesPage() {
  const { data, error } = useApi<RolesData>('/admin/users/roles');
  if (error) return <ErrorBlock message={error.message} />;
  if (!data) return <LoadingBlock />;
  const modules = [...new Set(data.permissions.map((p) => p.module))];
  return (
    <>
      <PageHeader title="Roles & permissions" description="The backend enforces every permission below. Assign roles to people from the Users page." />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[56rem] text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
              <th className="px-4 py-3">Permission</th>
              {data.roles.map((r) => <th key={r.key} className="px-2 py-3 text-center">{r.name}<span className="block font-normal normal-case">{r.users} users</span></th>)}
            </tr>
          </thead>
          <tbody>
            {modules.map((m) => (
              <Fragment key={m}>
                <tr className="bg-muted/50"><td colSpan={data.roles.length + 1} className="px-4 py-2 text-xs font-bold uppercase tracking-wide">{humanize(m)}</td></tr>
                {data.permissions.filter((p) => p.module === m).map((p) => (
                  <tr key={p.key} className="border-b border-border hover:bg-primary/5">
                    <td className="px-4 py-2"><span className="font-mono text-xs">{p.key}</span><span className="block text-xs text-muted-foreground">{p.description}</span></td>
                    {data.roles.map((r) => <td key={r.key} className="text-center">{r.permissions.includes(p.key) ? <Check className="mx-auto size-4 text-success" aria-label="granted" /> : <Minus className="mx-auto size-4 text-border" aria-label="not granted" />}</td>)}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
