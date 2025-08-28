import { z } from 'zod';

// Strict schema for LLM slot output
const LlmRevenueOptions = z.object({
  includeVAT: z.boolean().optional(),
  includeServiceCharge: z.boolean().optional(),
  includeDiscounts: z.boolean().optional(),
  includeComps: z.boolean().optional()
}).optional();

const LlmClarification = z.object({
  question: z.string(),
  options: z.array(z.object({ id: z.string(), label: z.string(), hint: z.string().optional() })).min(1)
}).optional();

export const LlmSlotsSchema = z.object({
  metric: z.enum(['revenue','tickets','transactions','customers']).optional(),
  dateIntent: z.enum(['last7d','last30d','yesterday','lastWeek','lastMonth','last3months','last6months','last12months','today','ytd','thisQuarter','lastQuarter','custom']).optional(),
  groupKeys: z.array(z.enum(['date','week','month','location_id','revenue_center'])).optional(),
  locationNames: z.array(z.string()).optional(),
  topN: z.number().int().positive().max(50).optional(),
  targetDimension: z.enum(['product','location','revenue_center','order_type']).optional(),
  revenueOptions: LlmRevenueOptions,
  needsClarification: z.boolean().optional(),
  clarification: LlmClarification,
  confidence: z.number().min(0).max(1).optional()
});

export type LlmSlots = z.infer<typeof LlmSlotsSchema>;

function getEnv(name: string): string | undefined {
  const v = process.env[name];
  return v === undefined || v === null || v === '' ? undefined : String(v);
}

export async function fillSlotsWithLLM(prompt: string, baseline: Record<string, any>): Promise<LlmSlots | null> {
  try {
    if (process.env.RUNREQ_NO_LLM_SLOTS === '1' || process.env.TENZO_DISABLE_LLM_SLOTS === '1') return null;
    const apiKey = getEnv('OPENAI_API_KEY');
    if (!apiKey) return null;
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const capability = {
      metrics: ['revenue','tickets','transactions','customers'],
      dateIntents: ['last7d','last30d','yesterday','lastWeek','lastMonth','last3months','last6months','last12months','today','ytd','thisQuarter','lastQuarter','custom'],
      groupKeys: ['date','week','month','location_id','revenue_center'],
      targetDimensions: ['product','location','revenue_center','order_type']
    };

    const system = `You extract structured analytics slots from a user's prompt.
Return STRICT JSON only, matching this schema:
{
  "metric"?: "revenue|tickets|transactions|customers",
  "dateIntent"?: "last7d|last30d|yesterday|lastWeek|lastMonth|last3months|last6months|last12months|today|ytd|thisQuarter|lastQuarter|custom",
  "groupKeys"?: ["date|week|month|location_id|revenue_center", ...],
  "locationNames"?: ["string", ...],
  "topN"?: number,
  "targetDimension"?: "product|location|revenue_center|order_type",
  "revenueOptions"?: { "includeVAT"?: boolean, "includeServiceCharge"?: boolean, "includeDiscounts"?: boolean, "includeComps"?: boolean },
  "needsClarification"?: boolean,
  "clarification"?: { "question": string, "options": [{"id": string, "label": string, "hint"?: string}, ...] },
  "confidence"?: number
}

Constraints:
- Choose only from allowed values.
- Prefer completing missing fields; do not contradict explicit user intent.
- If ambiguous (e.g., "last year" vs rolling 12 months; "top 5 items" without dimension), set needsClarification=true and propose 2–4 options in clarification.
- NO natural language outside JSON.`;

    const user = `Prompt: ${prompt}
Baseline (may be incomplete): ${JSON.stringify(baseline || {}, null, 0)}
Capabilities: ${JSON.stringify(capability)}`;

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, temperature: 0.1, messages: [ { role: 'system', content: system }, { role: 'user', content: user } ] })
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    const text: string = json?.choices?.[0]?.message?.content?.trim() || '';
    const parsed = (() => { try { return JSON.parse(text); } catch { const m = text.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch { return null; } } return null; } })();
    if (!parsed) return null;
    const validated = LlmSlotsSchema.safeParse(parsed);
    if (!validated.success) return null;
    return validated.data;
  } catch {
    return null;
  }
}


