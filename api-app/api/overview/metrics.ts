import { tenzoGet } from '../../server-lib/tenzoApi';
import { applyCors, handlePreflight, rateLimit } from '../../server-lib/security';

type MetricsResponse = {
  lastDaySales: number;
  lastDaySales_1w: number;
  lastDaySales_8wAvg: number;
  lastDayATV: number;
  lastDayATV_1w: number;
  lastDayATV_8wAvg: number;
  wtdSales: number;
  wtdSales_1w: number;
  wtdSales_8wAvg: number;
  wtdATV: number;
  wtdATV_1w: number;
  wtdATV_8wAvg: number;
  breakdownHourly: {
    lastDay: number[]; // [09-12,12-16,16-18,18-24]
    lastWeek: number[];
  };
  breakdownWeek: {
    thisWeek: number[]; // Mon..today
    lastWeek: number[]; // Mon..same weekday last week
    labels: string[];   // [Mon, Tue, ...]
  };
};

function setCorsAndCache(res: any, maxAgeSeconds: number) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', `public, s-maxage=${maxAgeSeconds}, stale-while-revalidate=60`);
}

function toYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfWeekMonday(d: Date): Date {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay(); // 0=Sun..6=Sat
  const diff = (day === 0 ? -6 : 1) - day; // move to Monday
  date.setUTCDate(date.getUTCDate() + diff);
  return date;
}

function addDays(d: Date, days: number): Date {
  const date = new Date(d.getTime());
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

function prevSameWeekday(d: Date): Date {
  return addDays(d, -7);
}

function getWeekdayIndex(d: Date): number {
  return d.getUTCDay();
}

function sumSalesFields<T extends Record<string, any>>(rows: T[]): { sales: number; txCount: number } {
  let sales = 0;
  let tx = 0;
  for (const r of rows) {
    const paid = Number(r.paid_sales_with_tax ?? 0);
    const incSvc = Number(r.included_service_charge_with_tax ?? 0);
    const promos = Number(r.promos_with_tax ?? 0);
    const comps = Number(r.comps_with_tax ?? 0);
    sales += paid + incSvc + promos + comps; // tips not available in aggregated endpoints
    tx += Number(r.number_transactions ?? 0);
  }
  return { sales, txCount: tx };
}

async function fetchSalesDay(dateOrFrom?: string, to?: string, locationIds?: string[]): Promise<{ sales: number; tx: number }> {
  const params: Record<string, string | string[]> = {};
  if (dateOrFrom && !to) params.date = dateOrFrom;
  if (dateOrFrom && to) {
    params.date_from = dateOrFrom;
    params.date_to = to;
  }
  const first = await tenzoGet('/public/v1/sales/day/', { ...params, page_size: 500, ...(locationIds && locationIds.length > 0 ? { location_id: locationIds } : {}) });
  const firstRows = Array.isArray(first) ? first : first?.results || [];
  const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
  const pages = Math.max(1, Math.ceil(count / 500));
  let allRows: any[] = [...firstRows];
  for (let p = 2; p <= pages; p++) {
    const pageRes = await tenzoGet('/public/v1/sales/day/', { ...params, page_size: 500, page: p, ...(locationIds && locationIds.length > 0 ? { location_id: locationIds } : {}) });
    const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
    allRows = allRows.concat(pr);
  }
  const { sales, txCount } = sumSalesFields(allRows);
  return { sales, tx: txCount };
}

async function fetchSalesDayRows(dateFrom: string, dateTo: string, locationIds?: string[]): Promise<any[]> {
  const params: Record<string, string | string[]> = { date_from: dateFrom, date_to: dateTo };
  const first = await tenzoGet('/public/v1/sales/day/', { ...params, page_size: 500, ...(locationIds && locationIds.length > 0 ? { location_id: locationIds } : {}) });
  const firstRows = Array.isArray(first) ? first : first?.results || [];
  const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
  const pages = Math.max(1, Math.ceil(count / 500));
  let allRows: any[] = [...firstRows];
  for (let p = 2; p <= pages; p++) {
    const pageRes = await tenzoGet('/public/v1/sales/day/', { ...params, page_size: 500, page: p, ...(locationIds && locationIds.length > 0 ? { location_id: locationIds } : {}) });
    const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
    allRows = allRows.concat(pr);
  }
  return allRows;
}

function bucketIndexFromQuarter(quarter: number): number | null {
  // quarter: 0 = 00:00-00:14 ... 4 per hour
  const minutes = quarter * 15;
  const hour = Math.floor(minutes / 60);
  // Buckets: 09-12, 12-16, 16-18, 18-24
  if (hour >= 9 && hour < 12) return 0;
  if (hour >= 12 && hour < 16) return 1;
  if (hour >= 16 && hour < 18) return 2;
  if (hour >= 18 && hour < 24) return 3;
  return null;
}

async function fetchTimeOfDayBuckets(date: string, locationIds?: string[]): Promise<number[]> {
  const buckets = [0, 0, 0, 0];
  const params: Record<string, string> = { date };
  const first = await tenzoGet('/public/v1/sales/time_of_day/', { ...params, page_size: 500, ...(locationIds && locationIds.length > 0 ? { location_id: locationIds } : {}) });
  const firstRows = Array.isArray(first) ? first : first?.results || [];
  const count = (Array.isArray(first) ? first.length : (first?.count ?? firstRows.length)) as number;
  const pages = Math.max(1, Math.ceil(count / 500));
  let allRows: any[] = [...firstRows];
  for (let p = 2; p <= pages; p++) {
    const pageRes = await tenzoGet('/public/v1/sales/time_of_day/', { ...params, page_size: 500, page: p, ...(locationIds && locationIds.length > 0 ? { location_id: locationIds } : {}) });
    const pr = Array.isArray(pageRes) ? pageRes : pageRes?.results || [];
    allRows = allRows.concat(pr);
  }
  for (const r of allRows) {
    const q = Number(r.fifteen_minute_period ?? -1);
    const idx = q >= 0 ? bucketIndexFromQuarter(q) : null;
    if (idx !== null) {
      const paid = Number(r.paid_sales_with_tax ?? 0);
      const incSvc = Number(r.included_service_charge_with_tax ?? 0);
      const promos = Number(r.promos_with_tax ?? 0);
      const comps = Number(r.comps_with_tax ?? 0);
      buckets[idx] += paid + incSvc + promos + comps;
    }
  }
  return buckets;
}

export default async function handler(req: any, res: any) {
  if (handlePreflight(req, res)) return;
  try {
    applyCors(res as any, req.headers?.origin as string | undefined);
    if (!rateLimit(req, res as any, 120, 300)) return; // 120 req per 5 min per IP
    const mode = (req.query.mode as string) || 'yesterday';
    const locationsCsv = (req.query.locations as string) || '';
    const locationIds = locationsCsv
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const debugMode = String(req.query.debug || '') === '1';
    const debug: any = debugMode ? { inputs: { mode, locations: locationIds } } : undefined;

    const today = new Date();
    const yesterday = addDays(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())), -1);
    const lastWeekSameDay = prevSameWeekday(yesterday);
    if (debugMode) debug.dates = { today: toYmd(today), yesterday: toYmd(yesterday), lastWeekSameDay: toYmd(lastWeekSameDay) };

    // Last day sales/ATV
    const lastDay = await fetchSalesDay(toYmd(yesterday), undefined, locationIds);
    const lastWeekDay = await fetchSalesDay(toYmd(lastWeekSameDay), undefined, locationIds);

    // 8-week same weekday average
    let eightWeekSum = 0;
    let eightWeekTx = 0;
    const eightWeekDates: string[] = [];
    for (let i = 1; i <= 8; i++) {
      const d = addDays(yesterday, -7 * i);
      eightWeekDates.push(toYmd(d));
      const r = await fetchSalesDay(toYmd(d), undefined, locationIds);
      eightWeekSum += r.sales;
      eightWeekTx += r.tx;
    }
    const lastDaySales_8wAvg = eightWeekSum / 8;
    const lastDayATV_8wAvg = eightWeekTx > 0 ? eightWeekSum / eightWeekTx : 0;
    if (debugMode) debug.eightWeek = { dates: eightWeekDates };

    // Week-to-date windows with strict day alignment (days elapsed)
    const thisWeekStart = startOfWeekMonday(today);
    const daysElapsed = Math.max(1, Math.min(7, Math.floor((today.getTime() - thisWeekStart.getTime()) / (24*60*60*1000)) + 1));
    const closedDays = Math.max(0, daysElapsed - 1); // like-for-like: closed days only (Mon..yesterday)
    const thisWeekEnd = addDays(thisWeekStart, daysElapsed - 1); // full WTD window (used for debugging)
    const lastWeekStart = startOfWeekMonday(prevSameWeekday(today));
    const lastWeekEndSameWeekday = addDays(lastWeekStart, daysElapsed - 1);
    const thisWeekClosedEnd = closedDays > 0 ? addDays(thisWeekStart, closedDays - 1) : null;
    const lastWeekClosedEnd = closedDays > 0 ? addDays(lastWeekStart, closedDays - 1) : null;
    if (debugMode) debug.wtd = { daysElapsed, closedDays, thisWeek: { start: toYmd(thisWeekStart), end: toYmd(thisWeekEnd) }, lastWeek: { start: toYmd(lastWeekStart), end: toYmd(lastWeekEndSameWeekday) } };

    const wtd = closedDays > 0 ? await fetchSalesDay(toYmd(thisWeekStart), toYmd(thisWeekClosedEnd!), locationIds) : { sales: 0, tx: 0 };
    const wtd1w = closedDays > 0 ? await fetchSalesDay(toYmd(lastWeekStart), toYmd(lastWeekClosedEnd!), locationIds) : { sales: 0, tx: 0 };

    // 8-week WTD average (average of last 8 WTD windows)
    let wtd8Sum = 0;
    let wtd8Tx = 0;
    for (let i = 1; i <= 8; i++) {
      const baseEnd = addDays(thisWeekEnd, -7 * i);
      const baseStart = startOfWeekMonday(baseEnd);
      const end = closedDays > 0 ? addDays(baseStart, closedDays - 1) : addDays(baseStart, -1);
      const start = baseStart;
      const r = closedDays > 0 ? await fetchSalesDay(toYmd(start), toYmd(end), locationIds) : { sales: 0, tx: 0 };
      wtd8Sum += r.sales;
      wtd8Tx += r.tx;
    }
    const wtdSales_8wAvg = wtd8Sum / 8;
    const wtdATV_8wAvg = wtd8Tx > 0 ? wtd8Sum / wtd8Tx : 0;

    // Hourly breakdowns for yesterday and last week same day
    const breakdownLastDay = await fetchTimeOfDayBuckets(toYmd(yesterday), locationIds);
    const breakdownLastWeek = await fetchTimeOfDayBuckets(toYmd(lastWeekSameDay), locationIds);

    // Weekly breakdown (daily sums) for current week-to-date and last week-to-date
    const labels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const thisWeekRows = closedDays > 0 ? await fetchSalesDayRows(toYmd(thisWeekStart), toYmd(thisWeekClosedEnd!), locationIds) : [];
    const lastWeekFullEnd = addDays(lastWeekStart, 6);
    const lastWeekRows = await fetchSalesDayRows(toYmd(lastWeekStart), toYmd(lastWeekFullEnd), locationIds);
    const toAmount = (r: any) => Number(r.paid_sales_with_tax ?? 0) + Number(r.included_service_charge_with_tax ?? 0) + Number(r.promos_with_tax ?? 0) + Number(r.comps_with_tax ?? 0);
    const thisWeekMap = new Map<string, number>();
    for (const r of thisWeekRows) {
      const d = String(r.date_of_business);
      thisWeekMap.set(d, (thisWeekMap.get(d) || 0) + toAmount(r));
    }
    const lastWeekMap = new Map<string, number>();
    for (const r of lastWeekRows) {
      const d = String(r.date_of_business);
      lastWeekMap.set(d, (lastWeekMap.get(d) || 0) + toAmount(r));
    }
    // Build arrays aligned from Monday
    const thisWeekArr: number[] = [];
    const lastWeekArr: number[] = [];
    const thisWeekDates: string[] = [];
    const lastWeekDates: string[] = [];
    for (let i = 0; i < closedDays; i++) {
      const dThis = toYmd(addDays(thisWeekStart, i));
      const dLast = toYmd(addDays(lastWeekStart, i));
      thisWeekArr.push(thisWeekMap.get(dThis) || 0);
      lastWeekArr.push(lastWeekMap.get(dLast) || 0);
      thisWeekDates.push(dThis);
      lastWeekDates.push(dLast);
    }
    // extend lastWeekArr to full week (Mon..Sun)
    const lastWeekAll: number[] = [];
    for (let i = 0; i < 7; i++) {
      const d = toYmd(addDays(lastWeekStart, i));
      lastWeekAll.push(lastWeekMap.get(d) || 0);
    }
    if (debugMode) debug.weekArrays = { thisWeekDates, lastWeekDates };

    const response: MetricsResponse = {
      lastDaySales: lastDay.sales,
      lastDaySales_1w: lastWeekDay.sales,
      lastDaySales_8wAvg,
      lastDayATV: lastDay.tx > 0 ? lastDay.sales / lastDay.tx : 0,
      lastDayATV_1w: lastWeekDay.tx > 0 ? lastWeekDay.sales / lastWeekDay.tx : 0,
      lastDayATV_8wAvg,
      wtdSales: wtd.sales,
      wtdSales_1w: wtd1w.sales,
      wtdSales_8wAvg,
      wtdATV: wtd.tx > 0 ? wtd.sales / wtd.tx : 0,
      wtdATV_1w: wtd1w.tx > 0 ? wtd1w.sales / wtd1w.tx : 0,
      wtdATV_8wAvg,
      breakdownHourly: {
        lastDay: breakdownLastDay,
        lastWeek: breakdownLastWeek,
      },
      breakdownWeek: {
        thisWeek: thisWeekArr,
        lastWeek: lastWeekAll,
        labels,
      },
    };

    setCorsAndCache(res, mode === 'week' ? 300 : 600);
    if (debugMode) {
      res.status(200).json({ ...response, _debug: debug });
    } else {
      res.status(200).json(response);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    setCorsAndCache(res, 60);
    res.status(500).json({ error: message });
  }
}


