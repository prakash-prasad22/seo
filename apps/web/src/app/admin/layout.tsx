import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/api-server';
import { AdminShell } from './shell';

export const metadata = { title: { default: 'Admin', template: '%s · Admin · The SEO Rush' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/admin');
  if (user.userType === 'CLIENT') redirect('/client/dashboard');
  if (user.userType === 'FREELANCER') redirect('/freelancer/dashboard');
  return <AdminShell user={user}>{children}</AdminShell>;
}
