/*
  Diagnostic: Probe Tenzo OAuth scopes for this client.
  Usage: npx tsx scripts/tenzo-scope-check.ts
  Requires TENZO_CLIENT_ID and TENZO_CLIENT_SECRET in env.
*/

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

const TOKEN_URL = 'https://auth.gotenzo.com/o/token/';

const READ_SCOPES = [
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

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v.trim().replace(/^['"]|['"]$/g, '');
}

async function requestToken(scope: string): Promise<{ ok: boolean; status: number; text: string }> {
  const client_id = requireEnv('TENZO_CLIENT_ID');
  const client_secret = requireEnv('TENZO_CLIENT_SECRET');
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id,
      client_secret,
      scope,
    }),
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

async function main() {
  const results: Array<{ scope: string; ok: boolean; status: number; note?: string }> = [];
  for (const s of READ_SCOPES) {
    try {
      const r = await requestToken(s);
      results.push({ scope: s, ok: r.ok, status: r.status, note: r.ok ? 'ok' : r.text.slice(0, 200) });
    } catch (e: any) {
      results.push({ scope: s, ok: false, status: 0, note: String(e?.message || e) });
    }
  }
  const valid = results.filter(r => r.ok).map(r => r.scope);
  const invalid = results.filter(r => !r.ok).map(r => `${r.scope} (${r.status})`);
  console.log('Valid scopes:', valid.join(' '));
  console.log('Invalid scopes:', invalid.join(' '));
}

main().catch(err => {
  console.error('Scope check failed:', err);
  process.exit(1);
});


