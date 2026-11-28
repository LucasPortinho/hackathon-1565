// Cliente HTTP das fontes públicas: timeout curto e cache em memória por instância.
export interface HttpResult { ok: boolean; data?: unknown; status: number; ms: number; from: "rede" | "cache" }
export interface HttpClient { getJson(url: string, opts?: { timeoutMs?: number; ttlMs?: number }): Promise<HttpResult> }

export function createHttpClient(fetchImpl: typeof fetch = fetch): HttpClient {
  const cache = new Map<string, { until: number; data: unknown }>();
  return {
    async getJson(url, { timeoutMs = 3000, ttlMs = 0 } = {}) {
      const hit = cache.get(url);
      if (hit && hit.until > Date.now()) return { ok: true, data: hit.data, status: 200, ms: 0, from: "cache" };
      const started = Date.now();
      try {
        const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json", "user-agent": "emprio-assistente" } });
        if (!res.ok) return { ok: false, status: res.status, ms: Date.now() - started, from: "rede" };
        const data = await res.json();
        if (ttlMs > 0) cache.set(url, { until: Date.now() + ttlMs, data });
        return { ok: true, data, status: res.status, ms: Date.now() - started, from: "rede" };
      } catch {
        return { ok: false, status: 0, ms: Date.now() - started, from: "rede" };
      }
    },
  };
}
