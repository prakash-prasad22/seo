'use client';

import { useApi, type Paged } from './use-api';

/** Option lists for admin dialogs. */
export function useStaffOptions(enabled = true) {
  const { data } = useApi<{ publicId: string; fullName: string; email: string }[]>(enabled ? '/admin/users/staff-options' : null);
  return (data ?? []).map((u) => ({ value: u.publicId, label: u.fullName }));
}

export function useClientOptions() {
  const { data } = useApi<Paged<{ publicId: string; companyName: string }>>('/admin/clients', { pageSize: 100, sort: 'companyName', order: 'asc' });
  return (data?.data ?? []).map((c) => ({ value: c.publicId, label: c.companyName }));
}

export function useProjectOptions(clientId?: string) {
  const { data } = useApi<Paged<{ publicId: string; name: string; code: string }>>('/projects', { pageSize: 100, clientId });
  return (data?.data ?? []).map((p) => ({ value: p.publicId, label: `${p.name} (${p.code})` }));
}

export function useFreelancerOptions(enabled = true) {
  const { data } = useApi<Paged<{ publicId: string; userPublicId?: string; user: { publicId?: string; fullName: string } }>>(enabled ? '/admin/freelancers' : null, { pageSize: 100, approvalStatus: 'APPROVED' });
  return (data?.data ?? []).map((f) => ({ value: f.publicId, userId: f.user.publicId ?? '', label: f.user.fullName }));
}

export const CURRENCY_OPTIONS = ['INR', 'USD', 'GBP', 'AED', 'EUR', 'AUD', 'CAD', 'SGD'].map((c) => ({ value: c, label: c }));
