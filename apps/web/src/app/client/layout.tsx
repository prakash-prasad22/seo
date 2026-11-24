import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/api-server';
import { ClientShell } from './shell';

export const metadata = { title: { default: 'Client dashboard', template: '%s · The SEO Rush' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/client/dashboard');
  if (user.userType === 'STAFF') redirect('/admin');
  if (user.userType === 'FREELANCER') redirect('/freelancer/dashboard');
  return <ClientShell user={user}>{children}</ClientShell>;
}
