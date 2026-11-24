'use client';

import { TicketsListPage } from '@/components/dashboard/shared-pages';
import { useApi, type Paged } from '@/components/dashboard/use-api';

export default function ClientSupportPage() {
  const { data } = useApi<Paged<{ publicId: string; name: string }>>('/projects', { pageSize: 100 });
  return <TicketsListPage base="/client/support" projects={data?.data} />;
}
