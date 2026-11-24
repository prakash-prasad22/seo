import { CheckCircle2 } from 'lucide-react';
import { Logo } from '@/components/site/header';
import { ThemeToggle } from '@/components/site/theme-toggle';

export const metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="dark animated-gradient relative hidden overflow-hidden p-12 text-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="glow-orb pointer-events-none absolute -bottom-20 -left-20 size-96 rounded-full bg-primary/40" aria-hidden />
        <div className="relative"><Logo light /></div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-extrabold text-white">One dashboard for every project, report and invoice.</h2>
          <ul className="mt-8 space-y-3 text-slate-300">
            {['Track tasks, milestones and progress in real time', 'Download SEO, ads and audit reports', 'Message your project team securely', 'Pay invoices online in INR, USD, GBP or AED'].map((t) => (
              <li key={t} className="flex gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-slate-500">© {new Date().getFullYear()} The SEO Rush</p>
      </aside>
      <main id="main" className="flex flex-col px-4 py-8 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <span className="lg:hidden"><Logo /></span>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
