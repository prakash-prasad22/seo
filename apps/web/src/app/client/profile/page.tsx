'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useCan } from '@/components/dashboard/session';
import { ProfileSecurityPage } from '@/components/dashboard/shared-pages';
import { useApi } from '@/components/dashboard/use-api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/form';
import { ApiError, apiPatch } from '@/lib/api-client';

type Company = Record<string, string | null> & { contacts?: { fullName: string; email: string; isPrimary: boolean }[] };
const FIELDS: [string, string][] = [['legalName', 'Legal name'], ['gstin', 'GSTIN'], ['website', 'Website'], ['phone', 'Phone'], ['addressLine1', 'Address line 1'], ['addressLine2', 'Address line 2'], ['city', 'City'], ['state', 'State'], ['stateCode', 'GST state code'], ['postalCode', 'Postal code']];

function CompanyCard() {
  const can = useCan();
  const { data } = useApi<Company>(can('client.portal') ? '/portal/client/company' : null);
  const [v, setV] = useState<Company>({});
  useEffect(() => { if (data) setV(data); }, [data]);
  if (!data) return null;
  const save = async () => {
    try {
      await apiPatch('/portal/client/company', Object.fromEntries(FIELDS.map(([k]) => [k, v[k] || null])));
      toast.success('Company details updated');
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Update failed'); }
  };
  return (
    <Card className="mt-6">
      <CardHeader><CardTitle>{data.companyName}</CardTitle><p className="text-sm text-muted-foreground">Billing details used on future invoices. Only the primary contact can edit.</p></CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map(([k, label]) => <Field key={k} label={label} htmlFor={`co-${k}`}><Input id={`co-${k}`} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}
        <div className="sm:col-span-full"><Button onClick={save}>Save company details</Button></div>
      </CardContent>
    </Card>
  );
}

export default function ClientProfilePage() {
  return <ProfileSecurityPage extra={<CompanyCard />} />;
}
