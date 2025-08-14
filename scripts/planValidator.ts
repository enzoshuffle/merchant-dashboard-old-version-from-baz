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
	let confidence = hints.confidence ?? 0.5;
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

	// Fill metric on aggregate.byDate if missing and hints.metric available
  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];
    if (step.tool === 'aggregate.byDate') {
			const params: any = step.params || {};
			if (params.metric === undefined && hints.metric) {
				params.metric = hints.metric;
				confidence += 0.05;
			}
			if (!params.groupKeys && hints.groupKeys) {
				params.groupKeys = hints.groupKeys;
				confidence += 0.05;
			}
			if (hints.revenueOptions) {
				params.revenueOptions = { ...(params.revenueOptions || {}), ...hints.revenueOptions };
			}
			step.params = params;
		}
    // Flow overrides from hints directly into fetch steps when present
    if (step.tool.startsWith('tenzo.fetch')) {
      const params: any = step.params || {};
      // If a preceding resolve step exists, add placeholders that executor can fulfill via paramMappingHints
      if (!params.locationIds && needsResolve) params.locationIds = [];
      if (!params.areaIds && needsResolve) params.areaIds = [];
      // Hard overrides from hints if provided (e.g., CLI --locationId)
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
        // Default to daily when analyzing by date
        params.period = 'daily';
        confidence += 0.05;
      }
      // Carry metric hint if missing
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

  // Robust routing: for single-day daily intents (yesterday/today) prefer sales/day
  if (hints.dateIntent === 'yesterday' || hints.dateIntent === 'today') {
    const merchantId = (plan.data_scope as any)?.entities?.[0] || '';
    const ymd = resolved?.target || resolved?.end || iso(todayUtc);
    const rebuilt: PlanStep[] = [];
    const firstIsResolve = plan.steps[0]?.tool === 'tenzo.resolveContext';
    if (firstIsResolve) rebuilt.push(plan.steps[0]);
    rebuilt.push({ tool: 'tenzo.fetchSalesDay', params: { merchantId, startDate: ymd, endDate: ymd } });
    rebuilt.push({ tool: 'aggregate.byDate', params: { data: [], metric: (hints.metric || 'revenue') } });
    rebuilt.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: plan.explanation || 'Daily summary' } });
    plan.steps = rebuilt;
    confidence += 0.1;
  }

	// Basic sanity: end <= today
	for (const step of plan.steps) {
		if (step.tool.startsWith('tenzo.fetch')) {
			const p: any = step.params || {};
      if (p.endDate && new Date(p.endDate) > todayUtc) {
				issues.push('endDate_in_future');
				p.endDate = iso(todayUtc);
				step.params = p;
			}
      // Exclude partial today unless explicitly requested
      if (p.endDate && p.endDate === iso(todayUtc) && !p.includePartial) {
        const endD = new Date(todayUtc);
        endD.setUTCDate(endD.getUTCDate() - 1);
        p.endDate = iso(endD);
        step.params = p;
      }
		}
	}

	// Ensure terminal presentable step: append composeAnswer if missing
	const hasCompose = plan.steps.some(s => s.tool === 'aggregate.composeAnswer');
	if (!hasCompose) {
		plan.steps.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: plan.explanation || 'Answer' } });
		issues.push('appended_compose');
	}

	return { plan: { ...plan, steps: plan.steps }, issues, confidence, missing_info: issues.length ? issues : undefined };
}


