// Lightweight CORS + rate-limit utilities for Vercel functions

type Res = { setHeader: (k: string, v: string) => void; status: (n: number) => any; end: () => void; json: (b: any) => void };

// Parse ALLOWED_ORIGINS env as a list of exact origins or wildcard suffixes like https://*.vercel.app
export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return false;
  const raw = process.env.ALLOWED_ORIGINS || '';
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.length === 0) return false;
  for (const entry of list) {
    if (entry.includes('*')) {
      // convert https://*.vercel.app to suffix match .vercel.app
      const suffix = entry.replace(/^https?:\/\/*\./, '.').replace('*.', '.');
      if (origin.endsWith(suffix)) return true;
    } else if (origin === entry) {
      return true;
    }
  }
  return false;
}

export function applyCors(res: Res, origin: string | undefined) {
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export function handlePreflight(req: any, res: Res): boolean {
  if (req.method === 'OPTIONS') {
    applyCors(res, req.headers?.origin);
    res.status(204).end();
    return true;
  }
  return false;
}

// Simple in-memory rate limiter (per warm instance). Good enough to protect against rapid toggling.
const ipHits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(req: any, res: Res, limit = 60, windowSec = 300): boolean {
  const xf = (req.headers['x-forwarded-for'] as string) || '';
  const ip = xf.split(',')[0].trim() || 'unknown';
  const now = Date.now();
  const cur = ipHits.get(ip);
  if (!cur || now > cur.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + windowSec * 1000 });
    return true;
  }
  if (cur.count >= limit) {
    const retryAfter = Math.ceil((cur.resetAt - now) / 1000);
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({ error: 'Too Many Requests' });
    return false;
  }
  cur.count += 1;
  return true;
}


