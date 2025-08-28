import { z } from 'zod';
import type { SlotHints } from './slotExtractor';
import { resolveDateIntent } from './dateResolver';

export type PlanStep = { tool: string; params: Record<string, unknown> };
export type Plan = {
	version: string;
	intent: string;
	steps: PlanStep[];
	explanation: string;
	assumptions?: string[];
	data_scope?: { dates?: { start?: string; end?: string }; entities?: string[] };
	metrics?: string[];
	post_processing?: string;
};

export type ValidationResult = {
	plan: Plan;
	issues: string[];
	confidence: number;
	missing_info?: string[];
};

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function validateAndNormalizePlan(plan: Plan, hints: SlotHints): ValidationResult {
	const issues: string[] = [];
	let confidence = (hints as any).confidence ?? 0.5;
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const resolved = resolveDateIntent(hints.dateIntent, today);

	if (!Array.isArray(plan.steps) || plan.steps.length === 0) {
		issues.push('no_steps');
		return { plan, issues, confidence, missing_info: ['steps'] };
	}

	// Ensure first step is a fetch
	const first = plan.steps[0];
	if (!first.tool.startsWith('tenzo.fetch')) {
		issues.push('first_step_not_fetch');
	}

  // If prompt contains location/area names, insert a resolveContext step before the first fetch
  const needsResolve = (hints.locationNames && hints.locationNames.length > 0) || (hints.areaNames && hints.areaNames.length > 0);
  if (needsResolve) {
    const resolveStep: PlanStep = {
      tool: 'tenzo.resolveContext',
      params: { merchantId: (plan.data_scope as any)?.entities?.[0] || '', locationNames: hints.locationNames, areaNames: hints.areaNames }
    };
    plan.steps = [resolveStep, ...plan.steps];
    confidence += 0.05;
  }

	// Fill/normalize aggregate and fetch params
  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];
    if (step.tool === 'aggregate.byDate') {
			const params: any = step.params || {};
      // Normalize groupBy/groupKeys: if planner emitted array in groupBy, move to groupKeys
      if (Array.isArray(params.groupBy)) {
        const arr: string[] = params.groupBy;
        params.groupKeys = Array.isArray(params.groupKeys) && params.groupKeys.length ? params.groupKeys : arr;
        // Prefer temporal primary key
        const temporal = arr.find(k => ['date','month','week','date_of_business'].includes(String(k)));
        params.groupBy = temporal || 'date';
        issues.push('normalized_groupBy_array');
        confidence += 0.05;
      }
      // Merge hint groupKeys (union)
      if (Array.isArray(hints.groupKeys) && hints.groupKeys.length) {
        const set = new Set<string>(Array.isArray(params.groupKeys) ? params.groupKeys : []);
        hints.groupKeys.forEach(k => set.add(k));
        params.groupKeys = Array.from(set);
      }
      // Default primary temporal grouping if missing but groupKeys present
      if (!params.groupBy && Array.isArray(params.groupKeys) && params.groupKeys.length) {
        const temporal = params.groupKeys.find((k: string) => ['date','month','week','date_of_business'].includes(String(k)));
        params.groupBy = temporal || 'date';
      }
			// Enforce a single temporal key and order groupKeys as [temporal, ...nonTemporal]
			if (Array.isArray(params.groupKeys) && params.groupKeys.length) {
				const gk: string[] = params.groupKeys;
				const temporalPreferred = gk.includes('month') ? 'month' : (gk.includes('week') ? 'week' : (gk.includes('date') ? 'date' : (gk.includes('date_of_business') ? 'date_of_business' : (['month','week','date','date_of_business'].includes(params.groupBy) ? params.groupBy : 'date'))));
				const nonTemporal = gk.filter((k: string) => !['date','week','month','date_of_business'].includes(String(k)));
				params.groupKeys = [temporalPreferred, ...nonTemporal.filter((v, i, a) => a.indexOf(v) === i)];
				params.groupBy = temporalPreferred;
			}
			// If the window is large (>60 days) and grouping includes location_id, prefer monthly granularity
			// BUT do not override explicit 'week' if present in hints or params
			try {
				const fetchStep = plan.steps.find(s => s.tool.startsWith('tenzo.fetch'));
				const p: any = fetchStep?.params || {};
				if (p.startDate && p.endDate) {
					const start = new Date(String(p.startDate));
					const end = new Date(String(p.endDate));
					const days = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
					const includesLocation = Array.isArray(params.groupKeys) && params.groupKeys.includes('location_id');
					const noMonth = !Array.isArray(params.groupKeys) || !params.groupKeys.includes('month');
					const explicitWeek = (Array.isArray(params.groupKeys) && params.groupKeys.includes('week')) || params.groupBy === 'week' || (Array.isArray(hints.groupKeys) && hints.groupKeys.includes('week'));
					if (includesLocation && noMonth && days > 60 && !explicitWeek) {
						const others = Array.isArray(params.groupKeys) ? params.groupKeys.filter((k: string) => k !== 'date' && k !== 'week' && k !== 'date_of_business') : ['location_id'];
						params.groupKeys = ['month', ...others];
						params.groupBy = 'month';
					}
				}
			} catch {}
			if (params.metric === undefined && hints.metric) {
				params.metric = hints.metric;
				confidence += 0.05;
			}
			if (hints.revenueOptions) {
				params.revenueOptions = { ...(params.revenueOptions || {}), ...hints.revenueOptions };
			}
			step.params = params;
		}
    if (step.tool.startsWith('tenzo.fetch')) {
      const params: any = step.params || {};
      if (!params.locationIds && needsResolve) params.locationIds = [];
      if (!params.areaIds && needsResolve) params.areaIds = [];
      const anyHints: any = hints as any;
      if (Array.isArray(anyHints.locationIds) && anyHints.locationIds.length > 0) {
        params.locationIds = anyHints.locationIds;
      }
      if (Array.isArray(anyHints.areaIds) && anyHints.areaIds.length > 0) {
        params.areaIds = anyHints.areaIds;
      }
      step.params = params;
    }
    if (step.tool === 'aggregate.detectTrends') {
      const params: any = step.params || {};
      if (!params.period) {
        params.period = 'daily';
        confidence += 0.05;
      }
      if (!params.metric && hints.metric) {
        params.metric = hints.metric;
      }
      step.params = params;
    }
		if (step.tool === 'aggregate.sumRevenueByKey' || step.tool === 'aggregate.sumRevenue') {
			const params: any = step.params || {};
			if (hints.revenueOptions) {
				params.revenueOptions = { ...(params.revenueOptions || {}), ...hints.revenueOptions };
				step.params = params;
			}
		}
	}

  // Date normalization via resolver
  if (resolved) {
    for (const step of plan.steps) {
      if (step.tool.startsWith('tenzo.fetch')) {
        const p: any = step.params || {};
        if (!p.startDate || !p.endDate) {
          p.startDate = resolved.start;
          p.endDate = resolved.end;
          step.params = p;
          confidence += 0.05;
        }
      }
    }
  }

  // Single-day routing: respect grouping. If grouping by location, use per-location fetch and join names.
  if (hints.dateIntent === 'yesterday' || hints.dateIntent === 'today') {
    const merchantId = (plan.data_scope as any)?.entities?.[0] || '';
    const ymd = resolved?.target || resolved?.end || iso(todayUtc);
    const rebuilt: PlanStep[] = [];
    const firstIsResolve = plan.steps[0]?.tool === 'tenzo.resolveContext';
    if (firstIsResolve) rebuilt.push(plan.steps[0]);
    const wantsLocation = Array.isArray(hints.groupKeys) && hints.groupKeys.includes('location_id');
    if (wantsLocation) {
      rebuilt.push({ tool: 'tenzo.fetchRevenueCentersPerLocation', params: { merchantId, startDate: ymd, endDate: ymd } });
      const byParams: any = { metric: (hints.metric || 'revenue'), groupBy: 'date', groupKeys: ['date','location_id'] };
      if (hints.revenueOptions && hints.metric === 'revenue') byParams.revenueOptions = hints.revenueOptions as any;
      rebuilt.push({ tool: 'aggregate.byDate', params: byParams });
      rebuilt.push({ tool: 'tenzo.fetchLocations', params: { merchantId } });
      rebuilt.push({ tool: 'aggregate.joinLocationNames', params: { rows: [], locations: [] } });
      rebuilt.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: plan.explanation || 'Daily by location' } });
    } else {
      rebuilt.push({ tool: 'tenzo.fetchSalesDay', params: { merchantId, startDate: ymd, endDate: ymd } });
      rebuilt.push({ tool: 'aggregate.byDate', params: { data: [], metric: (hints.metric || 'revenue') } });
      rebuilt.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: plan.explanation || 'Daily summary' } });
    }
    plan.steps = rebuilt;
    confidence += 0.1;
  }

	// Sanity dates (unchanged)
  for (const step of plan.steps) {
    if (step.tool.startsWith('tenzo.fetch')) {
      const p: any = step.params || {};
      if (p.endDate && new Date(p.endDate) > todayUtc) {
        issues.push('endDate_in_future');
        p.endDate = iso(todayUtc);
        step.params = p;
      }
      if (p.endDate && p.endDate === iso(todayUtc) && !p.includePartial) {
        const endD = new Date(todayUtc);
        endD.setUTCDate(endD.getUTCDate() - 1);
        p.endDate = iso(endD);
        step.params = p;
      }
    }
  }

	// Ensure terminal composeAnswer
	const hasCompose = plan.steps.some(s => s.tool === 'aggregate.composeAnswer');
	if (!hasCompose) {
		plan.steps.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: plan.explanation || 'Answer' } });
		issues.push('appended_compose');
	}

	// Ensure joinLocationNames is present and placed AFTER aggregation when grouping by location
	try {
		const byDate = plan.steps.find(s => s.tool === 'aggregate.byDate');
		const byParams: any = byDate?.params || {};
		const gk: string[] = Array.isArray(byParams.groupKeys) ? byParams.groupKeys : [];
		const multiDim = gk.length >= 2;
		if (multiDim) {
			const dim = gk[1];
			const needsLocNames = dim === 'location_id';
			if (needsLocNames) {
				// If first fetch is the unfiltered revenue_center and we need location breakdown, swap to per-location fetch
				const firstIdx = plan.steps.findIndex(s => s.tool.startsWith('tenzo.fetch'));
				if (firstIdx >= 0 && plan.steps[firstIdx].tool === 'tenzo.fetchRevenueCenters') {
					const p: any = plan.steps[firstIdx].params || {};
					plan.steps[firstIdx] = { tool: 'tenzo.fetchRevenueCentersPerLocation', params: { merchantId: p.merchantId, startDate: p.startDate, endDate: p.endDate } };
					issues.push('swapped_to_per_location_fetch');
				}
				// Ensure locations are fetched (place after first fetch)
				if (!plan.steps.some(s => s.tool === 'tenzo.fetchLocations')) {
					const merchant = (plan.data_scope as any)?.entities?.[0] || '';
					const fetchIdx = plan.steps.findIndex(s => s.tool.startsWith('tenzo.fetch'));
					if (fetchIdx >= 0) {
						plan.steps.splice(fetchIdx + 1, 0, { tool: 'tenzo.fetchLocations', params: { merchantId: merchant } });
						issues.push('inserted_fetch_locations');
					}
				}
				// Place join right after byDate so it enriches aggregated rows
				const byIdx = plan.steps.findIndex(s => s.tool === 'aggregate.byDate');
				if (byIdx >= 0 && !plan.steps.some(s => s.tool === 'aggregate.joinLocationNames')) {
					plan.steps.splice(byIdx + 1, 0, { tool: 'aggregate.joinLocationNames', params: { rows: [], locations: [] } });
					issues.push('inserted_location_name_join');
				}
			}
		}
	} catch {}

	return { plan: { ...plan, steps: plan.steps }, issues, confidence, missing_info: issues.length ? issues : undefined };
}


