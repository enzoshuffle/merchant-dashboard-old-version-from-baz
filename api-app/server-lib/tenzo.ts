import { readTokens, writeTokens } from './supabaseStore';

const TENZO_BASE = 'https://api.gotenzo.com';
// Client Credentials token endpoint per Tenzo docs
const TENZO_TOKEN_URL = 'https://auth.gotenzo.com/o/token/';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

function getEnvTrimmed(name: string): string {
  // Read, trim whitespace/newlines, and strip optional surrounding quotes
  const raw = requireEnv(name).trim();
  const withoutQuotes = raw.replace(/^['"]|['"]$/g, '');
  return withoutQuotes;
}

// Authorization Code flow not required; keeping stub for reference
export function buildAuthorizeUrl(): string {
  throw new Error('Authorization Code flow is not used. This integration uses Client Credentials.');
}

// ------------------ Client Credentials Flow ------------------
let cachedAccessToken: string | null = null;
let cachedExpiryMs: number | null = null;

// Exhaustive read scopes we may need. We'll dynamically down-scope to the set your client supports.
const EXHAUSTIVE_READ_SCOPES = [
  'tenzo/area:read',
  'tenzo/location:read',
  'tenzo/sales:read',
  'tenzo/sales/day:read',
  'tenzo/sales/day/location:read',
  'tenzo/sales/day/area:read',
  'tenzo/sales/product:read',
  'tenzo/sales/product/category:read',
  'tenzo/sales/product/item:read',
  'tenzo/sales/product/location:read',
  'tenzo/sales/product/area:read',
  'tenzo/sales/order:read',
  'tenzo/sales/order/location:read',
  'tenzo/sales/order/area:read',
  'tenzo/sales/time_of_day:read',
  'tenzo/sales/time_of_day/location:read',
  'tenzo/sales/time_of_day/area:read',
  'tenzo/forecast:read',
  'tenzo/forecast/day/location:read',
  'tenzo/forecast/time_of_day/location:read',
  'tenzo/forecast/product/location:read',
  'tenzo/schedule/calendar:read',
  'tenzo/schedule/event:read',
];

async function requestTokenForScope(scope: string): Promise<Response> {
  const clientId = getEnvTrimmed('TENZO_CLIENT_ID');
  const clientSecret = getEnvTrimmed('TENZO_CLIENT_SECRET');
  return fetch(TENZO_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
      scope,
    }),
  });
}

async function discoverValidScopes(candidates: string[]): Promise<string[]> {
  const valid: string[] = [];
  for (const s of candidates) {
    try {
      const res = await requestTokenForScope(s);
      if (res.ok) valid.push(s);
    } catch {
      // ignore network errors for discovery
    }
  }
  return valid;
}

async function fetchClientCredentialsToken(): Promise<{ access_token: string; expires_in: number; scope?: string }> {
  const clientId = getEnvTrimmed('TENZO_CLIENT_ID');
  const clientSecret = getEnvTrimmed('TENZO_CLIENT_SECRET');
  // Prefer env override; else request exhaustive read list and down-scope on invalid_scope
  const requestedScopes = (process.env.TENZO_SCOPES || EXHAUSTIVE_READ_SCOPES.join(' ')).trim();
  let response = await requestTokenForScope(requestedScopes);
  if (!response.ok) {
    const text = await response.text();
    if (text.includes('invalid_scope') && !process.env.TENZO_SCOPES) {
      // Discover valid scopes by probing individually, then re-request with the union
      const valid = await discoverValidScopes(EXHAUSTIVE_READ_SCOPES);
      if (valid.length === 0) throw new Error(`Client credentials token failed: invalid_scope and none of the exhaustive read scopes are valid.`);
      const combined = valid.join(' ');
      console.log(`[Tenzo] Discovered valid scopes: ${combined}`);
      response = await requestTokenForScope(combined);
      if (!response.ok) {
        const t2 = await response.text();
        throw new Error(`Client credentials token (discovered) failed: ${response.status} ${response.statusText} - ${t2}`);
      }
    } else {
      throw new Error(`Client credentials token failed: ${response.status} ${response.statusText} - ${text}`);
    }
  }
  return response.json();
}

export async function getValidAccessToken(): Promise<string> {
  // Use in-memory cache for client credentials tokens
  if (cachedAccessToken && cachedExpiryMs && Date.now() < cachedExpiryMs - 60_000) {
    return cachedAccessToken;
  }

  const token = await fetchClientCredentialsToken();
  cachedAccessToken = token.access_token;
  cachedExpiryMs = Date.now() + token.expires_in * 1000;

  // Validate granted scopes cover requested scopes
  try {
    const requested = (process.env.TENZO_SCOPES || EXHAUSTIVE_READ_SCOPES.join(' ')).trim().split(/\s+/);
    const granted = (token.scope || '').trim().split(/\s+/);
    const missing = requested.filter((s) => s && !granted.includes(s));
    // Log a one-liner showing requested vs granted
    console.log(`[Tenzo] Requested scopes: ${requested.join(' ')}`);
    console.log(`[Tenzo] Granted scopes:   ${granted.join(' ')}`);
    if (missing.length > 0) {
      throw new Error(`Tenzo token missing required scopes: ${missing.join(', ')}. Granted: ${granted.join(' ')}`);
    }
  } catch (e) {
    // Surface scope issues clearly
    throw e;
  }

  // Persist last-good token metadata if desired (optional)
  try {
    await writeTokens({
      access_token: cachedAccessToken,
      refresh_token: '',
      expires_at: new Date(cachedExpiryMs).toISOString(),
      scope: token.scope,
    });
  } catch {
    // non-fatal; persistence is optional for client credentials
  }

  return cachedAccessToken;
}

export async function refreshAccessToken(_refreshToken: string): Promise<string> {
  // For client credentials, just fetch a new token
  const token = await fetchClientCredentialsToken();
  cachedAccessToken = token.access_token;
  cachedExpiryMs = Date.now() + token.expires_in * 1000;
  return cachedAccessToken;
}

export async function tenzoGet(
  path: string,
  params?: Record<string, string | number | (string | number)[] | undefined>
) {
  const token = await getValidAccessToken();
  // Build URL faithfully from spec base + path
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${TENZO_BASE}${normalizedPath}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      if (Array.isArray(v)) {
        for (const vi of v) url.searchParams.append(k, String(vi));
      } else {
        url.searchParams.set(k, String(v));
      }
    }
  }
  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const contentType = res.headers.get('content-type') || '';
    const body = contentType.includes('application/json') ? JSON.stringify(await res.json()) : await res.text();
    throw new Error(`Tenzo GET ${normalizedPath} failed: ${res.status} ${res.statusText} - ${body}`);
  }
  return res.json();
}



