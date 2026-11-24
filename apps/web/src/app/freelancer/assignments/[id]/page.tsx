'use client';

import { useParams } from 'next/navigation';
import { AssignmentView } from '@/components/dashboard/assignment-view';

export default function FreelancerAssignmentPage() {
  const { id } = useParams<{ id: string }>();
  return <AssignmentView id={id} mode="freelancer" />;
}
