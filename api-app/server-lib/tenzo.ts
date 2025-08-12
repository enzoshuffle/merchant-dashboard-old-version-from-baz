import { readTokens, writeTokens } from './supabaseStore';

const TENZO_BASE = 'https://api.gotenzo.com/v1';
const TENZO_TOKEN_URL = 'https://api.gotenzo.com/oauth/token';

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

export function buildAuthorizeUrl(): string {
  const clientId = getEnvTrimmed('TENZO_CLIENT_ID');
  const redirectUri = getEnvTrimmed('TENZO_REDIRECT_URI');
  const scope = (process.env.TENZO_SCOPES || '').trim().replace(/^['"]|['"]$/g, '');
  const state = Math.random().toString(36).slice(2);
  const url = new URL('https://api.gotenzo.com/oauth/authorize');
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  if (scope) url.searchParams.set('scope', scope);
  url.searchParams.set('state', state);
  return url.toString();
}

export async function exchangeCodeForTokens(code: string): Promise<void> {
  const clientId = getEnvTrimmed('TENZO_CLIENT_ID');
  const clientSecret = getEnvTrimmed('TENZO_CLIENT_SECRET');
  const redirectUri = getEnvTrimmed('TENZO_REDIRECT_URI');

  const response = await fetch(TENZO_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Token exchange failed: ${response.status} ${response.statusText} - ${text}`);
  }

  const data = await response.json();
  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();
  await writeTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: expiresAt,
    scope: data.scope,
  });
}

export async function getValidAccessToken(): Promise<string> {
  const tokens = await readTokens();
  if (!tokens) throw new Error('No Tenzo tokens stored. Run OAuth first.');
  const expiresMs = new Date(tokens.expires_at).getTime();
  if (Date.now() < expiresMs - 60_000) return tokens.access_token;
  return refreshAccessToken(tokens.refresh_token);
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const clientId = getEnvTrimmed('TENZO_CLIENT_ID');
  const clientSecret = getEnvTrimmed('TENZO_CLIENT_SECRET');
  const response = await fetch(TENZO_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Refresh failed: ${response.status} ${response.statusText} - ${text}`);
  }

  const data = await response.json();
  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();
  await writeTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    expires_at: expiresAt,
    scope: data.scope,
  });
  return data.access_token;
}

export async function tenzoGet(path: string, params?: Record<string, string | number | undefined>) {
  const token = await getValidAccessToken();
  const url = new URL(`${TENZO_BASE}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Tenzo GET ${path} failed: ${res.status} ${res.statusText} - ${text}`);
  }
  return res.json();
}



