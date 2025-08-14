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
  return null;
}


