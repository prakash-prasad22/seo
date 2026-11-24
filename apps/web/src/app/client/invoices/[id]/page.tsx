'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { InvoiceView } from '@/components/dashboard/invoice-view';

export default function ClientInvoicePage() {
  const { id } = useParams<{ id: string }>();
  return <Suspense><InvoiceView id={id} mode="client" /></Suspense>;
}
