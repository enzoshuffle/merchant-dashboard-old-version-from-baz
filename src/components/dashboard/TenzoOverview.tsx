import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DualBarChart } from '@/components/charts/DualBarChart';
import { LoadingProgress } from '@/components/ui/loading-progress';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const API_BASE = (import.meta.env.VITE_API_BASE || 'https://shuffle-tenzo-api.vercel.app').replace(/\/$/, '');

interface Metrics {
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
  breakdownHourly: { lastDay: number[]; lastWeek: number[] };
  breakdownWeek?: { thisWeek: number[]; lastWeek: number[]; labels: string[] };
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n);
}

function formatDelta(curr: number, ref: number) {
  const diff = curr - ref;
  const pct = ref !== 0 ? (diff / ref) * 100 : 0;
  const sign = diff >= 0 ? '+' : '';
  return `${sign}${formatCurrency(diff)} (${sign}${pct.toFixed(1)}%)`;
}

function formatPercentDelta(curr: number, ref: number) {
  if (!isFinite(curr) || !isFinite(ref) || ref === 0) return '0.0%';
  const pct = ((curr - ref) / ref) * 100;
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

export const TenzoOverview: React.FC<{ locations?: { id: string; name: string }[] } > = ({ locations: propLocations }) => {
  const [mode, setMode] = useState<'yesterday' | 'week'>('yesterday');
  const [selectedLocationIds, setSelectedLocationIds] = useState<string[]>([]);
  const [data, setData] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locations, setLocations] = useState<{ id: string; name: string }[]>(propLocations || []);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);

  const locationsCsv = useMemo(() => selectedLocationIds.join(','), [selectedLocationIds]);

  useEffect(() => {
    // fetch locations if not provided
    if (!propLocations || propLocations.length === 0) {
      (async () => {
        try {
          const res = await fetch(`${API_BASE}/api/tenzo/locations`);
          const json = await res.json();
          const results = Array.isArray(json) ? json : json?.results || [];
          const locs = results.map((r: any) => ({ id: String(r.id), name: String(r.name) }));
          setLocations(locs);
        } catch {}
      })();
    }
  }, [propLocations]);

  // simple in-memory cache per session
  const cacheRef = useRef<Map<string, Metrics>>(new Map());

  const fetchMetrics = React.useCallback(async () => {
    const key = JSON.stringify({ mode, locations: locationsCsv });
    if (cacheRef.current.has(key)) {
      setData(cacheRef.current.get(key) || null);
      return;
    }
    // abort any in-flight
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const url = new URL(`${API_BASE}/api/overview/metrics`);
      url.searchParams.set('mode', 'both');
      if (locationsCsv) url.searchParams.set('locations', locationsCsv);
      let res = await fetch(url.toString(), { signal: controller.signal });
      if (res.status === 429) {
        const retryAfter = Number(res.headers.get('retry-after') || '1');
        await new Promise((r) => setTimeout(r, Math.min(5000, retryAfter * 1000)));
        res = await fetch(url.toString(), { signal: controller.signal });
      }
      if (!res.ok) throw new Error(await res.text());
      const json = (await res.json()) as Metrics;
      cacheRef.current.set(key, json);
      setData(json);
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      setError(e?.message || 'Failed to load metrics');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [mode, locationsCsv]);

  useEffect(() => {
    // debounce auto-refresh on controls change
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      fetchMetrics();
    }, 150);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [fetchMetrics]);

  const handleToggleLocation = (value: string) => {
    setSelectedLocationIds((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  };

  const MetricRow: React.FC<{ label: string; value: number; compareLabel: string; compareValue: number }>
    = ({ label, value, compareLabel, compareValue }) => (
    <div className="flex items-center justify-between py-2">
      <div className="text-gray-600">{label}</div>
      <div className="flex items-center gap-3">
        <div className="font-semibold">{formatCurrency(value)}</div>
        <Badge variant="secondary" title={`${compareLabel}`}>
          {formatDelta(value, compareValue)}
        </Badge>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup type="single" value={mode} onValueChange={(v: any) => v && setMode(v)}>
          <ToggleGroupItem value="yesterday">Yesterday</ToggleGroupItem>
          <ToggleGroupItem value="week">This Week</ToggleGroupItem>
        </ToggleGroup>

        {/* Multi-select dropdown for locations */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="px-3 py-2 border rounded">
              {selectedLocationIds.length > 0 ? `${selectedLocationIds.length} locations` : 'All locations'}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            {locations.map((loc) => (
              <DropdownMenuCheckboxItem
                key={loc.id}
                checked={selectedLocationIds.includes(loc.id)}
                onCheckedChange={() => handleToggleLocation(loc.id)}
              >
                {loc.name}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {error && <span className="text-red-600 text-sm">{error}</span>}
      </div>

      {/* Metrics card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader><CardTitle>Metrics</CardTitle></CardHeader>
        <CardContent>
          {!data ? (
            <div className="text-sm text-gray-500">{loading ? 'Loading…' : 'No data yet'}</div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-4 items-center text-sm text-gray-600">
                <div>Metric</div>
                <div>Actual</div>
                <div>Last Week</div>
                <div>8-week Avg</div>
              </div>
              {mode === 'yesterday' ? (
                <>
                  <div className="grid grid-cols-4 gap-4 items-start">
                    <div className="text-gray-600">Sales (Yesterday)</div>
                    <div className="font-semibold leading-tight self-start">{formatCurrency(data.lastDaySales)}</div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.lastDaySales_1w)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.lastDaySales, data.lastDaySales_1w)}</Badge>
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.lastDaySales_8wAvg)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.lastDaySales, data.lastDaySales_8wAvg)}</Badge>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-4 items-start">
                    <div className="text-gray-600">ATV (Yesterday)</div>
                    <div className="font-semibold leading-tight self-start">{formatCurrency(data.lastDayATV)}</div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.lastDayATV_1w)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.lastDayATV, data.lastDayATV_1w)}</Badge>
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.lastDayATV_8wAvg)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.lastDayATV, data.lastDayATV_8wAvg)}</Badge>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-4 items-start">
                    <div className="text-gray-600">Sales (WTD)</div>
                    <div className="font-semibold leading-tight self-start">{formatCurrency(data.wtdSales)}</div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.wtdSales_1w)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.wtdSales, data.wtdSales_1w)}</Badge>
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.wtdSales_8wAvg)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.wtdSales, data.wtdSales_8wAvg)}</Badge>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-4 items-start">
                    <div className="text-gray-600">ATV (WTD)</div>
                    <div className="font-semibold leading-tight self-start">{formatCurrency(data.wtdATV)}</div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.wtdATV_1w)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.wtdATV, data.wtdATV_1w)}</Badge>
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <div className="font-medium leading-tight">{formatCurrency(data.wtdATV_8wAvg)}</div>
                      <Badge variant="secondary" className="w-full justify-center">{formatPercentDelta(data.wtdATV, data.wtdATV_8wAvg)}</Badge>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Breakdown card */}
        <Card>
          <CardHeader><CardTitle>Breakdown</CardTitle></CardHeader>
          <CardContent>
          {!data ? (
            <div className="text-sm text-gray-500">{loading ? 'Loading…' : 'No data yet'}</div>
          ) : mode === 'yesterday' ? (
            <DualBarChart
              data={['09–12','12–16','16–18','18–24'].map((lbl, i) => ({ label: lbl, seriesA: data.breakdownHourly.lastWeek[i] || 0, seriesB: data.breakdownHourly.lastDay[i] || 0 }))}
              seriesALabel="Last Week"
              seriesBLabel="Yesterday"
            />
          ) : (
            <DualBarChart
              data={(data.breakdownWeek?.labels || []).map((lbl, i) => ({
                label: lbl,
                seriesA: data.breakdownWeek?.lastWeek?.[i] ?? 0,
                seriesB: (data.breakdownWeek?.thisWeek && i < (data.breakdownWeek.thisWeek.length || 0))
                  ? (data.breakdownWeek.thisWeek[i] ?? 0)
                  : 0,
              }))}
              seriesALabel="Last Week"
              seriesBLabel="This Week"
            />
          )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


