/** Small HTTP helper for provider APIs: timeouts, bounded retries for safe requests, rate-limit aware. */
export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
  }
}

export async function providerFetch<T>(
  provider: string,
  url: string,
  init: RequestInit & { retry?: boolean; timeoutMs?: number },
): Promise<T> {
  const attempts = init.retry ? 3 : 1;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(init.timeoutMs ?? 15_000) });
      const text = await res.text();
      const body = text ? safeJson(text) : undefined;
      if (res.ok) return body as T;
      const retryable = res.status === 429 || res.status >= 500;
      lastErr = new ProviderError(provider, res.status, `${provider} API error ${res.status}`, body);
      if (!retryable || i === attempts - 1) throw lastErr;
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      await sleep(Math.max(retryAfter * 1000, 500 * 2 ** i));
    } catch (e) {
      lastErr = e;
      if (e instanceof ProviderError && !(e.status === 429 || e.status >= 500)) throw e;
      if (i === attempts - 1) throw e;
      await sleep(500 * 2 ** i);
    }
  }
  throw lastErr;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
function safeJson(t: string) {
  try {
    return JSON.parse(t);
  } catch {
    return t;
  }
}
