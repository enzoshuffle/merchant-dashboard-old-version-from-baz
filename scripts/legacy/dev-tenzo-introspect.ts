#!/usr/bin/env tsx

import dotenv from 'dotenv';
// Prefer .env.local, then fallback to .env (same as run-request.ts)
dotenv.config({ path: '.env.local' });
dotenv.config();

import { fetchLocations } from '../api-app/server-lib/tenzoTools';
import { tenzoGet } from '../api-app/server-lib/tenzoApi';

function toYmd(d: Date): string { return d.toISOString().slice(0,10); }

async function main() {
  const merchantId = process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o';
  const end = new Date();
  const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  const startUtc = new Date(endUtc);
  startUtc.setUTCDate(endUtc.getUTCDate() - 30);
  const start365 = new Date(endUtc);
  start365.setUTCFullYear(endUtc.getUTCFullYear() - 1);

  console.log('--- Locations (first 20) ---');
  let locations: any[] = [];
  try {
    const locRaw: any = await tenzoGet('/public/v1/general/locations/', { page_size: 50 });
    locations = Array.isArray(locRaw) ? locRaw : (locRaw?.results || []);
  } catch (e) {
    console.error('locations error:', (e as Error).message);
  }
  locations.slice(0, 20).forEach((loc: any, i: number) => {
    const id = loc.id ?? loc.location_id ?? loc.uuid ?? loc.code;
    const name = loc.name ?? loc.display_name ?? loc.title ?? loc.label ?? loc.location_name;
    console.log(`${i + 1}. id=${String(id)} name=${String(name)} keys=[${Object.keys(loc).slice(0,12).join(', ')}...]`);
  });
  console.log(`Total locations: ${locations.length}`);

  const locationIds = locations.map((l: any) => String(l.id ?? l.location_id)).filter(Boolean);

  console.log(`\n--- Per-location revenue_center totals (last 30 days ${toYmd(startUtc)} → ${toYmd(endUtc)}) ---`);
  for (const locId of locationIds) {
    try {
      const rcRaw: any = await tenzoGet('/public/v1/sales/revenue_center/', { date_from: toYmd(startUtc), date_to: toYmd(endUtc), page_size: 200, location_id: [locId] } as any);
      const rows = Array.isArray(rcRaw) ? rcRaw : (rcRaw?.results || []);
      const total = rows.reduce((a: number, r: any) => a + Number(r.paid_sales_with_tax || 0) + Number(r.included_service_charge_with_tax || 0) + Number(r.promos_with_tax || 0) + Number(r.comps_with_tax || 0), 0);
      console.log(`loc ${locId}: rows=${rows.length} total=${total.toFixed(2)}`);
    } catch (e) {
      console.log(`loc ${locId}: error ${(e as Error).message}`);
    }
  }

  console.log(`\n--- Per-location sales/day totals (last 30 days ${toYmd(startUtc)} → ${toYmd(endUtc)}) ---`);
  for (const locId of locationIds) {
    try {
      const dayRaw: any = await tenzoGet('/public/v1/sales/day/', { date_from: toYmd(startUtc), date_to: toYmd(endUtc), page_size: 200, location_id: [locId] } as any);
      const rows = Array.isArray(dayRaw) ? dayRaw : (dayRaw?.results || []);
      const total = rows.reduce((a: number, r: any) => a + Number(r.paid_sales_with_tax || 0) + Number(r.included_service_charge_with_tax || 0) + Number(r.promos_with_tax || 0) + Number(r.comps_with_tax || 0), 0);
      console.log(`loc ${locId}: rows=${rows.length} total=${total.toFixed(2)}`);
    } catch (e) {
      console.log(`loc ${locId}: error ${(e as Error).message}`);
    }
  }

  console.log(`\n--- Distinct location_id in unfiltered revenue_center (last 365 days ${toYmd(start365)} → ${toYmd(endUtc)}) ---`);
  try {
    const first: any = await tenzoGet('/public/v1/sales/revenue_center/', { date_from: toYmd(start365), date_to: toYmd(endUtc), page_size: 500 } as any);
    const firstRows = Array.isArray(first) ? first : (first?.results || []);
    const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
    const pages = Math.max(1, Math.ceil(count / 500));
    let all: any[] = [...firstRows];
    for (let p = 2; p <= pages; p++) {
      const pageRes: any = await tenzoGet('/public/v1/sales/revenue_center/', { date_from: toYmd(start365), date_to: toYmd(endUtc), page_size: 500, page: p } as any);
      const pr = Array.isArray(pageRes) ? pageRes : (pageRes?.results || []);
      all = all.concat(pr);
    }
    const uniq = new Set(all.map(r => String((r as any).location_id)));
    console.log(`unique location_id count=${uniq.size}`);
    console.log(Array.from(uniq).slice(0, 20).join(', '));
  } catch (e) {
    console.log('unfiltered revenue_center error:', (e as Error).message);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
