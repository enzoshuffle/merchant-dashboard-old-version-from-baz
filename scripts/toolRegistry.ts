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
  metric: z.enum(['revenue', 'tickets', 'transactions', 'customers']).default('revenue'),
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
    metric: z.enum(['revenue', 'tickets', 'transactions', 'customers']),
  period: z.enum(['daily', 'weekly', 'monthly']),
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
    paramMappingHints: { locationIds: 'resolvedLocationIds' },
    tags: ['tickets', 'volume', 'trends', 'temporal'],
    inputKinds: ['dateRange', 'merchantId', 'locationIds'],
    preferredFor: { ticketAnalysis: true, volumeTrends: true, temporalComparison: true }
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
    paramMappingHints: {},
    tags: ['product', 'sales', 'performance', 'analysis'],
    inputKinds: ['dateRange', 'merchantId', 'productCategory'],
    preferredFor: { productAnalysis: true, topNProducts: true, categoryPerformance: true }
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
    relatedTools: ['aggregate.breakdownBy', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123", date: "2025-08-14" }'
    ],
    tags: ['time', 'hourly', 'peakHours', 'operational'],
    inputKinds: ['singleDate', 'merchantId'],
    preferredFor: { hourlyAnalysis: true, peakHours: true, operationalPlanning: true }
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
    relatedTools: ['aggregate.breakdownBy', 'aggregate.composeAnswer'],
    examples: [
      '{ merchantId: "merchant123" }'
    ],
    tags: ['location', 'discovery', 'reference', 'metadata'],
    inputKinds: ['merchantId'],
    preferredFor: { locationDiscovery: true, locationReference: true, locationBreakdown: true }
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
    relatedTools: ['aggregate.breakdownBy', 'aggregate.composeAnswer'],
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
    relatedTools: ['aggregate.breakdownBy', 'aggregate.composeAnswer'],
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

  // Fetch revenue center rows per location and merge
  'tenzo.fetchRevenueCentersPerLocation': {
    name: 'tenzo.fetchRevenueCentersPerLocation',
    description: 'Fetch revenue center data for a date range by querying each location separately and merging',
    inputSchema: z.object({ merchantId: z.string(), startDate: z.string(), endDate: z.string() }),
    outputSchema: z.object({ rows: z.array(z.any()) }),
    execute: async (params) => {
      const { merchantId, startDate, endDate } = params as any;
      // Get locations (ids only)
      const locs = await fetchLocations({ merchantId });
      const locIds: string[] = (Array.isArray(locs) ? locs : []).map((l: any) => String(l?.id ?? l?.location_id)).filter(Boolean);
      const allRows: any[] = [];
      // Query per location (sequential to respect rate limits; can be parallelized if needed)
      for (const id of locIds) {
        try {
          const rows = await fetchRevenueCenters({ merchantId, date_from: startDate, date_to: endDate, locationIds: [id] } as any);
          // Ensure location_id is present and normalized
          for (const r of rows || []) {
            // Always stamp the filtered location id so downstream grouping and joins are correct
            (r as any).location_id = id;
            allRows.push(r);
          }
        } catch {
          // ignore failed location fetch
        }
      }
      return { rows: allRows };
    },
    usagePatterns: [
      'Use when you need per-location breakdown and unfiltered endpoints return consolidated ids'
    ],
    commonScenarios: [
      { description: 'Sales by location and month', params: { merchantId: '{{merchantId}}', startDate: '{{start}}', endDate: '{{end}}' }, whenToUse: 'When grouping includes location_id' }
    ],
    relatedTools: ['aggregate.byDate','tenzo.fetchLocations','aggregate.joinLocationNames'],
    examples: [
      '{ merchantId: "merchant123", startDate: "2025-08-01", endDate: "2025-08-31" }'
    ],
    present: (output) => {
      const count = Array.isArray(output.rows) ? output.rows.length : 0;
      return [`📥 Data Source: Fetched ${count} records from per-location revenue_center queries.`];
    },
    tags: ['location', 'revenue', 'breakdown', 'perLocation', 'dataFetch'],
    inputKinds: ['dateRange', 'merchantId'],
    preferredFor: { locationBreakdown: true, perLocationAnalysis: true, revenueByLocation: true },
    paramMappingHints: { rows: 'rows' }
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

      const byDateRes = results.find((r: any) => r?.name === 'aggregate.byDate');
      const byDateOut: any = byDateRes?.output || {};
      // Use aggregated rows for grouping and totals; use joined rows only as a source of names
      const joinRes = results.find((r: any) => r?.name === 'aggregate.joinLocationNames');
      const joinedRows: any[] = Array.isArray((joinRes as any)?.output?.rows) ? (joinRes as any).output.rows : [];
      const joinDiag: any = (joinRes as any)?.output?._diagnostics;
      if (joinDiag && typeof joinDiag.missing === 'number') {
        emit(`Name join coverage: matched ${joinDiag.matched}/${(joinDiag.uniqueIds||[]).length} (missing ${joinDiag.missing})`);
        if (Array.isArray(joinDiag.missingIds) && joinDiag.missingIds.length) emit(`Missing ids: ${joinDiag.missingIds.join(', ')}`);
      }
      const aggregatedRows: any[] = Array.isArray(byDateOut?.aggregated) ? byDateOut.aggregated : [];
      // Build a name map location_id -> location_name from joined rows
      const nameMap = new Map<string, string>();
      for (const jr of joinedRows) {
        const id = String((jr as any).location_id ?? '');
        const nm = String((jr as any).location_name ?? '').trim();
        if (id && nm) nameMap.set(id, nm);
      }
      const inferTemporalKey = (rows: any[]): string | undefined => {
        if (!rows || rows.length === 0) return undefined;
        if (rows[0].month) return 'month';
        if (rows[0].week) return 'week';
        if (rows[0].date) return 'date';
        return undefined;
      };
      const temporalKey = byDateOut?.groupBy || inferTemporalKey(aggregatedRows);
      const multiDim = Array.isArray(aggregatedRows) && aggregatedRows.length > 0 && aggregatedRows.some(r => (r.location_id !== undefined)) && Boolean(temporalKey);

      const hasTable = Array.isArray(results) && results.some((r: any) => r?.name === 'aggregate.toTable');
      for (const result of results) {
        const presenter = (tools as any)[result.name]?.present as ((o: any, ctx: { currency?: string; prompt?: string; totalRevenue?: number; totalRows?: number; dateRange?: { start?: string; end?: string } }) => string[]) | undefined;
        const suppress = (hasTable && (result.name === 'aggregate.topN' || result.name === 'aggregate.sumRevenueByKey' || result.name === 'aggregate.breakdownBy')) || (multiDim && result.name === 'aggregate.byDate');
        if (presenter && !suppress) {
          const lines = presenter(result.output, { currency: 'GBP (£)', prompt, totalRevenue: totalRevenueCtx, totalRows: totalRowsCtx, dateRange: dateRangeCtx }) || [];
          for (const l of lines) emit(l);
        }
        // Print fetch window info if present
        if (result.name === 'info.fetchWindow' && result.output) {
          const w: any = result.output;
          const t = w.target ? ` (target ${w.target})` : '';
          emit(`🗓️ Window used: ${w.start} → ${w.end}${t}`);
        }
        if (result.name === 'aggregate.compareTotals') {
          emit('Calculation: Compared totals across series using requested metric.');
        }
        if (result.name === 'aggregate.byDate' && String((result.output as any).metric || '').toLowerCase() === 'customers') {
          emit('Note: Using guest_count for customers. If unavailable in the dataset, results may be zero.');
        }
      }

      // Custom multi-dimensional breakdown (Month/Week/Date × Location)
      if (multiDim && temporalKey) {
        const groups = new Map<string, any[]>();
        for (const r of aggregatedRows) {
          const key = String((r as any)[temporalKey]);
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key)!.push(r);
        }
        const symbol = '£';
        const periodKeys = Array.from(groups.keys()).sort();
        for (const per of periodKeys) {
          const rows = groups.get(per) || [];
          const total = rows.reduce((a, r) => a + Number((r as any).revenue || 0), 0);
          emit(`${per}: ${symbol}${total.toFixed(2)}`);
          const sorted = rows.sort((a: any, b: any) => Number(b.revenue || 0) - Number(a.revenue || 0));
          for (let i = 0; i < sorted.length; i++) {
            const rr: any = sorted[i];
            const locId = String(rr.location_id ?? '');
            const loc = (nameMap.get(locId) && nameMap.get(locId)!.trim().length > 0) ? nameMap.get(locId)! : (locId || 'unknown');
            emit(`  ${loc}: ${symbol}${Number(rr.revenue || 0).toFixed(2)}`);
          }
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
      // Normalize grouping keys to handle temporal grouping
      const normalizedKeys = keys.map(k => {
        if (k === 'date') return 'date_of_business';
        if (k === 'month') return 'month';
        if (k === 'week') return 'week';
        return k;
      });

      type Bucket = {
        date: string;
        month?: string;
        week?: string;
        revenue: number;
        tickets: number;
        transactions: number;
        count: number;
        // carry grouping attrs optionally
        location_id?: any;
        revenue_center?: any;
        // enriched labels where available
        location_name?: string;
      };

      const map = new Map<string, Bucket>();

      data.forEach((row: any) => {
        const date = String(row.date_of_business || row.date || 'unknown');
        const keyParts: Record<string, any> = {};
        
        for (const k of normalizedKeys) {
          let val;
          if (k === 'date_of_business') {
            val = date;
          } else if (k === 'month') {
            // Extract month key (YYYY-MM format)
            val = date.substring(0, 7); // "2025-02", "2025-03", etc.
          } else if (k === 'week') {
            // Extract week key (YYYY-WW format)
            const dateObj = new Date(date);
            const year = dateObj.getFullYear();
            const week = Math.ceil((dateObj.getTime() - new Date(year, 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
            val = `${year}-W${week.toString().padStart(2, '0')}`;
          } else {
            val = row[k];
          }
          keyParts[k] = val;
        }
        const mapKey = JSON.stringify(keyParts);
        if (!map.has(mapKey)) {
          const bucket: Bucket = {
            date,
            revenue: 0,
            tickets: 0,
            transactions: 0,
            count: 0,
            location_id: row.location_id,
            revenue_center: row.revenue_center,
            location_name: typeof row.location_name === 'string' ? row.location_name : undefined
          };
          
          // Add month/week keys if they exist in keyParts
          if (keyParts.month) bucket.month = keyParts.month;
          if (keyParts.week) bucket.week = keyParts.week;
          
          map.set(mapKey, bucket);
        }
        const bucket = map.get(mapKey)!;
        bucket.revenue += computeRevenue(row, revenueOptions);
        bucket.tickets += Number(row.number_transactions || 0);
        bucket.transactions += 1;
        bucket.count += 1;
      });

      const aggregated = Array.from(map.values()).map(b => ({
        ...b,
        customers: Number((b as any).customers ?? 0) // placeholder if later populated
      })).sort((a, b) => {
        // Sort by the primary grouping key
        if (keys.includes('month') && a.month && b.month) {
          return a.month.localeCompare(b.month);
        }
        if (keys.includes('week') && a.week && b.week) {
          return a.week.localeCompare(b.week);
        }
        return a.date.localeCompare(b.date);
      });
      // Emit normalized groupBy for downstream presenters: if keys includes month/week/date, reflect that
      const primaryTemporal = keys.includes('month') ? 'month' : (keys.includes('week') ? 'week' : (keys.includes('date') ? 'date' : (groupBy || 'date')));
      return { aggregated, metric, groupBy: primaryTemporal, totalRows: data.length };
    },
    usagePatterns: [
      'Use to consolidate multiple rows per date into daily totals',
      'Use after fetching revenue center or sales day data',
      'Use to group by date + additional dimensions like location_id'
    ],
    commonScenarios: [
      { description: 'Daily revenue totals', params: { data: [], metric: 'revenue' }, whenToUse: 'After fetching revenue data' },
      { description: 'Daily tickets by location', params: { data: [], groupKeys: ['date', 'location_id'], metric: 'tickets' }, whenToUse: 'When grouping includes location_id' }
    ],
    relatedTools: ['tenzo.fetchRevenueCentersPerLocation','tenzo.fetchSalesDay','aggregate.joinLocationNames'],
    examples: [
      '{ data: [], metric: "revenue", groupKeys: ["date", "location_id"] }'
    ],
    paramMappingHints: { data: 'rows' },
    tags: ['aggregation', 'grouping', 'temporal', 'revenue', 'tickets'],
    inputKinds: ['dataArray', 'groupKeys', 'metric'],
    preferredFor: { dataAggregation: true, temporalGrouping: true, revenueAnalysis: true }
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

  // Enrich rows with human-readable location names using fetched locations
  'aggregate.joinLocationNames': {
    name: 'aggregate.joinLocationNames',
    description: 'Join location names into rows using a locations reference list',
    inputSchema: z.object({ rows: z.array(z.any()), locations: z.array(z.any()) }),
    outputSchema: z.object({ rows: z.array(z.any()) }),
    execute: async (params) => {
      const { rows, locations } = params as any;
      const norm = (v: any) => String(v);
      const idOf = (x: any) => x?.id ?? x?.location_id ?? x?.uuid ?? x?.code;
      const nameOf = (x: any) => String(x?.name ?? x?.display_name ?? x?.title ?? x?.label ?? x?.location_name ?? '');
      const map = new Map<any, string>();
      for (const loc of (locations || [])) {
        map.set(norm(idOf(loc)), nameOf(loc));
      }
      const out = (rows || []).map((r: any) => {
        const id = norm((r as any).location_id);
        const nm = map.get(id);
        return nm ? { ...r, location_name: nm } : r;
      });
      // Diagnostics: compute match coverage
      const uniqueIds = new Set<string>((rows || []).map((r: any) => norm(r.location_id)).filter(Boolean));
      const matched = Array.from(uniqueIds).filter((id) => map.has(id));
      const missing = Array.from(uniqueIds).filter((id) => !map.has(id));
      return { rows: out, _diagnostics: { uniqueIds: Array.from(uniqueIds), matched: matched.length, missing: missing.length, missingIds: missing } } as any;
    },
    usagePatterns: ['Use to display location names instead of ids in tables'],
    commonScenarios: [{ description: 'Attach location names', params: { rows: [], locations: [] }, whenToUse: 'After byDate with location_id grouping' }],
    relatedTools: ['tenzo.fetchLocations','aggregate.byDate','aggregate.toTable'],
    examples: ['{ rows: [], locations: [] }'],
    paramMappingHints: { rows: 'aggregated', locations: 'rows' },
    tags: ['location', 'enrichment', 'join', 'humanReadable'],
    inputKinds: ['aggregatedRows', 'locationReference'],
    preferredFor: { locationEnrichment: true, humanReadableOutput: true, locationBreakdown: true }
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
          } else if (metric === 'customers') {
            value = Number((row as any).guest_count ?? 0);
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
      'Use after aggregate.byDate to analyze trends in daily, weekly, or monthly data',
      'Use to detect increasing, decreasing, or stable trends',
      'Use for revenue, tickets, or transaction trend analysis'
    ],
    commonScenarios: [
      {
        description: 'Daily revenue trend analysis',
        params: { data: [], metric: 'revenue', period: 'daily' },
        whenToUse: 'After aggregate.byDate with revenue data'
      },
      {
        description: 'Monthly revenue trend analysis',
        params: { data: [], metric: 'revenue', period: 'monthly' },
        whenToUse: 'After aggregate.byDate with monthly grouped data'
      }
    ],
    relatedTools: ['aggregate.byDate', 'tenzo.fetchRevenueCenters', 'aggregate.composeAnswer'],
    examples: [
      '{ data: [], metric: "revenue", period: "daily" }',
      '{ data: [], metric: "revenue", period: "monthly" }'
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

// Additional aggregate helpers
const SumTicketsInput = z.object({
  rows: z.array(z.any())
});

const SumTicketsOutput = z.object({
  totalTickets: z.number(),
  totalRows: z.number()
});

const WindowedCompareInput = z.object({
  current: z.object({ label: z.string(), total: z.number().optional(), rows: z.array(z.any()).optional() }),
  previous: z.object({ label: z.string(), total: z.number().optional(), rows: z.array(z.any()).optional() }),
  metric: z.enum(['revenue','tickets']).default('revenue')
});

const WindowedCompareOutput = z.object({
  currentLabel: z.string(),
  previousLabel: z.string(),
  currentTotal: z.number(),
  previousTotal: z.number(),
  deltaAbs: z.number(),
  deltaPct: z.number()
});

const ShareOfTotalInput = z.object({
  entries: z.record(z.string(), z.number())
});

const ShareOfTotalOutput = z.object({
  shares: z.array(z.object({ key: z.string(), value: z.number(), share: z.number() })),
  total: z.number()
});

const DownsampleInput = z.object({
  data: z.array(z.any()),
  maxPoints: z.number().default(30),
  method: z.enum(['sum','avg']).default('sum'),
  dateKey: z.string().default('date_of_business')
});

const DownsampleOutput = z.object({
  data: z.array(z.any()),
  kept: z.number(),
  reducedFrom: z.number()
});

const ToTableInput = z.object({
  rows: z.array(z.any()).optional(),
  entries: z.record(z.string(), z.number()).optional(),
  breakdown: z.array(z.any()).optional(),
  topN: z.array(z.any()).optional(),
  columns: z.array(z.object({
    key: z.string(),
    header: z.string(),
    align: z.enum(['left','right']).optional(),
    format: z.enum(['currency','number','percent','string']).optional()
  })),
  sortBy: z.object({ key: z.string(), dir: z.enum(['asc','desc']).default('desc') }).optional(),
  rowLimit: z.number().optional(),
  currency: z.enum(['GBP','USD']).optional(),
  compact: z.boolean().optional(),
  minColWidth: z.number().optional(),
  maxColWidth: z.number().optional(),
  totals: z.object({ enabled: z.boolean(), keys: z.array(z.string()).optional() }).optional()
});

const ToTableOutput = z.object({
  table: z.string(),
  rowsShown: z.number(),
  rowsOmitted: z.number().optional()
});

Object.assign(tools, {
  'aggregate.sumTickets': {
    name: 'aggregate.sumTickets',
    description: 'Sum total tickets from rows',
    inputSchema: SumTicketsInput,
    outputSchema: SumTicketsOutput,
    execute: async (params) => {
      const rows: any[] = params.rows || [];
      const totalTickets = rows.reduce((acc, r) => acc + Number(r.number_transactions ?? r.tickets ?? 0), 0);
      return { totalTickets, totalRows: rows.length };
    },
    usagePatterns: ['Use to calculate total tickets from fetched data'],
    commonScenarios: [{ description: 'Total tickets calculation', params: { rows: [] }, whenToUse: 'After any fetch tool' }],
    relatedTools: ['aggregate.sumRevenue','aggregate.computeATV'],
    examples: ['{ rows: [] }']
  },
  'aggregate.windowedCompare': {
    name: 'aggregate.windowedCompare',
    description: 'Compare current vs previous window totals and compute delta/percent',
    inputSchema: WindowedCompareInput,
    outputSchema: WindowedCompareOutput,
    execute: async (params) => {
      const { current, previous, metric } = params as any;
      const cur = typeof current.total === 'number' ? current.total : (Array.isArray(current.rows) ? (metric === 'revenue' ? current.rows.reduce((a: number, r: any) => a + computeRevenue(r), 0) : current.rows.reduce((a: number, r: any) => a + Number(r.number_transactions ?? r.tickets ?? 0), 0)) : 0);
      const prev = typeof previous.total === 'number' ? previous.total : (Array.isArray(previous.rows) ? (metric === 'revenue' ? previous.rows.reduce((a: number, r: any) => a + computeRevenue(r), 0) : previous.rows.reduce((a: number, r: any) => a + Number(r.number_transactions ?? r.tickets ?? 0), 0)) : 0);
      const deltaAbs = cur - prev;
      const deltaPct = prev !== 0 ? (deltaAbs / prev) * 100 : 0;
      return { currentLabel: String(current.label), previousLabel: String(previous.label), currentTotal: cur, previousTotal: prev, deltaAbs, deltaPct };
    },
    usagePatterns: ['Use for current vs previous comparisons'],
    commonScenarios: [{ description: 'WTD vs prior WTD', params: { current: { label: 'current', rows: [] }, previous: { label: 'previous', rows: [] }, metric: 'revenue' }, whenToUse: 'Period-over-period comparisons' }],
    relatedTools: ['aggregate.byDate','aggregate.compareTotals','aggregate.composeAnswer'],
    examples: ['{ current: {label:"this_week", total: 1000}, previous: {label:"last_week", total: 900}, metric: "revenue" }'],
    present: (output, { currency }) => {
      const symbol = currency?.includes('£') ? '£' : '';
      const d = Number(output.deltaAbs || 0);
      const p = Number(output.deltaPct || 0);
      return [`${output.currentLabel} vs ${output.previousLabel}: ${symbol}${output.currentTotal.toFixed(2)} vs ${symbol}${output.previousTotal.toFixed(2)} (Δ ${symbol}${d.toFixed(2)}, ${p.toFixed(1)}%)`];
    }
  },
  'aggregate.shareOfTotal': {
    name: 'aggregate.shareOfTotal',
    description: 'Compute share (%) for entries map',
    inputSchema: ShareOfTotalInput,
    outputSchema: ShareOfTotalOutput,
    execute: async (params) => {
      const entries = params.entries || {};
      const total = Object.values(entries).reduce((a: number, v: any) => a + Number(v || 0), 0);
      const shares = Object.entries(entries)
        .map(([k, v]) => ({ key: k, value: Number(v || 0), share: total > 0 ? Number(v || 0) / total : 0 }))
        .sort((a, b) => b.value - a.value);
      return { shares, total };
    },
    usagePatterns: ['Use after sumRevenueByKey to compute contribution shares'],
    commonScenarios: [{ description: 'Product revenue shares', params: { entries: {} }, whenToUse: 'After creating a revenue map' }],
    relatedTools: ['aggregate.sumRevenueByKey','aggregate.topN','aggregate.composeAnswer'],
    examples: ['{ entries: {"Item A": 1200, "Item B": 800} }']
  },
  'aggregate.downsampleTimeSeries': {
    name: 'aggregate.downsampleTimeSeries',
    description: 'Reduce datapoints to fit within context window using stride bucket',
    inputSchema: DownsampleInput,
    outputSchema: DownsampleOutput,
    execute: async (params) => {
      const { data, maxPoints, method, dateKey } = params as any;
      const n = Array.isArray(data) ? data.length : 0;
      if (n <= maxPoints) return { data, kept: n, reducedFrom: n };
      const stride = Math.ceil(n / maxPoints);
      const out: any[] = [];
      for (let i = 0; i < n; i += stride) {
        const bucket = data.slice(i, i + stride);
        const first = bucket[0] || {};
        const agg: any = { ...first };
        // Aggregate known numeric fields
        const sum = (arr: any[], key: string) => arr.reduce((a, r) => a + Number(r?.[key] || 0), 0);
        const avg = (arr: any[], key: string) => (arr.length ? sum(arr, key) / arr.length : 0);
        const keys = ['revenue','tickets','number_transactions'];
        for (const k of keys) {
          const val = method === 'avg' ? avg(bucket, k) : sum(bucket, k);
          if (!isNaN(val) && val !== 0) agg[k] = val;
        }
        // Keep representative date
        if (first[dateKey]) agg[dateKey] = first[dateKey];
        out.push(agg);
      }
      return { data: out, kept: out.length, reducedFrom: n };
    },
    usagePatterns: ['Use before detectTrends when datapoints exceed limits'],
    commonScenarios: [{ description: 'Downsample long daily series to 30 points', params: { data: [], maxPoints: 30 }, whenToUse: 'Large time ranges' }],
    relatedTools: ['aggregate.byDate','aggregate.detectTrends'],
    examples: ['{ data: [], maxPoints: 30 }']
  },
  'aggregate.toTable': {
    name: 'aggregate.toTable',
    description: 'Render deterministic ASCII table from rows or entries',
    inputSchema: ToTableInput,
    outputSchema: ToTableOutput,
    execute: async (params) => {
      const { rows, entries, breakdown, topN, columns, sortBy, rowLimit, currency, compact, minColWidth, maxColWidth, totals } = params as any;
      // Normalize data source
      let data: any[] = [];
      if (Array.isArray(rows) && rows.length) data = rows;
      else if (entries && Object.keys(entries).length) data = Object.entries(entries).map(([k,v]) => ({ key: k, value: Number(v) }));
      else if (Array.isArray(breakdown) && breakdown.length) data = breakdown.map((b: any) => ({ ...b.key, total: b.total, share: b.share }));
      else if (Array.isArray(topN) && topN.length) data = topN.map((t: any) => ({ key: t.key, value: t.value }));
      const limit = Math.max(1, Math.min(100, Number(rowLimit || 10)));
      // Sorting
      let sorted = data.slice();
      if (sortBy && sortBy.key) {
        const dir = String(sortBy.dir || 'desc').toLowerCase() === 'asc' ? 1 : -1;
        sorted.sort((a, b) => {
          const av = a[sortBy.key];
          const bv = b[sortBy.key];
          const an = typeof av === 'number' ? av : (typeof av === 'string' ? av.length : 0);
          const bn = typeof bv === 'number' ? bv : (typeof bv === 'string' ? bv.length : 0);
          return dir * (an < bn ? -1 : an > bn ? 1 : 0);
        });
      }
      const sliced = sorted.slice(0, limit);
      const omitted = Math.max(0, sorted.length - sliced.length);
      // If no data, return an empty table with headers only
      if (sliced.length === 0) {
        const widths0 = columns.map((c: any) => Math.max(3, String(c.header || '').length));
        const sep0 = '+-' + widths0.map((w: number) => '-'.repeat(w)).join('-+-') + '-+';
        const aligns0 = columns.map((c: any) => (c.align || (c.format && c.format !== 'string' ? 'right' : 'left')));
        const header0 = '| ' + columns.map((c: any, i: number) => (String(c.header || '')).padEnd(widths0[i], ' ')).join(' | ') + ' |';
        const table0 = [sep0, header0, sep0].join('\n');
        return { table: table0, rowsShown: 0, rowsOmitted: omitted };
      }
      // Projection fallback: if provided column keys don't exist on data rows, map shapes into requested columns
      const firstRow = sliced[0] || {};
      const allKeysExist = columns.every((c: any) => Object.prototype.hasOwnProperty.call(firstRow, c.key));
      let projected = sliced;
      if (!allKeysExist) {
        // Heuristics: identify label-like and numeric-like columns
        const labelIdx = columns.findIndex((c: any) => !c.format || c.format === 'string');
        const numericIdx = columns.findIndex((c: any) => c.format === 'currency' || c.format === 'number' || c.format === 'percent');
        const dataKeys = Object.keys(firstRow);
        const preferredLabels = ['product','menuitem','product_category_name','order_type','location_name','location','location_id','revenue_center','key','name'];
        const foundLabelKey = preferredLabels.find(k => dataKeys.includes(k));
        const findFirstStringKey = () => dataKeys.find(k => typeof (firstRow as any)[k] === 'string');
        const buildLabel = (row: any) => {
          const k = foundLabelKey || findFirstStringKey();
          if (k) return String(row[k] ?? '');
          // fallback: join first 1-2 non-numeric fields
          const parts: string[] = [];
          for (const key of dataKeys) {
            const v = row[key];
            if (typeof v === 'string' && parts.length < 2) parts.push(v);
          }
          return parts.join(' ') || '';
        };
        const pickNumeric = (row: any, wantPercent: boolean) => {
          if (wantPercent) return typeof row.share === 'number' ? row.share : 0;
          if (typeof row.value === 'number') return row.value;
          if (typeof row.total === 'number') return row.total;
          if (typeof row.share === 'number') return row.share; // fallback
          return 0;
        };
        projected = sliced.map((r: any) => {
          const o: any = {};
          columns.forEach((c: any, idx: number) => {
            if (idx === labelIdx) {
              o[c.key] = buildLabel(r);
            } else if (idx === numericIdx) {
              const wantPct = c.format === 'percent';
              o[c.key] = pickNumeric(r, wantPct);
            } else {
              // Try direct copy if key exists; else leave blank
              o[c.key] = r[c.key] ?? '';
            }
          });
          return o;
        });
      }
      // Formatting
      const minW = Math.max(3, Number(minColWidth || (compact ? 4 : 6)));
      const maxW = Math.max(minW, Number(maxColWidth || (compact ? 24 : 32)));
      const sym = currency === 'USD' ? '$' : '£';
      const fmt = (v: any, col: any): string => {
        const f = col.format || 'string';
        if (f === 'currency') {
          const n = Number(v || 0);
          return `${sym}${n.toFixed(2)}`;
        }
        if (f === 'number') return String(Number(v || 0).toFixed(2));
        if (f === 'percent') return `${(Number(v || 0) * 100).toFixed(1)}%`;
        return String(v ?? '');
      };
      // Compute widths
      const widths = columns.map((c: any) => Math.min(maxW, Math.max(minW, String(c.header || '').length)));
      projected.forEach((row) => {
        columns.forEach((c: any, idx: number) => {
          const s = fmt(row[c.key], c);
          widths[idx] = Math.min(maxW, Math.max(widths[idx], s.length));
        });
      });
      const pad = (s: string, w: number, align: 'left'|'right') => {
        if (s.length > w) return s.slice(0, Math.max(0, w - 1)) + '…';
        const padLen = w - s.length;
        return align === 'right' ? ' '.repeat(padLen) + s : s + ' '.repeat(padLen);
      };
      const line = (cells: string[], aligns: ('left'|'right')[]) => {
        return '| ' + cells.map((c, i) => pad(c, widths[i], aligns[i])).join(' | ') + ' |';
      };
      const sep = '+-' + widths.map((w: number) => '-'.repeat(w)).join('-+-') + '-+';
      const aligns = columns.map((c: any) => (c.align || (c.format && c.format !== 'string' ? 'right' : 'left')));
      const header = line(columns.map((c: any) => c.header), aligns);
      const rowsOut = projected.map((r) => line(columns.map((c: any) => fmt(r[c.key], c)), aligns));
      // Totals row (optional)
      if (totals?.enabled) {
        const tvals = columns.map((c: any) => {
          if (!totals.keys || totals.keys.includes(c.key)) {
            const sum = sliced.reduce((acc, row) => acc + (typeof row[c.key] === 'number' ? Number(row[c.key]) : 0), 0);
            return fmt(sum, c);
          }
          return '';
        });
        rowsOut.push(line(tvals, aligns));
      }
      const table = [sep, header, sep, ...rowsOut, sep].join('\n');
      return { table, rowsShown: sliced.length, rowsOmitted: omitted };
    },
    usagePatterns: ['Use to present a list/breakdown as a compact, deterministic table'],
    commonScenarios: [{ description: 'Top N table', params: { rows: [], columns: [] }, whenToUse: 'After aggregation like topN or breakdownBy' }],
    relatedTools: ['aggregate.topN','aggregate.breakdownBy','aggregate.composeAnswer'],
    examples: ['{ rows: [], columns: [{key:"key", header:"Item"},{key:"value", header:"Revenue", format:"currency"}] }'],
    present: (output) => {
      const t = String(output.table || '').trim();
      return t ? [t] : [];
    },
    paramMappingHints: { topN: 'topN', breakdown: 'breakdown', rows: 'rows' },
    tags: ['presentation', 'table', 'formatting', 'output'],
    inputKinds: ['aggregatedRows', 'columnSpec', 'formattingOptions'],
    preferredFor: { tableOutput: true, humanReadable: true, finalPresentation: true }
  }
});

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

// Tool Discovery Functions - Actually use the metadata!
export function findToolsByTags(tags: string[]): Tool[] {
  return Object.values(tools).filter(tool => 
    Array.isArray(tool.tags) && 
    tags.some(tag => tool.tags!.includes(tag))
  );
}

export function findToolsByCapability(capability: string): Tool[] {
  return Object.values(tools).filter(tool => 
    tool.preferredFor && 
    tool.preferredFor[capability] === true
  );
}

export function findToolsForInput(inputType: string): Tool[] {
  return Object.values(tools).filter(tool => 
    Array.isArray(tool.inputKinds) && 
    tool.inputKinds.includes(inputType)
  );
}

export function findToolsForOutput(outputType: string): Tool[] {
  // Look for tools that produce the expected output structure
  return Object.values(tools).filter(tool => {
    if (!tool.outputSchema) return false;
    
    // Check if output schema matches expected type
    const schemaShape = (tool.outputSchema as any)._def?.shape || {};
    const hasOutputType = Object.keys(schemaShape).some(key => 
      key === outputType || key.includes(outputType)
    );
    
    return hasOutputType;
  });
}

// WORKFLOW DISCOVERY - Find complete tool chains!
export function discoverWorkflow(requirements: {
  intent: string;
  dataType?: string;
  outputFormat?: string;
  needsEnrichment?: boolean;
}): Array<{ tool: string; params: any; reason: string }> {
  const workflow: Array<{ tool: string; params: any; reason: string }> = [];
  
  // Step 1: Find data fetching tools
  if (requirements.intent.includes('location') || requirements.intent.includes('by location')) {
    const locationTools = findToolsByTags(['location', 'locationBreakdown', 'perLocation']);
    if (locationTools.length > 0) {
      workflow.push({
        tool: locationTools[0].name,
        params: { merchantId: 'merchantId', startDate: 'startDate', endDate: 'endDate' },
        reason: 'Location breakdown requires per-location data fetching'
      });
    }
  } else {
    // Default to general revenue data
    const generalTools = findToolsByTags(['revenue', 'dataFetch']);
    if (generalTools.length > 0) {
      workflow.push({
        tool: generalTools[0].name,
        params: { merchantId: 'merchantId', startDate: 'startDate', endDate: 'endDate' },
        reason: 'General revenue data fetching'
      });
    }
  }
  
  // Step 2: Find aggregation tools
  if (requirements.intent.includes('by date') || requirements.intent.includes('trend')) {
    const aggregationTools = findToolsByTags(['aggregation', 'grouping', 'temporal']);
    if (aggregationTools.length > 0) {
      workflow.push({
        tool: aggregationTools[0].name,
        params: { data: [], metric: 'revenue', groupKeys: ['date'] },
        reason: 'Temporal aggregation for date-based analysis'
      });
    }
  } else if (requirements.intent.includes('by location')) {
    const aggregationTools = findToolsByTags(['aggregation', 'grouping']);
    if (aggregationTools.length > 0) {
      workflow.push({
        tool: aggregationTools[0].name,
        params: { data: [], metric: 'revenue', groupKeys: ['date', 'location_id'] },
        reason: 'Multi-dimensional aggregation for location breakdown'
      });
    }
  }
  
  // Step 3: Find enrichment tools (if needed)
  if (requirements.needsEnrichment || requirements.intent.includes('location')) {
    const enrichmentTools = findToolsByTags(['location', 'enrichment', 'join']);
    if (enrichmentTools.length > 0) {
      workflow.push({
        tool: enrichmentTools[0].name,
        params: { rows: [], locations: [] },
        reason: 'Enrich location data with human-readable names'
      });
    }
  }
  
  // Step 4: Find presentation tools
  const presentationTools = findToolsByTags(['presentation', 'table', 'output']);
  if (presentationTools.length > 0) {
    workflow.push({
      tool: presentationTools[0].name,
      params: { rows: [], columns: ['Date', 'Location', 'Revenue'] },
      reason: 'Present results in readable table format'
    });
  }
  
  return workflow;
}

export function discoverToolsForWorkflow(requirements: {
  tags?: string[];
  capability?: string;
  inputType?: string;
  outputType?: string;
}): Tool[] {
  let candidates = Object.values(tools);
  
  if (requirements.tags && requirements.tags.length > 0) {
    candidates = candidates.filter(tool => 
      Array.isArray(tool.tags) && 
      requirements.tags!.some(tag => tool.tags!.includes(tag))
    );
  }
  
  if (requirements.capability) {
    candidates = candidates.filter(tool => 
      tool.preferredFor && 
      tool.preferredFor[requirements.capability!] === true
    );
  }
  
  if (requirements.inputType) {
    candidates = candidates.filter(tool => 
      Array.isArray(tool.inputKinds) && 
      tool.inputKinds.includes(requirements.inputType!)
    );
  }
  
  if (requirements.outputType) {
    candidates = candidates.filter(tool => {
      if (!tool.outputSchema) return false;
      const schemaShape = (tool.outputSchema as any)._def?.shape || {};
      return Object.keys(schemaShape).some(key => 
        key === requirements.outputType || key.includes(requirements.outputType!)
      );
    });
  }
  
  return candidates;
}
