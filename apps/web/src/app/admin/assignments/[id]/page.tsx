'use client';

import { useParams } from 'next/navigation';
import { AssignmentView } from '@/components/dashboard/assignment-view';

export default function AdminAssignmentPage() {
  const { id } = useParams<{ id: string }>();
  return <AssignmentView id={id} mode="admin" />;
}
