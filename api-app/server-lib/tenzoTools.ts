import { z } from 'zod';
import { tenzoGet } from './tenzoApi';

// Shared helpers
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const SalesDayParams = z.object({
  merchantId: z.string().min(1), // reserved for future scoping/mapping
  date_from: isoDate,
  date_to: isoDate,
  locationIds: z.array(z.string()).optional(),
});

const TimeOfDayParams = z.object({
  merchantId: z.string().min(1),
  date: isoDate,
  locationIds: z.array(z.string()).optional(),
});

const LocationsParams = z.object({
  merchantId: z.string().min(1),
});
const AreasParams = z.object({
  merchantId: z.string().min(1),
});

const ProductItemParams = z.object({
  merchantId: z.string().min(1),
  date_from: isoDate,
  date_to: isoDate,
  locationIds: z.array(z.string()).optional(),
  product_category_id: z.array(z.string()).optional(),
  product_category_name: z.array(z.string()).optional(),
  product_item_id: z.array(z.string()).optional(),
  product_item_name: z.array(z.string()).optional(),
  transaction_type: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(5000).optional(),
});

export type SalesDayRow = {
  date_of_business: string;
  number_transactions?: number;
  paid_sales_with_tax?: number;
  included_service_charge_with_tax?: number;
  promos_with_tax?: number;
  comps_with_tax?: number;
  location_id?: number | string;
};

export async function fetchSalesDay(paramsInput: z.infer<typeof SalesDayParams>): Promise<SalesDayRow[]> {
  const params = SalesDayParams.parse(paramsInput);
  const query: Record<string, string | number | string[]> = {
    date_from: params.date_from,
    date_to: params.date_to,
    page_size: 500,
  };
  if (params.locationIds && params.locationIds.length > 0) {
    (query as any).location_id = params.locationIds;
  }
  const first = await tenzoGet('/public/v1/sales/day/', query);
  const firstRows = Array.isArray(first) ? first : first?.results || [];
  const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
  const pages = Math.max(1, Math.ceil(count / 500));
  let allRows: any[] = [...firstRows];
  for (let p = 2; p <= pages; p++) {
    const pageRes = await tenzoGet('/public/v1/sales/day/', { ...query, page: p });
    const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
    allRows = allRows.concat(pr);
  }
  return allRows as SalesDayRow[];
}

export async function fetchTimeOfDay(paramsInput: z.infer<typeof TimeOfDayParams>): Promise<any[]> {
  const params = TimeOfDayParams.parse(paramsInput);
  const query: Record<string, string | number | string[]> = {
    date: params.date,
    page_size: 500,
  };
  if (params.locationIds && params.locationIds.length > 0) {
    (query as any).location_id = params.locationIds;
  }
  const first = await tenzoGet('/public/v1/sales/time_of_day/', query);
  const firstRows = Array.isArray(first) ? first : first?.results || [];
  const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
  const pages = Math.max(1, Math.ceil(count / 500));
  let allRows: any[] = [...firstRows];
  for (let p = 2; p <= pages; p++) {
    const pageRes = await tenzoGet('/public/v1/sales/time_of_day/', { ...query, page: p });
    const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
    allRows = allRows.concat(pr);
  }
  return allRows;
}

export async function fetchLocations(_paramsInput: z.infer<typeof LocationsParams>): Promise<any[]> {
  try {
    // Use general/locations per OpenAPI spec
    const first = await tenzoGet('/public/v1/general/locations/', { page_size: 500 });
    const firstRows = Array.isArray(first) ? first : first?.results || [];
    const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
    const pages = Math.max(1, Math.ceil(count / 500));
    let allRows: any[] = [...firstRows];
    for (let p = 2; p <= pages; p++) {
      const pageRes = await tenzoGet('/public/v1/general/locations/', { page: p, page_size: 500 });
      const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
      allRows = allRows.concat(pr);
    }
    return allRows;
  } catch {
    return [];
  }
}

export async function fetchAreas(_paramsInput: z.infer<typeof AreasParams>): Promise<any[]> {
  try {
    const first = await tenzoGet('/public/v1/general/areas/', { page_size: 500 });
    const firstRows = Array.isArray(first) ? first : first?.results || [];
    const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
    const pages = Math.max(1, Math.ceil(count / 500));
    let allRows: any[] = [...firstRows];
    for (let p = 2; p <= pages; p++) {
      const pageRes = await tenzoGet('/public/v1/general/areas/', { page: p, page_size: 500 });
      const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
      allRows = allRows.concat(pr);
    }
    return allRows;
  } catch {
    return [];
  }
}

export async function fetchSalesProductItem(paramsInput: z.infer<typeof ProductItemParams>): Promise<any[]> {
  const params = ProductItemParams.parse(paramsInput);
  const query: Record<string, string | number | string[]> = {
    date_from: params.date_from,
    date_to: params.date_to,
    page_size: 500,
  };
  const attach = (key: string, arr?: string[]) => {
    if (arr && arr.length > 0) (query as any)[key] = arr;
  };
  attach('location_id', params.locationIds);
  attach('product_category_id', params.product_category_id);
  attach('product_category_name', params.product_category_name);
  attach('product_item_id', params.product_item_id);
  attach('product_item_name', params.product_item_name);
  attach('transaction_type', params.transaction_type);

  const first = await tenzoGet('/public/v1/sales/product_item/', query);
  const firstRows = Array.isArray(first) ? first : first?.results || [];
  const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
  const pages = Math.max(1, Math.ceil(count / 500));
  let allRows: any[] = [...firstRows];
  for (let p = 2; p <= pages; p++) {
    const pageRes = await tenzoGet('/public/v1/sales/product_item/', { ...query, page: p });
    const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
    allRows = allRows.concat(pr);
    if (params.limit && allRows.length >= params.limit) break;
  }
  if (params.limit && allRows.length > params.limit) {
    allRows.length = params.limit;
  }
  return allRows;
}

// Simple aggregations
export function sumTickets(rows: Array<{ number_transactions?: number }>): number {
  return rows.reduce((acc, r) => acc + Number(r.number_transactions ?? 0), 0);
}

export function sumRevenue(rows: Array<{
  paid_sales_with_tax?: number;
  included_service_charge_with_tax?: number;
  promos_with_tax?: number;
  comps_with_tax?: number;
}>): number {
  return rows.reduce((acc, r) =>
    acc +
    Number(r.paid_sales_with_tax ?? 0) +
    Number(r.included_service_charge_with_tax ?? 0) +
    Number(r.promos_with_tax ?? 0) +
    Number(r.comps_with_tax ?? 0),
    0
  );
}

export function computeATV(totalRevenue: number, totalTickets: number): number {
  return totalTickets > 0 ? totalRevenue / totalTickets : 0;
}

export function sumRevenueByKey<T extends Record<string, any>>(
  rows: T[],
  keySelector: (row: T) => string,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = keySelector(r);
    const rev =
      Number(r.paid_sales_with_tax ?? 0) +
      Number(r.included_service_charge_with_tax ?? 0) +
      Number(r.promos_with_tax ?? 0) +
      Number(r.comps_with_tax ?? 0);
    map.set(k, (map.get(k) || 0) + rev);
  }
  return map;
}

export function topN<K>(
  entries: Iterable<[K, number]>,
  limit: number,
): Array<{ key: K; value: number }> {
  const arr: Array<{ key: K; value: number }> = [];
  for (const [key, value] of entries) arr.push({ key, value });
  arr.sort((a, b) => b.value - a.value);
  return arr.slice(0, Math.max(0, limit));
}

export async function fetchOrderTypes(paramsInput: z.infer<typeof SalesDayParams>): Promise<any[]> {
  const params = SalesDayParams.parse(paramsInput);
  const query: Record<string, string | number | string[]> = {
    date_from: params.date_from,
    date_to: params.date_to,
    page_size: 500,
  };
  if (params.locationIds && params.locationIds.length > 0) {
    (query as any).location_id = params.locationIds;
  }
  
  try {
    const res = await tenzoGet('/public/v1/sales/order_type/', query);
    const rows = Array.isArray(res) ? res : res?.results || [];
    return rows;
  } catch {
    return [];
  }
}

export async function fetchRevenueCenters(paramsInput: z.infer<typeof SalesDayParams>): Promise<any[]> {
  const params = SalesDayParams.parse(paramsInput);
  const query: Record<string, string | number | string[]> = {
    date_from: params.date_from,
    date_to: params.date_to,
    page_size: 500,
  };
  if (params.locationIds && params.locationIds.length > 0) {
    (query as any).location_id = params.locationIds;
  }
  
  try {
    const first = await tenzoGet('/public/v1/sales/revenue_center/', query);
    const firstRows = Array.isArray(first) ? first : first?.results || [];
    const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
    const pages = Math.max(1, Math.ceil(count / 500));
    let allRows: any[] = [...firstRows];
    for (let p = 2; p <= pages; p++) {
      const pageRes = await tenzoGet('/public/v1/sales/revenue_center/', { ...query, page: p });
      const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
      allRows = allRows.concat(pr);
    }
    return allRows;
  } catch {
    return [];
  }
}


