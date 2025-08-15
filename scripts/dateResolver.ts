export type ResolvedDates = {
  start: string;
  end: string;
  target?: string;
};

function toYmd(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function resolveDateIntent(intent: string | undefined, now: Date = new Date()): ResolvedDates | null {
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!intent) return null;
  const key = intent.toLowerCase();
  if (key === 'yesterday') {
    const end = new Date(todayUtc);
    end.setUTCDate(end.getUTCDate() - 1);
    const ymd = toYmd(end);
    return { start: ymd, end: ymd, target: ymd };
  }
  if (key === 'today') {
    const ymd = toYmd(todayUtc);
    return { start: ymd, end: ymd, target: ymd };
  }
  if (key === 'last7d' || key === 'last_7_days' || key === 'last7days') {
    const end = todayUtc;
    const start = new Date(end);
    start.setUTCDate(end.getUTCDate() - 7);
    return { start: toYmd(start), end: toYmd(end) };
  }
  if (key === 'last12months' || key === 'last_12_months' || key === 'rolling12m') {
    const end = todayUtc;
    const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    start.setUTCMonth(end.getUTCMonth() - 12);
    return { start: toYmd(start), end: toYmd(end) };
  }
  if (key === 'lastcalendaryear' || key === 'last_calendar_year') {
    const year = todayUtc.getUTCFullYear() - 1;
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, 11, 31));
    return { start: toYmd(start), end: toYmd(end) };
  }
  if (key === 'ytd') {
    const year = todayUtc.getUTCFullYear();
    const start = new Date(Date.UTC(year, 0, 1));
    const end = todayUtc;
    return { start: toYmd(start), end: toYmd(end) };
  }
  if (key === 'thisquarter' || key === 'this_quarter') {
    const month = todayUtc.getUTCMonth();
    const q = Math.floor(month / 3);
    const start = new Date(Date.UTC(todayUtc.getUTCFullYear(), q * 3, 1));
    const end = todayUtc;
    return { start: toYmd(start), end: toYmd(end) };
  }
  if (key === 'lastquarter' || key === 'last_quarter') {
    const month = todayUtc.getUTCMonth();
    let q = Math.floor(month / 3) - 1;
    let year = todayUtc.getUTCFullYear();
    if (q < 0) { q = 3; year -= 1; }
    const start = new Date(Date.UTC(year, q * 3, 1));
    const end = new Date(Date.UTC(year, q * 3 + 3, 0));
    return { start: toYmd(start), end: toYmd(end) };
  }
  return null;
}


