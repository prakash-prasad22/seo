'use client';

import type { ApiErrorBody } from '@tsr/shared';

/** Browser-side API client (same-origin /api/v1, cookie auth + double-submit CSRF). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
  /** Field errors from VALIDATION_FAILED responses, keyed by path. */
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    return Object.fromEntries((this.details as { path: string; message: string }[]).map((d) => [d.path, d.message]));
  }
}

function readCookie(name: string) {
  if (typeof document === 'undefined') return undefined;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

let csrfPromise: Promise<string> | null = null;
async function csrfToken() {
  const existing = readCookie('tsr_csrf');
  if (existing) return existing;
  csrfPromise ??= fetch('/api/v1/auth/csrf', { credentials: 'same-origin' })
    .then((r) => r.json())
    .then((j: { csrfToken: string }) => j.csrfToken)
    .finally(() => (csrfPromise = null));
  return csrfPromise;
}

type Options = { body?: unknown; headers?: Record<string, string>; query?: Record<string, unknown> };

export async function api<T = unknown>(method: string, path: string, opts: Options = {}): Promise<T> {
  const qs = opts.query
    ? '?' +
      new URLSearchParams(
        Object.entries(opts.query)
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : '';
  const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers ?? {}) };
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF-Token'] = await csrfToken();

  const res = await fetch(`/api/v1${path}${qs}`, {
    method,
    headers,
    credentials: 'same-origin',
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
  });
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get('content-type') ?? '';
  const data = ct.includes('application/json') ? await res.json() : await res.blob();
  if (!res.ok) {
    const err = (data as ApiErrorBody).error ?? { code: 'ERROR', message: res.statusText };
    if (res.status === 403 && err.code?.startsWith('CSRF')) document.cookie = 'tsr_csrf=; Max-Age=0; path=/';
    throw new ApiError(res.status, err.code, err.message, err.details);
  }
  return data as T;
}

export const apiGet = <T>(path: string, query?: Record<string, unknown>) => api<T>('GET', path, { query });
export const apiPost = <T>(path: string, body?: unknown) => api<T>('POST', path, { body: body ?? {} });
export const apiPatch = <T>(path: string, body: unknown) => api<T>('PATCH', path, { body });
export const apiPut = <T>(path: string, body: unknown) => api<T>('PUT', path, { body });
export const apiDelete = <T>(path: string) => api<T>('DELETE', path);

export async function uploadFile(file: File, query: { category: string; projectId?: string; clientId?: string }) {
  const fd = new FormData();
  fd.append('file', file);
  return api<{ id: string; name: string; url: string | null; size: number; mimeType: string }>('POST', '/files/upload', { body: fd, query });
}

export async function downloadFile(fileId: string) {
  const { url } = await apiGet<{ url: string }>(`/files/${fileId}/download`);
  window.open(url, '_blank', 'noopener');
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
