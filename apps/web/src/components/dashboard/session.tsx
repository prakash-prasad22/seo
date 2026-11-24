'use client';

import type { PermissionKey, SessionUser } from '@tsr/shared';
import { createContext, useContext } from 'react';

const SessionContext = createContext<SessionUser | null>(null);

export function SessionProvider({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const u = useContext(SessionContext);
  if (!u) throw new Error('useSession outside SessionProvider');
  return u;
}

/** UI-only permission check (the API enforces the real rule). */
export function useCan() {
  const u = useSession();
  return (...perms: PermissionKey[]) => perms.some((p) => u.permissions.includes(p));
}
