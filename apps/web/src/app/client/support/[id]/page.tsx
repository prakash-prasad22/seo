'use client';

import { useParams } from 'next/navigation';
import { TicketDetailPage } from '@/components/dashboard/shared-pages';

export default function ClientTicketPage() {
  const { id } = useParams<{ id: string }>();
  return <TicketDetailPage id={id} back="/client/support" />;
}
