// Deterministic prompt slot extractor

export type Metric = 'revenue' | 'tickets' | 'transactions' | 'customers';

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
	dateIntent?: 'last7d' | 'last30d' | 'yesterday' | 'lastWeek' | 'lastMonth' | 'last3months' | 'last6months' | 'last12months' | 'today' | 'ytd' | 'thisQuarter' | 'lastQuarter' | 'custom';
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
  else if (containsAny(p, ['customers', 'covers', 'guests', 'guest count'])) metric = 'customers';
  else if (containsAny(p, ['tickets'])) metric = 'tickets';
	else if (containsAny(p, ['transactions'])) metric = 'transactions';
	else confidence -= 0.1;

	// Grouping detection - merge cues
	const groups = new Set<string>();
	if (containsAny(p, ['by location', 'per location', 'by site', 'per site', 'by store', 'per store'])) {
		groups.add('date'); groups.add('location_id');
	}
	if (containsAny(p, ['by revenue center', 'per revenue center', 'by revenue_center'])) {
		groups.add('date'); groups.add('revenue_center');
	}
	if (containsAny(p, ['by month', 'per month', 'monthly', 'month over month'])) {
		groups.add('month');
	}
	if (containsAny(p, ['by week', 'per week', 'weekly', 'week over week'])) {
		groups.add('week');
	}
	if (containsAny(p, ['by day', 'per day', 'daily', 'day over day'])) {
		groups.add('date');
	}
	let groupKeys: string[] | undefined = groups.size ? Array.from(groups) : undefined;

	// Revenue options - improved pattern matching
	const revenueOptions: RevenueOptions = {};
	if (containsAny(p, ['exclude vat', 'net of vat', 'before vat', 'ex vat', 'excluding vat', 'without vat'])) {
		revenueOptions.includeVAT = false;
	} else if (containsAny(p, ['incl vat', 'include vat', 'gross', 'including vat', 'with vat'])) {
		revenueOptions.includeVAT = true;
	}
	if (containsAny(p, ['exclude service', 'exclude service charge', 'no service', 'excluding service', 'without service'])) {
		revenueOptions.includeServiceCharge = false;
	} else if (containsAny(p, ['include service', 'include service charge', 'including service', 'with service'])) {
		revenueOptions.includeServiceCharge = true;
	}
	if (containsAny(p, ['include discounts', 'with discounts', 'including discounts'])) {
		revenueOptions.includeDiscounts = true;
	} else if (containsAny(p, ['exclude discounts', 'without discounts', 'ignore discounts', 'excluding discounts'])) {
		revenueOptions.includeDiscounts = false;
	}
	if (containsAny(p, ['include comps', 'with comps', 'including comps'])) {
		revenueOptions.includeComps = true;
	} else if (containsAny(p, ['exclude comps', 'without comps', 'ignore comps', 'excluding comps'])) {
		revenueOptions.includeComps = false;
	}

	// Date intent
	let dateIntent: SlotHints['dateIntent'] | undefined;
	if (containsAny(p, ['6 months', 'six months', 'for 6 months', 'last 6 months', 'past 6 months'])) {
		dateIntent = 'last6months';
	} else if (containsAny(p, ['3 months', 'three months', 'for 3 months', 'last 3 months', 'past 3 months'])) {
		dateIntent = 'last3months';
	} else if (containsAny(p, ['12 months', 'twelve months', 'for 12 months', 'last 12 months', 'past 12 months', 'last year', 'past year'])) {
		dateIntent = 'last12months';
	}
	else if (containsAny(p, ['this year', 'current year', 'year to date', 'ytd'])) {
		dateIntent = 'ytd';
	} else if (containsAny(p, ['this quarter', 'current quarter', 'quarter to date', 'qtd'])) {
		dateIntent = 'thisQuarter';
	} else if (containsAny(p, ['last quarter', 'previous quarter'])) {
		dateIntent = 'lastQuarter';
	}
	else if (containsAny(p, ['last 7 days', 'past 7 days', 'previous 7 days', 'last seven days', 'last week', 'past week'])) {
		dateIntent = 'lastWeek';
	} else if (containsAny(p, ['last 30 days', 'past 30 days', 'last month', 'past month'])) {
		dateIntent = 'lastMonth';
	} else if (containsAny(p, ['yesterday', 'yesterdays'])) {
		dateIntent = 'yesterday';
	} else if (containsAny(p, ['today', 'todays', 'this day'])) {
		dateIntent = 'today';
	} else if (containsAny(p, ['this week', 'current week'])) {
		dateIntent = 'last7d';
	} else if (containsAny(p, ['this month', 'current month'])) {
		dateIntent = 'last30d';
	} else {
		confidence -= 0.05;
	}

  if (!metric) missing.push('metric');

  const raw = (prompt || '').trim();
  const quoted = Array.from(raw.matchAll(/"([^\"]{2,})"/g)).map((m) => m[1].trim());
  const locationMatches = Array.from(raw.matchAll(/\b(?:at|in)\s+([A-Za-z][A-Za-z\s\-]{1,50})\b/g));
  const afterAt = locationMatches.map((m) => {
    let location = m[1].trim();
    const delimiters = [
      /\b(?:excluding|excluding|exclude|without|no|not)\b/i,
      /\b(?:including|including|include|with|plus)\b/i,
      /\b(?:last week|last month|last year|yesterday|today|this week|this month|this year|current year|year to date|ytd|this quarter|last quarter|previous quarter|current quarter|quarter to date|qtd)\b/i,
      /\b(?:revenue|sales|tickets|customers|transactions)\b/i
    ];
    for (const delimiter of delimiters) {
      const match = location.match(delimiter);
      if (match) { location = location.substring(0, match.index).trim(); break; }
    }
    return location;
  }).filter(Boolean);
  let rawLocationNames = [...new Set([...quoted, ...afterAt])].filter(Boolean);
  const temporalPhrases = [
    'this year','current year','year to date','ytd','last year','past year',
    'this month','current month','last month','past month',
    'this week','current week','last week','past week',
    'this quarter','current quarter','last quarter','previous quarter','quarter to date','qtd',
    'yesterday','today','last 7 days','last 30 days'
  ];
  rawLocationNames = rawLocationNames.filter((loc) => !temporalPhrases.includes(loc.toLowerCase()));
  // Drop interval phrases like "last 3 months", "past 2 weeks" mistakenly captured as locations
  const temporalIntervalRe = /\b(?:last|past)\s+\d+\s+(?:day|days|week|weeks|month|months|year|years)\b/i;
  rawLocationNames = rawLocationNames.filter((loc) => !temporalIntervalRe.test(loc));
  // Also drop lone temporal tokens
  rawLocationNames = rawLocationNames.filter((loc) => !/^last$|^past$|^this$|^current$/i.test(loc.trim()));
  // Drop phrases clearly not location names
  rawLocationNames = rawLocationNames.filter((loc) => {
    const s = loc.toLowerCase();
    if (s.includes('last day')) return false;
    if (s.includes('by location')) return false;
    if (s.includes('last week') || s.includes('last month') || s.includes('last year')) return false;
    return true;
  });
  const splitLocations: string[] = [];
  for (const location of rawLocationNames) {
    if (location.includes(' and ') || location.includes(' or ') || location.includes(' vs ') || location.includes(' versus ')) {
      const parts = location.split(/\s+(?:and|or|vs|versus)\s+/i);
      splitLocations.push(...parts.map(p => p.trim()).filter(Boolean));
    } else {
      splitLocations.push(location);
    }
  }
  const locationNames = [...new Set(splitLocations)].filter(Boolean);

	if (metric) confidence += 0.2;
	if (dateIntent) confidence += 0.15;
	if (locationNames && locationNames.length > 0) confidence += 0.15;
	if (groupKeys) confidence += 0.1;
	if (Object.keys(revenueOptions).length > 0) confidence += 0.1;
	if (!metric) confidence -= 0.2;
	if (!dateIntent) confidence -= 0.1;
	if (metric && dateIntent && locationNames && locationNames.length > 0) confidence += 0.1;
	if (confidence > 1) confidence = 1;
	if (confidence < 0) confidence = 0;

  return { metric, groupKeys, revenueOptions: Object.keys(revenueOptions).length ? revenueOptions : undefined, dateIntent, locationNames: locationNames.length ? locationNames : undefined, confidence, missing };
}


// Orchestrated extractor that merges deterministic and LLM suggestions
export async function extractSlotsWithLLM(prompt: string, opts?: { disableLLM?: boolean }): Promise<SlotHints & { meta?: any }> {
  const baseline = extractSlots(prompt);
  const disable = opts?.disableLLM || process.env.RUNREQ_NO_LLM_SLOTS === '1' || process.env.TENZO_DISABLE_LLM_SLOTS === '1';
  if (disable) return baseline;
  try {
    const { fillSlotsWithLLM } = await import('./llm/slotFiller');
    const llm = await fillSlotsWithLLM(prompt, baseline);
    if (!llm) return baseline;
    const merged: SlotHints = { ...baseline } as any;
    const conflicts: string[] = [];
    // Prefer LLM for metric/dateIntent when provided
    if (llm.metric) (merged as any).metric = llm.metric;
    if (llm.dateIntent) (merged as any).dateIntent = llm.dateIntent as any;
    // Merge groupKeys as a union
    if (Array.isArray(llm.groupKeys) && llm.groupKeys.length) {
      const base = Array.isArray(merged.groupKeys) ? merged.groupKeys : [];
      const set = new Set<string>([...base, ...llm.groupKeys]);
      merged.groupKeys = Array.from(set);
    }
    // Prefer LLM for locationNames to avoid deterministic mis-parsing (e.g., "last 3 months")
    if (Array.isArray(llm.locationNames) && llm.locationNames.length) {
      merged.locationNames = llm.locationNames;
    }
    // Merge revenueOptions with LLM taking precedence per key
    if (llm.revenueOptions) {
      merged.revenueOptions = { ...(merged.revenueOptions || {}), ...llm.revenueOptions } as any;
    }
    // Track conflicts (best-effort)
    if (baseline.metric && llm.metric && baseline.metric !== llm.metric) conflicts.push('metric');
    if (baseline.dateIntent && llm.dateIntent && baseline.dateIntent !== llm.dateIntent) conflicts.push('dateIntent');
    if ((llm as any).topN && !(merged as any).topN) (merged as any).topN = (llm as any).topN;
    // No storage for targetDimension in SlotHints; keep in meta
    const needsClarification = Boolean(llm.needsClarification) || conflicts.length > 0;
    const meta = { source: 'merged', llmConfidence: llm.confidence ?? 0.0, conflicts, targetDimension: llm.targetDimension, clarification: llm.clarification };
    return { ...merged, meta, confidence: merged.confidence, missing: merged.missing };
  } catch {
    return baseline;
  }
}


