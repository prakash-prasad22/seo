'use client';

import { useParams } from 'next/navigation';
import { TicketDetailPage } from '@/components/dashboard/shared-pages';

export default function FreelancerTicketPage() {
  const { id } = useParams<{ id: string }>();
  return <TicketDetailPage id={id} back="/freelancer/support" />;
}
