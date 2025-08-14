// Deterministic prompt slot extractor

export type Metric = 'revenue' | 'tickets' | 'transactions';

export type RevenueOptions = {
	includeVAT?: boolean;
	includeServiceCharge?: boolean;
	includeDiscounts?: boolean;
	includeComps?: boolean;
};

export type SlotHints = {
	metric?: Metric;
	groupKeys?: string[];
	revenueOptions?: RevenueOptions;
	dateIntent?: 'last7d' | 'last30d' | 'yesterday' | 'lastWeek' | 'lastMonth' | 'today' | 'custom';
	locationNames?: string[];
	areaNames?: string[];
	confidence: number; // 0..1
	missing: string[];
};

function normalize(text: string): string {
	return (text || '')
		.toLowerCase()
		.replace(/[\u2018\u2019]/g, "'")
		.replace(/[\u201C\u201D]/g, '"')
		.replace(/[^a-z0-9\s_\-]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function containsAny(hay: string, needles: string[]): boolean {
	return needles.some((n) => hay.includes(n));
}

export function extractSlots(prompt: string): SlotHints {
	const p = normalize(prompt);
	const missing: string[] = [];
	let confidence = 0.6;

	// Metric detection
	let metric: Metric | undefined;
	if (containsAny(p, ['revenue', 'sales', 'takings', 'turnover'])) metric = 'revenue';
	else if (containsAny(p, ['tickets', 'covers'])) metric = 'tickets';
	else if (containsAny(p, ['transactions'])) metric = 'transactions';
	else confidence -= 0.1;

	// Grouping detection
	let groupKeys: string[] | undefined;
	if (containsAny(p, ['by location', 'per location', 'by site', 'per site', 'by store', 'per store'])) {
		groupKeys = ['date', 'location_id'];
	}
	if (containsAny(p, ['by revenue center', 'per revenue center', 'by revenue_center'])) {
		groupKeys = ['date', 'revenue_center'];
	}

	// Revenue options
	const revenueOptions: RevenueOptions = {};
	if (containsAny(p, ['exclude vat', 'net of vat', 'before vat', 'ex vat'])) revenueOptions.includeVAT = false;
	if (containsAny(p, ['incl vat', 'include vat', 'gross'])) revenueOptions.includeVAT = true;
	if (containsAny(p, ['exclude service', 'exclude service charge', 'no service'])) revenueOptions.includeServiceCharge = false;
	if (containsAny(p, ['include service', 'include service charge'])) revenueOptions.includeServiceCharge = true;
	if (containsAny(p, ['include discounts', 'with discounts'])) revenueOptions.includeDiscounts = true;
	if (containsAny(p, ['exclude discounts', 'without discounts', 'ignore discounts'])) revenueOptions.includeDiscounts = false;
	if (containsAny(p, ['include comps', 'with comps'])) revenueOptions.includeComps = true;
	if (containsAny(p, ['exclude comps', 'without comps', 'ignore comps'])) revenueOptions.includeComps = false;

	// Date intent (basic)
	let dateIntent: SlotHints['dateIntent'] | undefined;
	if (containsAny(p, ['last 7 days', 'past 7 days', 'previous 7 days', 'last seven days'])) dateIntent = 'last7d';
	else if (containsAny(p, ['last 30 days', 'past 30 days'])) dateIntent = 'last30d';
	else if (containsAny(p, ['yesterday'])) dateIntent = 'yesterday';
	else if (containsAny(p, ['last week'])) dateIntent = 'lastWeek';
	else if (containsAny(p, ['last month'])) dateIntent = 'lastMonth';
	else if (containsAny(p, ['today', 'todays'])) dateIntent = 'today';
	else confidence -= 0.05;

	// Confidence heuristics
	if (metric) confidence += 0.15;
	if (groupKeys) confidence += 0.1;
	if (Object.keys(revenueOptions).length > 0) confidence += 0.05;
	if (dateIntent) confidence += 0.05;
	if (confidence > 1) confidence = 1;
	if (confidence < 0) confidence = 0;

  if (!metric) missing.push('metric');

  // Heuristic pull for candidate names from raw prompt
  const raw = (prompt || '').trim();
  const quoted = Array.from(raw.matchAll(/"([^\"]{2,})"/g)).map((m) => m[1].trim());
  const afterAt = Array.from(raw.matchAll(/\b(?:at|in|for)\s+([A-Za-z][A-Za-z\s\-]{1,40})\b/g)).map((m) => m[1].trim());
  const locationNames = [...new Set([...quoted, ...afterAt])].filter(Boolean);

  return {
		metric,
		groupKeys,
		revenueOptions: Object.keys(revenueOptions).length ? revenueOptions : undefined,
		dateIntent,
		locationNames: locationNames.length ? locationNames : undefined,
		confidence,
		missing,
	};
}


