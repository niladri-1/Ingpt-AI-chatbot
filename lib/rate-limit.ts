const WINDOW_MS = 60_000;
const PER_CLIENT_MAX = 12;
const MAX_TRACKED_KEYS = 5000;
const GLOBAL_MAX = Number(process.env.RATE_LIMIT_GLOBAL) || 30;

const hits = new Map<string, number[]>();
let globalHits: number[] = [];

export function getClientKey(headers: Headers): string | null {
  if (process.env.TRUST_PROXY !== '1' && !process.env.VERCEL) return null;
  const forwarded = headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  return forwarded || headers.get('x-real-ip') || null;
}

function retryAfter(times: number[], now: number): number {
  return Math.max(1, Math.ceil((times[0] + WINDOW_MS - now) / 1000));
}

export function checkRateLimit(key: string | null): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  globalHits = globalHits.filter((t) => now - t < WINDOW_MS);
  if (globalHits.length >= GLOBAL_MAX) {
    return { ok: false, retryAfter: retryAfter(globalHits, now) };
  }

  if (key !== null) {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= PER_CLIENT_MAX) {
      return { ok: false, retryAfter: retryAfter(recent, now) };
    }
    recent.push(now);
    hits.delete(key);
    hits.set(key, recent);
    if (hits.size > MAX_TRACKED_KEYS) {
      const oldest = hits.keys().next().value;
      if (oldest !== undefined) hits.delete(oldest);
    }
  }

  globalHits.push(now);
  return { ok: true, retryAfter: 0 };
}
