'use client';

import { RefreshCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useCan } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/overlays';
import { ApiError, apiPatch, apiPut } from '@/lib/api-client';
import { humanize } from '@/lib/utils';

type Org = Record<string, string | null>;
interface Settings { organization: Org; settings: { key: string; value: unknown; description: string | null }[] }
interface Health { provider: string; status: string; message?: string; latencyMs?: number }

const ORG_FIELDS: [string, string][] = [['name', 'Brand name'], ['legalName', 'Legal entity name'], ['email', 'Email'], ['phone', 'Phone'], ['website', 'Website'], ['addressLine1', 'Address line 1'], ['addressLine2', 'Address line 2'], ['city', 'City'], ['state', 'State'], ['stateCode', 'GST state code'], ['postalCode', 'Postal code'], ['countryCode', 'Country (ISO-2)'], ['gstin', 'GSTIN'], ['pan', 'PAN'], ['defaultCurrency', 'Default currency'], ['timezone', 'Timezone'], ['logoUrl', 'Logo URL']];

export default function SettingsPage() {
  const can = useCan();
  const { data, error, setData } = useApi<Settings>('/admin/settings');
  const health = useApi<Health[]>(can('settings.read', 'integration.manage') ? '/admin/settings/integrations' : null);
  const [org, setOrg] = useState<Org>({});
  useEffect(() => { if (data) setOrg(data.organization); }, [data]);
  if (error) return <ErrorBlock message={error.message} />;
  if (!data) return <LoadingBlock />;
  const manage = can('settings.manage');

  const saveOrg = async () => {
    const body = Object.fromEntries(ORG_FIELDS.map(([k]) => [k, org[k] === '' ? null : org[k]]).filter(([k, v]) => !(k === 'name' && !v)));
    try { const o = await apiPatch<Org>('/admin/settings/organization', body); setData({ ...data, organization: o }); toast.success('Organization saved'); } catch (e) { toast.error(e instanceof ApiError ? `${e.message}${Object.values(e.fieldErrors)[0] ? `: ${Object.values(e.fieldErrors)[0]}` : ''}` : 'Save failed'); }
  };

  return (
    <>
      <PageHeader title="Settings" />
      <Tabs defaultValue="org">
        <TabsList><TabsTrigger value="org">Organization</TabsTrigger><TabsTrigger value="system">Website & system</TabsTrigger><TabsTrigger value="integrations">Integrations</TabsTrigger></TabsList>
        <TabsContent value="org">
          <Card>
            <CardHeader><CardTitle>Business details</CardTitle><p className="text-sm text-muted-foreground">Used on invoices (seller details are frozen into each invoice when issued) and in structured data.</p></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ORG_FIELDS.map(([k, label]) => <Field key={k} label={label} htmlFor={`org-${k}`}><Input id={`org-${k}`} disabled={!manage} value={org[k] ?? ''} onChange={(e) => setOrg({ ...org, [k]: e.target.value })} /></Field>)}
              {manage && <div className="sm:col-span-full"><Button onClick={saveOrg}>Save organization</Button></div>}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="system">
          <div className="space-y-4">
            {data.settings.map((s) => <SettingEditor key={s.key} s={s} writable={manage} />)}
          </div>
        </TabsContent>
        <TabsContent value="integrations">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>Integration health</CardTitle><Button variant="outline" size="sm" onClick={() => health.reload()}><RefreshCcw />Re-check</Button></CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">Credentials are configured through environment variables on the server and are never displayed here. "Awaiting credentials" means the integration is implemented but not yet configured.</p>
              {health.loading && !health.data ? <LoadingBlock /> : (
                <ul className="divide-y divide-border">
                  {(health.data ?? []).map((h) => (
                    <li key={h.provider} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-medium">{humanize(h.provider.replace(/-/g, '_'))}</span>
                      <span className="flex items-center gap-3 text-sm text-muted-foreground">{h.message}{h.latencyMs != null && <span className="tabular-nums">{h.latencyMs}ms</span>}<StatusBadge status={h.status} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

function SettingEditor({ s, writable }: { s: { key: string; value: unknown; description: string | null }; writable: boolean }) {
  const isObj = typeof s.value === 'object' && s.value !== null;
  const [text, setText] = useState(isObj ? JSON.stringify(s.value, null, 2) : String(s.value ?? ''));
  const save = async () => {
    let value: unknown = text;
    if (isObj) { try { value = JSON.parse(text); } catch { return toast.error('Invalid JSON'); } }
    else if (typeof s.value === 'number') value = Number(text);
    try { await apiPut(`/admin/settings/system/${s.key}`, { value }); toast.success('Setting saved'); } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Failed'); }
  };
  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <Field label={s.key} htmlFor={`set-${s.key}`} hint={s.description ?? undefined}>
          {isObj ? <Textarea id={`set-${s.key}`} rows={5} className="font-mono text-xs" disabled={!writable} value={text} onChange={(e) => setText(e.target.value)} /> : <Input id={`set-${s.key}`} disabled={!writable} value={text} onChange={(e) => setText(e.target.value)} />}
        </Field>
        {writable && <Button size="sm" variant="outline" onClick={save}>Save</Button>}
      </CardContent>
    </Card>
  );
}
