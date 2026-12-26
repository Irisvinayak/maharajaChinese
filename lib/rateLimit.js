// Simple in-memory sliding-window limiter.
// NOTE: on serverless (Vercel) each instance has its own memory, so this is best-effort protection.
// For strict limits across instances use a shared store (e.g. Upstash Redis).
const hits = global._rateHits || (global._rateHits = new Map());

export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  return { ok: true };
}

export function clientIp(headers) {
  const get = (n) => (typeof headers?.get === "function" ? headers.get(n) : headers?.[n]);
  return (get("x-vercel-forwarded-for") || get("x-real-ip") || get("x-forwarded-for") || "unknown").split(",")[0].trim();
}
