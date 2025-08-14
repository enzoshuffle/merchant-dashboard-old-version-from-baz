import { z } from 'zod';
import { 
  fetchSalesDay, 
  fetchSalesProductItem, 
  fetchTimeOfDay, 
  fetchLocations, 
  fetchAreas,
  fetchOrderTypes,
  fetchRevenueCenters
} from '../api-app/server-lib/tenzoTools';

// Base tool interface
export interface Tool {
  name: string;
  description: string;
  inputSchema: z.ZodSchema<any>;
  outputSchema: z.ZodSchema<any>;
  execute: (params: any) => Promise<any>;
  
  // Enhanced metadata fields
  usagePatterns: string[];
  commonScenarios: Array<{
    description: string;
    params: Record<string, any>;
    whenToUse: string;
  }>;
  relatedTools: string[];
  examples: string[];
  // Capability metadata for planner/validator selection
  tags?: string[]; // e.g., ['dailyTotals','trend','singleDayReliable','dateRange']
  inputKinds?: string[]; // e.g., ['singleDate','dateRange']
  preferredFor?: Record<string, boolean>; // e.g., { dailyTotals: true, singleDay: true }
  // Optional renderer to summarize this tool's output into human-readable lines
  present?: (output: any, ctx: { currency?: string; prompt?: string; totalRevenue?: number; totalRows?: number; dateRange?: { start?: string; end?: string } }) => string[];
  // Optional mapping hints to auto-wire params from previous outputs
  paramMappingHints?: Record<string, 'rows' | 'aggregated' | 'revenueMap' | 'topN' | 'resolvedLocationIds' | 'resolvedAreaIds'>;
}

// Revenue computation options used across tools
type RevenueOptions = {
  includeVAT?: boolean; // default true
  includeServiceCharge?: boolean; // default true
  includeDiscounts?: boolean; // default false (otherwise subtract)
  includeComps?: boolean; // default false (otherwise subtract)
};

function computeRevenue(row: any, options?: RevenueOptions): number {
  const opts: Required<RevenueOptions> = {
    includeVAT: options?.includeVAT !== undefined ? options.includeVAT : true,
    includeServiceCharge: options?.includeServiceCharge !== undefined ? options.includeServiceCharge : true,
    includeDiscounts: options?.includeDiscounts !== undefined ? options.includeDiscounts : false,
    includeComps: options?.includeComps !== undefined ? options.includeComps : false,
  };
  const base = opts.includeVAT ? Number(row.paid_sales_with_tax || 0) : Number(row.paid_sales_no_tax || 0);
  const svc = opts.includeServiceCharge
    ? (opts.includeVAT ? Number(row.included_service_charge_with_tax || 0) : Number(row.included_service_charge_no_tax || 0))
    : 0;
  const promos = opts.includeVAT ? Number(row.promos_with_tax || 0) : Number(row.promos_no_tax || 0);
  const comps = opts.includeVAT ? Number(row.comps_with_tax || 0) : Number(row.comps_no_tax || 0);
  let revenue = base + svc;
  revenue += opts.includeDiscounts ? promos : -promos;
  revenue += opts.includeComps ? comps : -comps;
  return revenue;
}

// Input/Output schemas for each tool
const FetchTicketsInput = z.object({
  merchantId: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  locationIds: z.array(z.string()).optional()
});

const FetchTicketsOutput = z.object({
  rows: z.array(z.object({
    date: z.string(),
    tickets: z.number()
  }))
});

const FetchSalesProductItemInput = z.object({
  merchantId: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  limit: z.number().optional(),
  locationIds: z.array(z.string()).optional(),
  product_category_name: z.array(z.string()).optional(),
  product_category_id: z.array(z.string()).optional(),
  show_visible_only: z.boolean().optional()
});

const FetchSalesProductItemOutput = z.object({
  rows: z.array(z.any())
});

const FetchTimeOfDayInput = z.object({
  merchantId: z.string(),
  date: z.string()
});

const FetchTimeOfDayOutput = z.object({
  rows: z.array(z.any())
});

const FetchLocationsInput = z.object({
  merchantId: z.string()
});

const FetchLocationsOutput = z.object({
  rows: z.array(z.any())
});

const FetchAreasInput = z.object({
  merchantId: z.string()
});

const FetchAreasOutput = z.object({
  rows: z.array(z.any())
});

const FetchOrderTypesInput = z.object({
  merchantId: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  locationIds: z.array(z.string()).optional()
});

const FetchOrderTypesOutput = z.object({
  rows: z.array(z.any())
});

const FetchRevenueCentersInput = z.object({
  merchantId: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  locationIds: z.array(z.string()).optional(),
  areaIds: z.array(z.string()).optional()
});

// New: direct daily sales fetch tool (robust for single-day intents)
const FetchSalesDayToolInput = z.object({
  merchantId: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  locationIds: z.array(z.string()).optional()
});
const FetchSalesDayToolOutput = z.object({
  rows: z.array(z.any()),
  _fetchWindow: z.object({ start: z.string(), end: z.string(), target: z.string().optional() }).optional()
});
// ResolveContext tool schemas
const ResolveContextInput = z.object({
  merchantId: z.string(),
  locationNames: z.array(z.string()).optional(),
  areaNames: z.array(z.string()).optional()
});

const ResolveContextOutput = z.object({
  locations: z.array(z.object({ id: z.any(), name: z.string() })).optional(),
  areas: z.array(z.object({ id: z.any(), name: z.string() })).optional(),
  resolvedLocationIds: z.array(z.any()).optional(),
  resolvedAreaIds: z.array(z.any()).optional()
});

function simpleMatch(names: string[] | undefined, candidates: Array<{ id: any; name?: string }> | undefined): any[] | undefined {
  if (!names || names.length === 0 || !candidates || candidates.length === 0) return undefined;
  const norm = (s: string) => (s || '').toLowerCase().trim();
  const wants = names.map(norm);
  const result: any[] = [];
  for (const c of candidates) {
    const cname = norm(String((c as any).name ?? (c as any).display_name ?? ''));
    if (!cname) continue;
    if (wants.some((w) => cname.includes(w))) result.push(c.id);
  }
  return result.length ? result : undefined;
}


const FetchRevenueCentersOutput = z.object({
  rows: z.array(z.any())
});

const SumRevenueByKeyInput = z.object({
  rows: z.array(z.any()),
  keySelector: z.enum(['menuitem', 'product_category_name']).default('menuitem'),
  revenueOptions: z.object({
    includeVAT: z.boolean().optional(),
    includeServiceCharge: z.boolean().optional(),
    includeDiscounts: z.boolean().optional(),
    includeComps: z.boolean().optional()
  }).optional()
});

const SumRevenueByKeyOutput = z.object({
  revenueMap: z.record(z.string(), z.number()),
  totalRevenue: z.number(),
  totalRows: z.number()
});

const TopNInput = z.object({
  entries: z.record(z.string(), z.number()),
  limit: z.number()
});

const TopNOutput = z.object({
  topN: z.array(z.object({
    key: z.string(),
    value: z.number()
  })),
  totalEntries: z.number()
});

const SumRevenueInput = z.object({
  rows: z.array(z.any()),
  revenueOptions: z.object({
    includeVAT: z.boolean().optional(),
    includeServiceCharge: z.boolean().optional(),
    includeDiscounts: z.boolean().optional(),
    includeComps: z.boolean().optional()
  }).optional()
});

const SumRevenueOutput = z.object({
  totalRevenue: z.number(),
  totalRows: z.number()
});

const ComputeATVInput = z.object({
  totalRevenue: z.number(),
  totalTickets: z.number()
});

const ComputeATVOutput = z.object({
  atv: z.number(),
  totalRevenue: z.number(),
  totalTickets: z.number()
});

const ComposeAnswerInput = z.object({
  results: z.array(z.any()),
  prompt: z.string()
});

const ComposeAnswerOutput = z.object({
  answer: z.string()
});

const ComparePeriodsInput = z.object({
  metric: z.enum(['tickets', 'sales']),
  method: z.enum(['sum'])
});

const ComparePeriodsOutput = z.object({
  metric: z.string(),
  method: z.string()
});

const ByDateInput = z.object({
  data: z.array(z.any()),
  metric: z.enum(['revenue', 'tickets', 'transactions']).default('revenue'),
  groupBy: z.string().default('date'),
  groupKeys: z.array(z.string()).optional(),
  revenueOptions: z.object({
    includeVAT: z.boolean().optional(),
    includeServiceCharge: z.boolean().optional(),
    includeDiscounts: z.boolean().optional(),
    includeComps: z.boolean().optional()
  }).optional()
});

const ByDateOutput = z.object({
  aggregated: z.array(z.any()),
  metric: z.string(),
  groupBy: z.string(),
  totalRows: z.number()
});

const DetectTrendsInput = z.object({
  data: z.array(z.any()),
  metric: z.enum(['revenue', 'tickets', 'transactions']),
  period: z.enum(['daily', 'weekly']),
  revenueOptions: z.object({
    includeVAT: z.boolean().optional(),
    includeServiceCharge: z.boolean().optional(),
    includeDiscounts: z.boolean().optional(),
    includeComps: z.boolean().optional()
  }).optional()
});

const DetectTrendsOutput = z.object({
  trend: z.string(),
  metric: z.string(),
  period: z.string(),
  dataPoints: z.number(),
  changeAbs: z.number().optional(),
  changePct: z.number().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  startValue: z.number().optional(),
  endValue: z.number().optional()
});

// Tool implementations
const tools: Record<string, Tool> = {
  'tenzo.fetchTickets': {
    name: 'tenzo.fetchTickets',
    description: 'Fetch daily ticket counts for a date range',
    inputSchema: FetchTicketsInput,
    outputSchema: FetchTicketsOutput,
    execute: async (params) => {
      const { merchantId, startDate, endDate, locationIds } = params;
      const rows = await fetchSalesDay({ merchantId, date_from: startDate, date_to: endDate, locationIds });
      const normalized = rows.map((r: any) => ({ 
        date: String(r.date_of_business ?? ''), 
        tickets: Number(r.number_transactions ?? 0) 
      }));
      return { rows: normalized };
    },
    usagePatterns: [
      'Use when analyzing ticket volume trends over time',
      'Use when comparing performance across different periods',
      'Use before aggregate.detectTrends for trend analysis'
    ],
    commonScenarios: [
      {
        description: 'Last 7 days ticket analysis',
        params: { merchantId: '{{merchantId}}', startDate: '{{last7DaysStart}}', endDate: '{{today}}' },
        whenToUse: 'User asks about recent ticket trends or "last week"'
      },
      {
        description: 'Month-over-month comparison',
        params: { merchantId: '{{merchantId}}', startDate: '{{lastMonthStart}}', endDate: '{{lastMonthEnd}}' },
        whenToUse: 'User asks to compare current month vs previous month'
      }
    ],
    relatedTools: ['aggregate.detectTrends', 'aggregate.comparePeriods', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", startDate: "2025-08-07", endDate: "2025-08-14" }',
      '{ merchantId: "merchant123", startDate: "2025-08-01", endDate: "2025-08-31" }'
    ],
    paramMappingHints: { locationIds: 'resolvedLocationIds' }
  },

  'tenzo.fetchSalesProductItem': {
    name: 'tenzo.fetchSalesProductItem',
    description: 'Fetch sales data by product item for a date range',
    inputSchema: FetchSalesProductItemInput,
    outputSchema: FetchSalesProductItemOutput,
    execute: async (params) => {
      const { merchantId, startDate, endDate, limit, locationIds, product_category_name, product_category_id } = params;
      const rows = await fetchSalesProductItem({ 
        merchantId, 
        date_from: startDate, 
        date_to: endDate,
        locationIds,
        product_category_name,
        product_category_id,
        limit 
      });
      return { rows };
    },
    usagePatterns: [
      'Use when analyzing product performance',
      'Use before aggregate.sumRevenueByKey for product revenue analysis',
      'Use for top N product analysis'
    ],
    commonScenarios: [
      {
        description: 'Product revenue analysis',
        params: { merchantId: '{{merchantId}}', startDate: '{{last7DaysStart}}', endDate: '{{today}}' },
        whenToUse: 'User asks about top products or product performance'
      }
    ],
    relatedTools: ['aggregate.sumRevenueByKey', 'aggregate.topN', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", startDate: "2025-08-07", endDate: "2025-08-14" }'
    ],
    present: (output) => {
      const count = Array.isArray(output.rows) ? output.rows.length : 0;
      return [`📥 Data Source: Fetched ${count} records from tenzo.fetchSalesProductItem.`];
    },
    paramMappingHints: {}
  },

  'tenzo.fetchTimeOfDay': {
    name: 'tenzo.fetchTimeOfDay',
    description: 'Fetch time-of-day sales data for a specific date',
    inputSchema: FetchTimeOfDayInput,
    outputSchema: FetchTimeOfDayOutput,
    execute: async (params) => {
      const { merchantId, date } = params;
      const rows = await fetchTimeOfDay({ merchantId, date });
      return { rows };
    },
    usagePatterns: [
      'Use for hourly performance analysis',
      'Use to identify peak business hours',
      'Use for operational planning'
    ],
    commonScenarios: [
      {
        description: 'Daily time analysis',
        params: { merchantId: '{{merchantId}}', date: '{{today}}' },
        whenToUse: 'When user asks about hourly performance or peak hours'
      }
    ],
    relatedTools: ['aggregate.peakHoursAnalysis', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", date: "2025-08-14" }'
    ]
  },

  'tenzo.fetchLocations': {
    name: 'tenzo.fetchLocations',
    description: 'Fetch available locations for a merchant',
    inputSchema: FetchLocationsInput,
    outputSchema: FetchLocationsOutput,
    execute: async (params) => {
      const { merchantId } = params;
      const rows = await fetchLocations({ merchantId });
      return { rows };
    },
    usagePatterns: [
      'Use to get list of available locations',
      'Use for location-based analysis',
      'Use before location-specific queries'
    ],
    commonScenarios: [
      {
        description: 'Location discovery',
        params: { merchantId: '{{merchantId}}' },
        whenToUse: 'When user asks about locations or location performance'
      }
    ],
    relatedTools: ['aggregate.locationPerformance', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123" }'
    ]
  },

  'tenzo.fetchAreas': {
    name: 'tenzo.fetchAreas',
    description: 'Fetch available areas for a merchant',
    inputSchema: FetchAreasInput,
    outputSchema: FetchAreasOutput,
    execute: async (params) => {
      const { merchantId } = params;
      const rows = await fetchAreas({ merchantId });
      return { rows };
    },
    usagePatterns: [
      'Use to get list of available areas',
      'Use for area-based analysis',
      'Use before area-specific queries'
    ],
    commonScenarios: [
      {
        description: 'Area discovery',
        params: { merchantId: '{{merchantId}}' },
        whenToUse: 'When user asks about areas or area performance'
      }
    ],
    relatedTools: ['aggregate.areaPerformance', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123" }'
    ]
  },

  'tenzo.fetchOrderTypes': {
    name: 'tenzo.fetchOrderTypes',
    description: 'Fetch order type data for a date range',
    inputSchema: FetchOrderTypesInput,
    outputSchema: FetchOrderTypesOutput,
    execute: async (params) => {
      const { merchantId, startDate, endDate, locationIds } = params;
      const rows = await fetchOrderTypes({ 
        merchantId, 
        date_from: startDate, 
        date_to: endDate,
        locationIds
      });
      return { rows };
    },
    usagePatterns: [
      'Use for order type analysis',
      'Use to understand delivery vs dine-in patterns',
      'Use for operational insights'
    ],
    commonScenarios: [
      {
        description: 'Order type analysis',
        params: { merchantId: '{{merchantId}}', startDate: '{{last7DaysStart}}', endDate: '{{today}}' },
        whenToUse: 'When user asks about order types or delivery patterns'
      }
    ],
    relatedTools: ['aggregate.orderTypeAnalysis', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", startDate: "2025-08-07", endDate: "2025-08-14" }'
    ]
  },

  'tenzo.fetchRevenueCenters': {
    name: 'tenzo.fetchRevenueCenters',
    description: 'Fetch revenue center data for a date range',
    inputSchema: FetchRevenueCentersInput,
    outputSchema: FetchRevenueCentersOutput,
    execute: async (params) => {
      const { merchantId, startDate, endDate, locationIds } = params;
      const rows = await fetchRevenueCenters({ 
        merchantId, 
        date_from: startDate, 
        date_to: endDate,
        locationIds
      });
      return { rows };
    },
    usagePatterns: [
      'Use when analyzing revenue trends over time',
      'Use when comparing performance across revenue centers',
      'Use before aggregate.byDate for daily consolidation'
    ],
    tags: ['dailyTotals','trend','breakdown','dateRange'],
    inputKinds: ['dateRange','singleDate'],
    preferredFor: { breakdown: true },
    commonScenarios: [
      {
        description: 'Last 7 days revenue analysis',
        params: { merchantId: '{{merchantId}}', startDate: '{{last7DaysStart}}', endDate: '{{today}}' },
        whenToUse: 'User asks about recent revenue trends or "last week"'
      }
    ],
    relatedTools: ['aggregate.byDate', 'aggregate.detectTrends', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", startDate: "2025-08-07", endDate: "2025-08-14" }'
    ],
    present: (output) => {
      const count = Array.isArray(output.rows) ? output.rows.length : 0;
      return [`📥 Data Source: Fetched ${count} records from tenzo.fetchRevenueCenters.`];
    },
    paramMappingHints: {}
  },

  'tenzo.fetchSalesDay': {
    name: 'tenzo.fetchSalesDay',
    description: 'Fetch daily sales rows for a date range (reliable for single-day totals)',
    inputSchema: FetchSalesDayToolInput,
    outputSchema: FetchSalesDayToolOutput,
    execute: async (params) => {
      const { merchantId, startDate, endDate, locationIds } = params;
      const rows = await fetchSalesDay({ merchantId, date_from: startDate, date_to: endDate, locationIds });
      return { rows };
    },
    usagePatterns: [
      'Use for yesterday/today daily totals',
      'Use as primary source for daily revenue/tickets before aggregation',
      'Use to avoid empty single-day center-based fetches'
    ],
    tags: ['dailyTotals','singleDayReliable','dateRange'],
    inputKinds: ['singleDate','dateRange'],
    preferredFor: { dailyTotals: true, singleDay: true },
    commonScenarios: [
      { description: 'Yesterday sales', params: { merchantId: '{{merchantId}}', startDate: '{{yesterday}}', endDate: '{{yesterday}}' }, whenToUse: 'User asks for sales yesterday' }
    ],
    relatedTools: ['aggregate.byDate', 'aggregate.detectTrends', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", startDate: "2025-08-13", endDate: "2025-08-13" }'
    ],
    present: (output) => {
      const count = Array.isArray(output.rows) ? output.rows.length : 0;
      const win = output._fetchWindow;
      const lines = [`📥 Data Source: Fetched ${count} records from tenzo.fetchSalesDay.`];
      if (win) {
        const t = win.target ? ` (target ${win.target})` : '';
        lines.push(`🗓️ Window used: ${win.start} → ${win.end}${t}`);
      }
      return lines;
    },
    paramMappingHints: { locationIds: 'resolvedLocationIds' }
  },

  'tenzo.resolveContext': {
    name: 'tenzo.resolveContext',
    description: 'Resolve natural names to merchant-specific IDs for locations/areas',
    inputSchema: ResolveContextInput,
    outputSchema: ResolveContextOutput,
    execute: async (params) => {
      const { merchantId, locationNames, areaNames } = params;
      const [locs, areas] = await Promise.all([
        fetchLocations({ merchantId }),
        fetchAreas({ merchantId })
      ]);
      const locations = Array.isArray(locs) ? locs.map((l: any) => ({ id: l.id ?? l.location_id ?? l.uuid ?? l.code, name: String(l.name ?? l.display_name ?? l.title ?? l.label ?? '') })) : [];
      const areasOut = Array.isArray(areas) ? areas.map((a: any) => ({ id: a.id ?? a.area_id ?? a.uuid ?? a.code, name: String(a.name ?? a.display_name ?? a.title ?? a.label ?? '') })) : [];
      const resolvedLocationIds = simpleMatch(locationNames, locations);
      const resolvedAreaIds = simpleMatch(areaNames, areasOut);

      // Fallback discovery if names provided but no matches and no names list available
      let clarification: any = undefined;
      if ((locationNames && locationNames.length > 0) && (!resolvedLocationIds || resolvedLocationIds.length === 0)) {
        // Discover unique location_ids from revenue centers over last 30 days
        const end = new Date();
        const endUtc = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
        const startUtc = new Date(endUtc);
        startUtc.setUTCDate(endUtc.getUTCDate() - 30);
        try {
          const rcRows = await fetchRevenueCenters({ merchantId, date_from: endUtc.toISOString().slice(0,10), date_to: endUtc.toISOString().slice(0,10) });
          // If same-day returns little, attempt full window in smaller chunk (best-effort)
          const ids = new Set<any>();
          (rcRows || []).forEach((r: any) => { if (r.location_id !== undefined && r.location_id !== null) ids.add(r.location_id); });
          if (ids.size === 0) {
            // Try full window
            const rcRows2 = await fetchRevenueCenters({ merchantId, date_from: startUtc.toISOString().slice(0,10), date_to: endUtc.toISOString().slice(0,10) });
            (rcRows2 || []).forEach((r: any) => { if (r.location_id !== undefined && r.location_id !== null) ids.add(r.location_id); });
          }
          const options = Array.from(ids).slice(0, 20).map((id) => ({ id, label: String(id), hint: '' }));
          if (options.length > 0) {
            clarification = {
              key: 'locationId',
              keyGroup: 'spatial',
              question: `Which location did you mean?`,
              options,
            };
          }
        } catch {
          // ignore discovery failure
        }
      }

      return { locations, areas: areasOut, resolvedLocationIds, resolvedAreaIds, clarification };
    },
    usagePatterns: [
      'Call first when user mentions natural location/area names',
      'Use outputs to filter subsequent fetches'
    ],
    commonScenarios: [
      { description: 'Resolve location names', params: { merchantId: '{{merchantId}}', locationNames: ['maray'] }, whenToUse: 'User names a location' }
    ],
    relatedTools: ['tenzo.fetchLocations', 'tenzo.fetchAreas', 'tenzo.fetchRevenueCenters'],
    examples: [
      '{ merchantId: "merchant123", locationNames: ["Maray"] }'
    ]
  },

  'aggregate.sumRevenueByKey': {
    name: 'aggregate.sumRevenueByKey',
    description: 'Sum revenue by a specific key (e.g., menuitem, product_category_name)',
    inputSchema: SumRevenueByKeyInput,
    outputSchema: SumRevenueByKeyOutput,
    execute: async (params) => {
      const { rows, keySelector, revenueOptions } = params;
      const revenueMap: Record<string, number> = {};
      let totalRevenue = 0;

      rows.forEach((row: any) => {
        const key = row[keySelector] || 'unknown';
        const revenue = computeRevenue(row, revenueOptions);
        
        revenueMap[key] = (revenueMap[key] || 0) + revenue;
        totalRevenue += revenue;
      });

      return { revenueMap, totalRevenue, totalRows: rows.length };
    },
    present: (output, { currency }) => {
      const lines: string[] = [];
      const symbol = currency?.includes('£') ? '£' : '';
      const total = Number(output.totalRevenue ?? 0);
      const keys = output.revenueMap ? Object.keys(output.revenueMap) : [];
      lines.push(`Revenue across ${keys.length} items: ${symbol}${total.toFixed(2)}`);
      return lines;
    },
    usagePatterns: [
      'Use after fetchSalesProductItem to sum revenue by product',
      'Use before aggregate.topN for top N analysis',
      'Use for product revenue aggregation'
    ],
    commonScenarios: [
      {
        description: 'Product revenue aggregation',
        params: { rows: [], keySelector: 'menuitem' },
        whenToUse: 'After fetchSalesProductItem, before topN'
      }
    ],
    relatedTools: ['tenzo.fetchSalesProductItem', 'aggregate.topN', 'aggregate.composeAnswer'],
    examples: [
      '{ rows: [], keySelector: "menuitem" }'
    ],
    paramMappingHints: { rows: 'rows' }
  },

  'aggregate.topN': {
    name: 'aggregate.topN',
    description: 'Get the top N entries from a revenue map',
    inputSchema: TopNInput,
    outputSchema: TopNOutput,
    execute: async (params) => {
      const { entries, limit } = params;
      const sorted = Object.entries(entries)
        .sort(([, a], [, b]) => (b as number) - (a as number))
        .slice(0, limit)
        .map(([key, value]) => ({ key, value }));

      return { topN: sorted, totalEntries: Object.keys(entries).length };
    },
    present: (output, { currency, totalRevenue }) => {
      const lines: string[] = [];
      const top = Array.isArray(output.topN) ? output.topN : [];
      if (top.length > 0) {
        lines.push('Top results:');
        let cumulative = 0;
        top.forEach((item: any, i: number) => {
          const key = String(item.key ?? 'unknown');
          const value = Number(item.value ?? 0);
          const symbol = currency?.includes('£') ? '£' : '';
          const pct = totalRevenue && totalRevenue > 0 ? (value / totalRevenue) * 100 : undefined;
          cumulative += pct || 0;
          const pctStr = pct !== undefined ? ` (${pct.toFixed(1)}%)` : '';
          lines.push(`${i + 1}. ${key}: ${symbol}${value.toFixed(2)}${pctStr}`);
        });
        if (totalRevenue && totalRevenue > 0) {
          lines.push(`Top ${top.length} cumulative: ${cumulative.toFixed(1)}%`);
        }
      }
      return lines;
    },
    usagePatterns: [
      'Use after aggregate.sumRevenueByKey to get top products',
      'Use for top N analysis of any aggregated data',
      'Use before aggregate.composeAnswer for final insights'
    ],
    commonScenarios: [
      {
        description: 'Top 5 products by revenue',
        params: { entries: [], limit: 5 },
        whenToUse: 'After sumRevenueByKey, before composeAnswer'
      }
    ],
    relatedTools: ['aggregate.sumRevenueByKey', 'aggregate.composeAnswer'],
    examples: [
      '{ entries: [], limit: 5 }'
    ],
    paramMappingHints: { entries: 'revenueMap' }
  },

  'aggregate.sumRevenue': {
    name: 'aggregate.sumRevenue',
    description: 'Sum total revenue from rows',
    inputSchema: SumRevenueInput,
    outputSchema: SumRevenueOutput,
    execute: async (params) => {
      const { rows, revenueOptions } = params;
      const totalRevenue = rows.reduce((sum: number, row: any) => {
        return sum + computeRevenue(row, revenueOptions);
      }, 0);

      return { totalRevenue, totalRows: rows.length };
    },
    usagePatterns: [
      'Use to calculate total revenue from fetched data',
      'Use for simple revenue totals',
      'Use before aggregate.computeATV for ATV calculations'
    ],
    commonScenarios: [
      {
        description: 'Total revenue calculation',
        params: { rows: [] },
        whenToUse: 'After any fetch tool to get total revenue'
      }
    ],
    relatedTools: ['tenzo.fetchRevenueCenters', 'aggregate.computeATV'],
    examples: [
      '{ rows: [] }'
    ]
  },

  'aggregate.computeATV': {
    name: 'aggregate.computeATV',
    description: 'Compute Average Transaction Value',
    inputSchema: ComputeATVInput,
    outputSchema: ComputeATVOutput,
    execute: async (params) => {
      const { totalRevenue, totalTickets } = params;
      const atv = totalTickets > 0 ? totalRevenue / totalTickets : 0;
      return { atv, totalRevenue, totalTickets };
    },
    usagePatterns: [
      'Use after aggregate.sumRevenue to calculate ATV',
      'Use for performance metrics and analysis',
      'Use to understand transaction value trends'
    ],
    commonScenarios: [
      {
        description: 'ATV calculation',
        params: { totalRevenue: 0, totalTickets: 0 },
        whenToUse: 'After sumRevenue and sumTickets calculations'
      }
    ],
    relatedTools: ['aggregate.sumRevenue', 'aggregate.sumTickets'],
    examples: [
      '{ totalRevenue: 0, totalTickets: 0 }'
    ]
  },

  'aggregate.composeAnswer': {
    name: 'aggregate.composeAnswer',
    description: 'Compose a final answer from analysis results',
    inputSchema: ComposeAnswerInput,
    outputSchema: ComposeAnswerOutput,
    execute: async (params) => {
      const { results, prompt } = params;
      
      // Extract key insights from the results
      let answer = `Analysis for: "${prompt}"\n\n`;

      // Build shared presentation context from prior results (totalRevenue, totalRows, dateRange)
      let totalRevenueCtx: number | undefined;
      let totalRowsCtx: number | undefined;
      let dateRangeCtx: { start?: string; end?: string } | undefined;
      for (const r of results) {
        if (r.name === 'aggregate.sumRevenueByKey') {
          const o: any = r.output;
          if (typeof o?.totalRevenue === 'number') totalRevenueCtx = o.totalRevenue;
          if (typeof o?.totalRows === 'number') totalRowsCtx = o.totalRows;
        }
        if (r.name === 'aggregate.detectTrends') {
          const o: any = r.output;
          if (o?.startDate || o?.endDate) {
            dateRangeCtx = { start: o.startDate, end: o.endDate };
          }
        }
        if (r.name.startsWith('tenzo.fetch')) {
          const o: any = r.output;
          if (Array.isArray(o?.rows)) totalRowsCtx = (totalRowsCtx ?? 0) + o.rows.length;
        }
      }

      // De-duplicate lines coming from presenters to avoid repeats
      const seen = new Set<string>();
      const emit = (line: string) => {
        const trimmed = (line || '').trim();
        if (!trimmed) return;
        if (seen.has(trimmed)) return;
        seen.add(trimmed);
        answer += trimmed + '\n';
      };

      for (const result of results) {
        const presenter = (tools as any)[result.name]?.present as ((o: any, ctx: { currency?: string; prompt?: string; totalRevenue?: number; totalRows?: number; dateRange?: { start?: string; end?: string } }) => string[]) | undefined;
        if (presenter) {
          const lines = presenter(result.output, { currency: 'GBP (£)', prompt, totalRevenue: totalRevenueCtx, totalRows: totalRowsCtx, dateRange: dateRangeCtx }) || [];
          for (const l of lines) emit(l);
        }
        // Print fetch window info if present
        if (result.name === 'info.fetchWindow' && result.output) {
          const w: any = result.output;
          const t = w.target ? ` (target ${w.target})` : '';
          emit(`🗓️ Window used: ${w.start} → ${w.end}${t}`);
        }
      }

      // No generic or hardcoded recommendations; only present data provided by tools
      return { answer };
    },
    usagePatterns: [
      'Use as the final step to compose answers from analysis results',
      'Use after trend analysis or other aggregations',
      'Use to provide insights and recommendations'
    ],
    commonScenarios: [
      {
        description: 'Compose answer from trend analysis',
        params: { results: [], prompt: '{{userQuestion}}' },
        whenToUse: 'After detectTrends or other analysis tools'
      }
    ],
    relatedTools: ['aggregate.detectTrends', 'aggregate.byDate', 'tenzo.fetchRevenueCenters'],
    examples: [
      '{ results: [], prompt: "What is the trend in daily revenue?" }'
    ]
  },

  'aggregate.comparePeriods': {
    name: 'aggregate.comparePeriods',
    description: 'Compare metrics between different time periods',
    inputSchema: ComparePeriodsInput,
    outputSchema: ComparePeriodsOutput,
    execute: async (params) => {
      const { metric, method } = params;
      return { metric, method };
    },
    usagePatterns: [
      'Use to compare performance between time periods',
      'Use for period-over-period analysis',
      'Use to identify trends and changes'
    ],
    commonScenarios: [
      {
        description: 'Period comparison',
        params: { metric: 'tickets', method: 'sum' },
        whenToUse: 'When user asks to compare different time periods'
      }
    ],
    relatedTools: ['tenzo.fetchTickets', 'aggregate.composeAnswer'],
    examples: [
      '{ metric: "tickets", method: "sum" }'
    ]
  },

  'aggregate.byDate': {
    name: 'aggregate.byDate',
    description: 'Aggregate data by date, combining multiple rows per date',
    inputSchema: ByDateInput,
    outputSchema: ByDateOutput,
    execute: async (params) => {
      const { data, metric, groupBy, groupKeys, revenueOptions } = params;
      const keys = Array.isArray(groupKeys) && groupKeys.length > 0 ? groupKeys : ['date'];
      // Normalize 'date' to source field 'date_of_business'
      const normalizedKeys = keys.map(k => (k === 'date' ? 'date_of_business' : k));

      type Bucket = {
        date: string;
        revenue: number;
        tickets: number;
        transactions: number;
        count: number;
        // carry grouping attrs optionally
        location_id?: any;
        revenue_center?: any;
      };

      const map = new Map<string, Bucket>();

      data.forEach((row: any) => {
        const date = String(row.date_of_business || row.date || 'unknown');
        const keyParts: Record<string, any> = { date };
        for (const k of normalizedKeys) {
          const val = k === 'date_of_business' ? date : row[k];
          keyParts[k] = val;
        }
        const mapKey = JSON.stringify(keyParts);
        if (!map.has(mapKey)) {
          map.set(mapKey, {
            date,
            revenue: 0,
            tickets: 0,
            transactions: 0,
            count: 0,
            location_id: row.location_id,
            revenue_center: row.revenue_center
          });
        }
        const bucket = map.get(mapKey)!;
        bucket.revenue += computeRevenue(row, revenueOptions);
        bucket.tickets += Number(row.number_transactions || 0);
        bucket.transactions += 1;
        bucket.count += 1;
      });

      const aggregated = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
      return { aggregated, metric, groupBy, totalRows: data.length };
    },
    usagePatterns: [
      'Use after fetching data to consolidate multiple rows per date',
      'Use before trend analysis to get daily totals',
      'Use when you need daily aggregated metrics'
    ],
    commonScenarios: [
      {
        description: 'Daily revenue consolidation',
        params: { data: [], metric: 'revenue', groupBy: 'date' },
        whenToUse: 'After fetchRevenueCenters, before detectTrends'
      }
    ],
    relatedTools: ['tenzo.fetchRevenueCenters', 'aggregate.detectTrends'],
    examples: [
      '{ data: [], metric: "revenue", groupBy: "date" }'
    ],
    present: (output) => {
      const total = Number(output.totalRows ?? 0);
      const rows = Array.isArray(output.aggregated) ? output.aggregated : [];
      const days = rows.length;
      // Count unique groups beyond date by (location_id, revenue_center)
      const groupSet = new Set<string>();
      rows.forEach((r: any) => {
        const tag = JSON.stringify({ loc: r.location_id ?? null, rc: r.revenue_center ?? null });
        groupSet.add(tag);
      });
      const groups = groupSet.size;
      const suffix = groups > 1 ? ` across ${groups} groups` : '';
      const lines: string[] = [`📊 Data Summary: Analyzed ${total} rows, consolidated into ${days} daily totals${suffix}.`];
      // If revenue metric present, compute a total revenue line
      const isRevenue = String(output.metric || '').toLowerCase() === 'revenue';
      if (isRevenue && rows.length > 0) {
        const sum = rows.reduce((acc: number, r: any) => acc + Number(r.revenue || 0), 0);
        const symbol = '£';
        if (rows.length === 1) {
          const d = rows[0].date || '';
          lines.push(`Total revenue${d ? ` (${d})` : ''}: ${symbol}${sum.toFixed(2)}`);
        } else {
          lines.push(`Total revenue: ${symbol}${sum.toFixed(2)}`);
        }
      }
      return lines;
    }
  },

  'aggregate.breakdownBy': {
    name: 'aggregate.breakdownBy',
    description: 'Break down totals by one or more dimensions and compute shares',
    inputSchema: z.object({
      data: z.array(z.any()).optional(),
      rows: z.array(z.any()).optional(),
      by: z.array(z.string()),
      metric: z.enum(['revenue', 'tickets'])
    }),
    outputSchema: z.object({
      total: z.number(),
      breakdown: z.array(z.object({ key: z.record(z.string(), z.any()), total: z.number(), share: z.number() })),
      by: z.array(z.string()),
      metric: z.string()
    }),
    execute: async (params) => {
      const { data, rows, by, metric } = params as any;
      const input = Array.isArray(data) && data.length ? data : (rows || []);
      const map = new Map<string, { key: Record<string, any>; total: number }>();
      let grand = 0;
      for (const r of input) {
        const keyObj: Record<string, any> = {};
        for (const k of by) keyObj[k] = (r as any)[k];
        const key = JSON.stringify(keyObj);
        let val = 0;
        if (metric === 'revenue') val = computeRevenue(r);
        else if (metric === 'tickets') val = Number((r as any).number_transactions ?? (r as any).tickets ?? 0);
        const cur = map.get(key) || { key: keyObj, total: 0 };
        cur.total += val;
        map.set(key, cur);
        grand += val;
      }
      const breakdownArr = Array.from(map.values()).map((e) => ({ key: e.key, total: e.total, share: grand > 0 ? e.total / grand : 0 }));
      return { total: grand, breakdown: breakdownArr, by, metric };
    },
    present: (output, { currency }) => {
      const lines: string[] = [];
      const symbol = currency?.includes('£') ? '£' : '';
      const total = Number(output.total ?? 0);
      const top = (output.breakdown || []).sort((a: any, b: any) => b.total - a.total).slice(0, 5);
      lines.push(`Breakdown (top ${top.length}) — total ${symbol}${total.toFixed(2)}`);
      top.forEach((b: any) => {
        const label = Object.entries(b.key).map(([k,v]) => `${k}=${String(v)}`).join(', ');
        lines.push(`- ${label}: ${symbol}${b.total.toFixed(2)} (${(b.share*100).toFixed(1)}%)`);
      });
      return lines;
    },
    usagePatterns: ['Use to segment totals by one or more dimensions'],
    commonScenarios: [{ description: 'Order type share', params: { by: ['order_type'], metric: 'revenue' }, whenToUse: 'User asks for delivery vs dine-in share' }],
    relatedTools: ['tenzo.fetchOrderTypes', 'aggregate.composeAnswer'],
    examples: ['{ data: [], by: ["order_type"], metric: "revenue" }']
  },

  // Generic comparison across 2+ series; each series can be a precomputed total or raw rows
  'aggregate.compareTotals': {
    name: 'aggregate.compareTotals',
    description: 'Compare totals across two or more series (current vs previous, or multiple labels)',
    inputSchema: z.object({
      series: z.array(z.object({
        label: z.string(),
        total: z.number().optional(),
        rows: z.array(z.any()).optional()
      })).min(2),
      metric: z.enum(['revenue', 'tickets']).default('revenue')
    }),
    outputSchema: z.object({
      metric: z.string(),
      results: z.array(z.object({ label: z.string(), total: z.number() })),
      baseline: z.string()
    }),
    execute: async (params) => {
      const { series, metric } = params as any;
      const totals: Array<{ label: string; total: number }> = series.map((s: any) => {
        if (typeof s.total === 'number') return { label: String(s.label), total: Number(s.total) };
        const rows: any[] = Array.isArray(s.rows) ? s.rows : [];
        let total = 0;
        if (metric === 'revenue') total = rows.reduce((acc, r) => acc + computeRevenue(r), 0);
        else if (metric === 'tickets') total = rows.reduce((acc, r) => acc + Number(r.number_transactions ?? r.tickets ?? 0), 0);
        return { label: String(s.label), total };
      });
      return { metric, results: totals, baseline: String(series[0].label) };
    },
    present: (output, { currency }) => {
      const symbol = currency?.includes('£') ? '£' : '';
      const res: Array<{ label: string; total: number }> = Array.isArray(output.results) ? output.results : [];
      if (res.length < 2) return [];
      const baseline = res[0];
      const lines: string[] = [];
      if (res.length === 2) {
        const other = res[1];
        const delta = other.total - baseline.total;
        const pct = baseline.total !== 0 ? (delta / baseline.total) * 100 : 0;
        lines.push(`${other.label} vs ${baseline.label}: ${symbol}${other.total.toFixed(2)} vs ${symbol}${baseline.total.toFixed(2)} (Δ ${symbol}${delta.toFixed(2)}, ${pct.toFixed(1)}%)`);
        return lines;
      }
      // Multi-series: show baseline then each comparison to baseline
      lines.push(`Baseline: ${baseline.label} = ${symbol}${baseline.total.toFixed(2)}`);
      for (let i = 1; i < res.length; i++) {
        const s = res[i];
        const delta = s.total - baseline.total;
        const pct = baseline.total !== 0 ? (delta / baseline.total) * 100 : 0;
        lines.push(`${s.label}: ${symbol}${s.total.toFixed(2)} (vs ${baseline.label}: Δ ${symbol}${delta.toFixed(2)}, ${pct.toFixed(1)}%)`);
      }
      return lines;
    },
    usagePatterns: [
      'Use to compare totals between periods or groups',
      'Use after aggregating revenue or tickets from multiple sources'
    ],
    commonScenarios: [
      { description: 'Compare current vs previous period', params: { series: [], metric: 'revenue' }, whenToUse: 'User asks for differences between periods' }
    ],
    relatedTools: ['aggregate.byDate', 'aggregate.sumRevenue', 'aggregate.composeAnswer'],
    examples: ['{ series: [{label:"last_tuesday", total: 1000},{label:"prev_tuesday", total: 900}], metric:"revenue" }'],
    tags: ['compare']
  },

  'aggregate.detectTrends': {
    name: 'aggregate.detectTrends',
    description: 'Detect trends in time-series data',
    inputSchema: DetectTrendsInput,
    outputSchema: DetectTrendsOutput,
    execute: async (params) => {
      const { data, metric, period, revenueOptions } = params;
      
      if (data.length < 2) {
        return { trend: 'insufficient_data', metric, period, dataPoints: data.length };
      }
      
      // Extract the metric values and sort by date
      const sortedData = data
        .map(row => {
          let value = 0;
          if (metric === 'revenue') {
            // Prefer pre-aggregated revenue if present
            if (typeof row.revenue === 'number') {
              value = row.revenue;
            } else {
              value = computeRevenue(row, revenueOptions);
            }
          } else if (metric === 'tickets') {
            value = typeof row.tickets === 'number' ? row.tickets : (row.number_transactions || 0);
          } else if (metric === 'transactions') {
            value = 1; // Each row represents one transaction
          } else {
            // Fallback to the metric field if it exists
            value = row[metric] || 0;
          }

          return {
            date: new Date(row.date_of_business || row.date),
            value: value
          };
        })
        .sort((a, b) => a.date.getTime() - b.date.getTime());
      
      if (sortedData.length < 2) {
        return { trend: 'insufficient_data', metric, period, dataPoints: sortedData.length };
      }
      
      // Simple linear trend detection
      const first = sortedData[0].value;
      const last = sortedData[sortedData.length - 1].value;
      const change = last - first;
      const changePercent = first !== 0 ? (change / first) * 100 : 0;
      const startDate = sortedData[0].date.toISOString().slice(0, 10);
      const endDate = sortedData[sortedData.length - 1].date.toISOString().slice(0, 10);
      
      let trend = 'stable';
      if (changePercent > 5) trend = 'increasing';
      else if (changePercent < -5) trend = 'decreasing';
      
      return { trend, metric, period, dataPoints: sortedData.length, changeAbs: change, changePct: changePercent, startDate, endDate, startValue: first, endValue: last };
    },
    usagePatterns: [
      'Use after aggregate.byDate to analyze trends in daily data',
      'Use to detect increasing, decreasing, or stable trends',
      'Use for revenue, tickets, or transaction trend analysis'
    ],
    commonScenarios: [
      {
        description: 'Daily revenue trend analysis',
        params: { data: [], metric: 'revenue', period: 'daily' },
        whenToUse: 'After aggregate.byDate with revenue data'
      }
    ],
    relatedTools: ['aggregate.byDate', 'tenzo.fetchRevenueCenters', 'aggregate.composeAnswer'],
    examples: [
      '{ data: [], metric: "revenue", period: "daily" }'
    ],
    present: (output) => {
      const lines: string[] = [];
      const t = String(output.trend ?? 'unknown');
      const pts = Number(output.dataPoints ?? 0);
      const metric = String(output.metric ?? 'metric');
      const abs = typeof output.changeAbs === 'number' ? output.changeAbs : undefined;
      const pct = typeof output.changePct === 'number' ? output.changePct : undefined;
      const window = output.startDate && output.endDate ? ` (${output.startDate} → ${output.endDate})` : '';
      const startVal = typeof output.startValue === 'number' ? output.startValue : undefined;
      const endVal = typeof output.endValue === 'number' ? output.endValue : undefined;
      const values = startVal !== undefined && endVal !== undefined ? ` £${startVal.toFixed(2)} → £${endVal.toFixed(2)}` : '';
      const deltaPart = (abs !== undefined && pct !== undefined) ? ` (Δ £${abs.toFixed(2)}, ${pct.toFixed(1)}%)` : '';
      if (t === 'increasing') lines.push(`📈 Trend: ${metric}${window}${values}${deltaPart} (n=${pts}).`);
      else if (t === 'decreasing') lines.push(`📉 Trend: ${metric}${window}${values}${deltaPart} (n=${pts}).`);
      else if (t === 'stable') lines.push(`➡️ Trend: ${metric}${window}${values}${deltaPart} (n=${pts}).`);
      return lines;
    }
  }
};

export { tools };

// Helper function to get tool by name
export function getTool(name: string): Tool | undefined {
  return tools[name];
}

// Helper function to get all available tool names
export function getAvailableTools(): string[] {
  return Object.keys(tools);
}

// Helper function to get tool descriptions for LLM
export function getToolDescriptions(): Array<{ name: string; description: string; signature: string; usagePatterns: string[]; examples: string[]; relatedTools: string[] }> {
  return Object.values(tools).map(tool => ({
    name: tool.name,
    description: tool.description,
    signature: `${tool.name} { ${Object.keys((tool.inputSchema as any)._def.shape || {}).join(', ')} }`,
    usagePatterns: tool.usagePatterns,
    examples: tool.examples,
    relatedTools: tool.relatedTools
  }));
}

// Helper function to get tool usage patterns for LLM
export function getToolUsagePatterns(): Array<{ name: string; patterns: string[]; scenarios: any[]; examples: string[] }> {
  return Object.values(tools).map(tool => ({
    name: tool.name,
    patterns: tool.usagePatterns,
    scenarios: tool.commonScenarios,
    examples: tool.examples
  }));
}

// Helper function to get tool relationships for LLM
export function getToolRelationships(): Array<{ name: string; relatedTools: string[] }> {
  return Object.values(tools).map(tool => ({
    name: tool.name,
    relatedTools: tool.relatedTools
  }));
}
