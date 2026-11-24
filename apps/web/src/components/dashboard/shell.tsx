'use client';

import type { PermissionKey, SessionUser } from '@tsr/shared';
import { Bell, ChevronRight, LogOut, Menu, Moon, Sun, User, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '@/components/site/header';
import { Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger } from '@/components/ui/overlays';
import { apiGet, apiPost } from '@/lib/api-client';
import { cn, initials } from '@/lib/utils';
import { SessionProvider } from './session';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  perms?: PermissionKey[];
  exact?: boolean;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

const THEME_KEY = 'tsr-dashboard-theme';

export function DashboardShell({ user, nav, base, defaultDark, profileHref, notificationsHref, banner, children }: {
  user: SessionUser;
  nav: NavGroup[];
  base: string;
  defaultDark?: boolean;
  profileHref: string;
  notificationsHref: string;
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  const [dark, setDark] = useState(!!defaultDark);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${THEME_KEY}:${base}`);
      if (saved) setDark(saved === 'dark');
    } catch {
      /* storage unavailable */
    }
  }, [base]);
  useEffect(() => setMobile(false), [pathname]);
  useEffect(() => {
    let alive = true;
    const tick = () => apiGet<{ count: number }>('/notifications/unread-count').then((r) => alive && setUnread(r.count)).catch(() => undefined);
    tick();
    const t = setInterval(tick, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const toggleTheme = () => {
    setDark((d) => {
      try {
        localStorage.setItem(`${THEME_KEY}:${base}`, d ? 'light' : 'dark');
      } catch {
        /* ignore */
      }
      return !d;
    });
  };

  const logout = async () => {
    await apiPost('/auth/logout').catch(() => undefined);
    router.replace('/login');
    router.refresh();
  };

  const visible = nav
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.perms || i.perms.some((p) => user.permissions.includes(p))) }))
    .filter((g) => g.items.length);
  const isActive = (i: NavItem) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`));

  const sidebar = (
    <nav aria-label="Dashboard" className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5"><Logo /></div>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        {visible.map((g, gi) => (
          <div key={gi}>
            {g.label && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>}
            <ul className="space-y-0.5">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} aria-current={isActive(i) ? 'page' : undefined} className={cn('group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive(i) ? 'bg-primary/12 text-primary-strong' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                    <i.icon className={cn('size-4 shrink-0 transition-transform group-hover:scale-110', isActive(i) && 'text-primary')} />
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );

  return (
    <SessionProvider user={user}>
      <div className={cn(dark && 'dark')}>
        <div className="flex min-h-screen bg-background text-foreground">
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-border bg-card/40 lg:block">{sidebar}</aside>
          {mobile && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
              <div className="absolute inset-0 bg-navy-950/60" onClick={() => setMobile(false)} />
              <aside className="absolute inset-y-0 left-0 w-72 border-r border-border bg-background shadow-2xl">
                <button className="absolute right-3 top-4 rounded-md p-1.5 hover:bg-muted" onClick={() => setMobile(false)} aria-label="Close navigation"><X className="size-5" /></button>
                {sidebar}
              </aside>
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
              <button className="rounded-lg p-2 hover:bg-muted lg:hidden" onClick={() => setMobile(true)} aria-label="Open navigation"><Menu className="size-5" /></button>
              <Breadcrumb pathname={pathname} base={base} />
              <div className="flex items-center gap-1.5">
                <button onClick={toggleTheme} className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={dark ? 'Light mode' : 'Dark mode'}>{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
                <Link href={notificationsHref} className="relative rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}>
                  <Bell className="size-4" />
                  {unread > 0 && <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
                </Link>
                <Dropdown>
                  <DropdownTrigger className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-muted" aria-label="Account menu">
                    <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-xs font-bold text-primary-strong">
                      {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="size-full object-cover" /> : initials(user.fullName)}
                    </span>
                    <span className="hidden max-w-32 truncate text-sm font-medium sm:block">{user.fullName}</span>
                  </DropdownTrigger>
                  <DropdownContent className={cn(dark && 'dark')}>
                    <div className="px-2.5 py-2">
                      <p className="text-sm font-semibold">{user.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      <p className="mt-1 text-[11px] uppercase tracking-wide text-primary-strong">{user.roles.join(', ').replace(/_/g, ' ')}</p>
                    </div>
                    <DropdownSeparator />
                    <DropdownItem asChild><Link href={profileHref}><User className="size-4" />Profile & security</Link></DropdownItem>
                    <DropdownItem asChild><Link href="/">Visit website</Link></DropdownItem>
                    <DropdownSeparator />
                    <DropdownItem onSelect={logout} className="text-danger"><LogOut className="size-4" />Sign out</DropdownItem>
                  </DropdownContent>
                </Dropdown>
              </div>
            </header>
            {banner}
            <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:py-8">{children}</main>
          </div>
        </div>
      </div>
    </SessionProvider>
  );
}

function Breadcrumb({ pathname, base }: { pathname: string; base: string }) {
  const parts = pathname.replace(base, '').split('/').filter(Boolean);
  return (
    <ol className="hidden min-w-0 flex-1 items-center gap-1 truncate text-sm text-muted-foreground md:flex" aria-label="Breadcrumb">
      <li><Link href={base} className="hover:text-foreground">Dashboard</Link></li>
      {parts.map((p, i) => (
        <li key={i} className="flex min-w-0 items-center gap-1">
          <ChevronRight className="size-3.5 shrink-0" />
          <span className={cn('truncate capitalize', i === parts.length - 1 && 'text-foreground')}>{/^[0-9a-f-]{20,}$/.test(p) ? 'Details' : p.replace(/-/g, ' ')}</span>
        </li>
      ))}
    </ol>
  );
}
