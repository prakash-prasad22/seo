import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/api-server';
import { FreelancerShell } from './shell';

export const metadata = { title: { default: 'Freelancer portal', template: '%s · The SEO Rush' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function FreelancerLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login?next=/freelancer/dashboard');
  if (user.userType === 'STAFF') redirect('/admin');
  if (user.userType === 'CLIENT') redirect('/client/dashboard');
  return <FreelancerShell user={user}>{children}</FreelancerShell>;
}
