'use client';

import { useParams } from 'next/navigation';
import { ProjectView } from '@/components/dashboard/project-view';

export default function AdminProjectPage() {
  const { id } = useParams<{ id: string }>();
  return <ProjectView id={id} mode="admin" />;
}
