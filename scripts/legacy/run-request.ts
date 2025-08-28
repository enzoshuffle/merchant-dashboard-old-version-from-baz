/*
 Minimal CLI to submit and execute a request.
 Usage:
   pnpm tsx scripts/run-request.ts --merchant "<Link ID>" --prompt "Compare last 7 days vs previous 7 days tickets for maray"

  Environment:
   SUPABASE_URL, SUPABASE_SERVICE_KEY
   OPENAI_API_KEY (planner)
*/

import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
// Prefer .env.local, then fallback to .env. Suppress dotenv banners.
(process.env as any).DOTENV_CONFIG_SILENT = 'true';
(process.env as any).DOTENV_SILENT = 'true';
{
  const __log = console.log; const __warn = console.warn;
  try {
    (console as any).log = () => {};
    (console as any).warn = () => {};
dotenv.config({ path: '.env.local' });
dotenv.config();
  } finally {
    console.log = __log; console.warn = __warn;
  }
}
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { tools, getToolDescriptions, getToolUsagePatterns, getToolRelationships } from './toolRegistry';
import { extractSlots, extractSlotsWithLLM } from './slotExtractor';
import { validateAndNormalizePlan } from './planValidator';
import { resolveDateIntent } from './dateResolver';

type RequestStatus = 'queued' | 'running' | 'pending_input' | 'done' | 'failed' | 'cancelled';
type StepType = 'plan' | 'tool_call' | 'result' | 'clarification' | 'error';

type PlanStep = { tool: string; params: Record<string, unknown> };
type Plan = {
  version: string;
  intent: string;
  steps: PlanStep[];
  explanation: string;
  assumptions?: string[];
  data_scope?: {
    dates?: { start?: string; end?: string };
    entities?: string[];
  };
  metrics?: string[];
  post_processing?: string;
};

// Get tool descriptions dynamically from the registry
const ENABLED_TOOLS = getToolDescriptions();

const PlanSchema = z.object({
  version: z.string(),
  intent: z.string(),
  steps: z
    .array(
      z.object({
        tool: z.string(),
        params: z.record(z.any()),
      })
    )
    .min(1)
    .max(8),
  explanation: z.string(),
  assumptions: z.array(z.string()).optional(),
  data_scope: z
    .object({
      dates: z.object({ start: z.string().optional(), end: z.string().optional() }).optional(),
      entities: z.array(z.string()).optional(),
    })
    .optional(),
  metrics: z.array(z.string()).optional(),
  post_processing: z.string().optional(),
});

function getEnv(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === null || v === '') throw new Error(`Missing env ${name}`);
  return String(v);
}

// Local JSON cache (session) for MVP clarification + session memory
function cacheDir(): string {
  const d = path.join(process.cwd(), '.tenzo-cache');
  try { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); } catch {}
  return d;
}
function sessionPath(): string { return path.join(cacheDir(), `session.json`); }
function loadSession(): any {
  try { const p = sessionPath(); if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8')); } catch {}
  return { requests: {}, defaults: {} };
}
function saveSession(s: any) { try { fs.writeFileSync(sessionPath(), JSON.stringify(s, null, 2), 'utf-8'); } catch {} }

function parseArgs(argv: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      result[key] = val;
    }
  }
  return result;
}

function fuzzyPickOption(answer: string, options: Array<{ id: any; label?: string; hint?: string }>): { id: any; confidence: number; parsed_via: string } | null {
  const a = (answer || '').toLowerCase().trim();
  if (!a || options.length === 0) return null;
  // "the first one" / "first"
  if (/\b(first|1st)\b/.test(a)) return { id: options[0].id, confidence: 0.8, parsed_via: 'ordinal' };
  if (/\bsecond|2nd\b/.test(a) && options[1]) return { id: options[1].id, confidence: 0.75, parsed_via: 'ordinal' };
  if (/\bboth|all\b/.test(a)) return { id: options.map(o => o.id), confidence: 0.6, parsed_via: 'keyword' } as any;
  // Direct id
  const direct = options.find(o => String(o.id) === answer.trim());
  if (direct) return { id: direct.id, confidence: 0.9, parsed_via: 'exact_id' };
  // Fuzzy label/hint match
  let best: { id: any; score: number } | null = null;
  for (const o of options) {
    const label = (o.label || '').toLowerCase();
    const hint = (o.hint || '').toLowerCase();
    let score = 0;
    if (label.includes(a)) score += 0.7;
    if (hint.includes(a)) score += 0.3;
    if (score > (best?.score || 0)) best = { id: o.id, score };
  }
  if (best && best.score >= 0.7) return { id: best.id, confidence: best.score, parsed_via: 'fuzzy' };
  return null;
}

function getSupabaseAdmin(): SupabaseClient {
  const url = getEnv('SUPABASE_URL');
  const serviceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error('Missing env SUPABASE_SERVICE_KEY or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function insertRequest(supabase: SupabaseClient, merchantId: string, prompt: string) {
  const { data, error } = await supabase
    .from('requests')
    .insert({ merchant_id: merchantId, prompt, status: 'queued' satisfies RequestStatus })
    .select()
    .single();
  if (error) throw error;
  return data as { id: string };
}

async function findActiveRequest(supabase: SupabaseClient, merchantId: string): Promise<{ id: string } | null> {
  const { data, error } = await supabase
    .from('requests')
    .select('id, status')
    .eq('merchant_id', merchantId)
    .in('status', ['queued', 'running'])
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) throw error;
  return data && data.length > 0 ? (data[0] as any) : null;
}

async function cancelRequest(supabase: SupabaseClient, requestId: string) {
  const { error } = await supabase
    .from('requests')
    .update({ status: 'cancelled', completed_at: new Date().toISOString() })
    .eq('id', requestId);
  if (error) throw error;
}

async function updateStatus(supabase: SupabaseClient, requestId: string, status: RequestStatus, finalAnswer?: string, errorMessage?: string) {
  const payload: Record<string, unknown> = { status };
  if (finalAnswer !== undefined) payload.final_answer = finalAnswer;
  if (errorMessage !== undefined) payload.error_message = errorMessage;
  if (status === 'done' || status === 'failed' || status === 'cancelled') payload.completed_at = new Date().toISOString();
  const { error } = await supabase.from('requests').update(payload).eq('id', requestId);
  if (error) throw error;
}

async function nextStepIndex(supabase: SupabaseClient, requestId: string): Promise<number> {
  const { data, error } = await supabase
    .from('request_steps')
    .select('step_index')
    .eq('request_id', requestId)
    .order('step_index', { ascending: false })
    .limit(1);
  if (error) throw error;
  const max = data?.[0]?.step_index ?? -1;
  return max + 1;
}

async function addStep(supabase: SupabaseClient, requestId: string, type: StepType, payload: unknown) {
  const stepIndex = await nextStepIndex(supabase, requestId);
  const { error } = await supabase.from('request_steps').insert({
    request_id: requestId,
    step_index: stepIndex,
    type,
    payload,
  });
  if (error) throw error;
}

// No mock execution modes

// Anthropic planner removed (OpenAI-only)

function safeJsonParse(s: string): unknown | null {
  try {
    return JSON.parse(s);
  } catch {
    const match = s.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callOpenAIForPlan(userPrompt: string, merchantId: string): Promise<Plan> {
  const apiKey = getEnv('OPENAI_API_KEY');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const today = new Date();
  const todayIso = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
    .toISOString()
    .slice(0, 10);
  const allowedToolsBlock = ENABLED_TOOLS.map((t) => `- ${t.signature}`).join('\n');
  
  // Get enhanced tool information for better LLM guidance
  const toolUsagePatterns = getToolUsagePatterns();
  const toolRelationships = getToolRelationships();
  
  const toolUsageBlock = toolUsagePatterns.map(tool => 
    `${tool.name}:\n` +
    `  Usage: ${tool.patterns.join('; ')}\n` +
    `  Examples: ${tool.examples.join(' | ')}`
  ).join('\n\n');
  
  const toolRelationshipsBlock = toolRelationships.map(tool => 
    `${tool.name} → ${tool.relatedTools.join(', ')}`
  ).join('\n');
  const toolCapabilitiesBlock = ENABLED_TOOLS.map(t => {
    const meta: any = (tools as any)[t.name] || {};
    const tags = Array.isArray(meta.tags) ? meta.tags.join(',') : '';
    const inputKinds = Array.isArray(meta.inputKinds) ? meta.inputKinds.join(',') : '';
    const preferredFor = meta.preferredFor ? JSON.stringify(meta.preferredFor) : '{}';
    return `${t.name}: tags=${tags}; inputKinds=${inputKinds}; preferredFor=${preferredFor}`;
  }).join('\n');

  const system = `You are a planning agent that converts a user's analytics request into a strict JSON execution plan.\nYou MUST output only valid JSON matching this schema:\n{\n  "version": "1.0",\n  "intent": "string",\n  "steps": [ { "tool": "string", "params": { } } ],\n  "explanation": "string",\n  "assumptions": ["string"],\n  "data_scope": { "dates": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" }, "entities": ["<merchantId>"] },\n  "metrics": ["tickets"],\n  "post_processing": "string"\n}\n\nAllowed tools ONLY (and param shapes):\n${allowedToolsBlock}\n\nTOOL USAGE PATTERNS:\n${toolUsageBlock}\n\nTOOL RELATIONSHIPS:\n${toolRelationshipsBlock}\n\nTOOL CAPABILITIES:\n${toolCapabilitiesBlock}\n\nIMPORTANT: When using aggregate.composeAnswer, you MUST set results to an empty array [] - the system will automatically populate it with all previous step results.\n\nCRITICAL DATA FLOW RULES:\n- For ANY aggregation tool (detectTrends, calculateGrowthRate, peakHoursAnalysis, etc.), you MUST set the data parameter to an empty array [] - the system will automatically pass the output from the previous step\n- NEVER hardcode data values in your plan - always use [] for data parameters\n- The system automatically chains data between steps\n- ALWAYS provide required parameters for fetch tools (merchantId, startDate, endDate)\n- For tenzo.fetchRevenueCenters, you MUST include: merchantId, startDate, endDate\n- For tenzo.fetchSalesDay, you MUST include: merchantId, startDate, endDate\n\nFor top N analysis:\n- First fetch ALL data (don't limit the fetch)\n- Then use aggregate.sumRevenueByKey to sum revenue by product\n- Then use aggregate.topN to get the top N products\n- Optionally compute shares with aggregate.shareOfTotal\n- Render as table with aggregate.toTable\n- Finally use aggregate.composeAnswer to compose the answer\n\nFor trend analysis:\n- First fetch data with tenzo.fetchRevenueCenters or tenzo.fetchSalesDay\n- Then use aggregate.byDate to consolidate data by date (combines multiple revenue centers per day)\n- If datapoints > 30, downsample with aggregate.downsampleTimeSeries\n- Then use aggregate.detectTrends with data: [] (system will auto-populate from byDate output)\n- Finally use aggregate.composeAnswer with results: [] (system will auto-populate)\n\nFor period-over-period comparisons:\n- Use aggregate.windowedCompare with current/previous totals or rows\n\nRules:\n- Today (UTC) is ${todayIso}. Respect it when computing relative ranges.\n- If the user asks for relative time like "last 7 days": end at today (UTC), cap ranges to <= 31 days.\n- If the user specifies exact dates, use them as-is.\n- End dates must be <= today (UTC).\n- Use the provided merchantId exactly: ${merchantId}.\n- Keep steps <= 4. Prefer one fetch followed by 1–2 aggregates.\n- Do NOT include chain-of-thought. Output JSON only.\n\nCAPABILITY-DRIVEN SELECTION:\n- If the intent is a single-day daily total (e.g., 'yesterday', 'today'), prefer tools tagged singleDayReliable and dailyTotals (e.g., tenzo.fetchSalesDay) followed by aggregation.\n- Use tools tagged trend for multi-day trends; breakdown for per-center breakdowns.\n- Prefer aggregate.toTable to present lists/breakdowns compactly.`;

  // Additional mapping guidance so the planner can infer parameters like revenueOptions and groupKeys from user language
  const additionalGuidance = `\n\nRevenue and grouping controls (map user wording → parameters):\n- "exclude VAT" / "net of VAT" / "before VAT": set revenueOptions.includeVAT=false\n- "gross" / "incl. VAT": set revenueOptions.includeVAT=true\n- "exclude service charge": set revenueOptions.includeServiceCharge=false; "include service charge": true\n- "include discounts": set revenueOptions.includeDiscounts=true; "exclude discounts": set it false (defaults subtract discounts)\n- "include comps": set revenueOptions.includeComps=true; "exclude comps": set it false (defaults subtract comps)\n- "by location" / "per site": set aggregate.byDate.groupKeys=["date","location_id"] (or ["month","location_id"] if monthly)\n- "by revenue center": set aggregate.byDate.groupKeys=["date","revenue_center"]\n- If user doesn’t specify, omit revenueOptions and groupKeys to use system defaults\n\nExamples (parameterized, not full plans):\n- aggregate.byDate { groupKeys: ["date","location_id"] }\n- aggregate.byDate { groupKeys: ["month","location_id"] }\n- aggregate.sumRevenueByKey { revenueOptions: { includeVAT: false } }\n\nFor multi-dimensional breakdowns (e.g., by month and by location):\n- First fetch data with tenzo.fetchRevenueCenters\n- If you will display location names, also fetch tenzo.fetchLocations and then call aggregate.joinLocationNames { rows: [], locations: [] }\n- Use aggregate.byDate with groupKeys including the temporal key and the dimension (e.g., ["month","location_id"])\n- Render a compact table with aggregate.toTable and columns: Month, Location, Revenue (format currency)\n\nGuidance on grouping:\n- groupBy must be a single temporal key ("date" or "month" or "week"); use groupKeys for additional dimensions\n- If you need monthly breakdown, prefer groupKeys ["month", ...] and set groupBy="month"`;
  const systemFull = system + additionalGuidance;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemFull },
        {
          role: 'user',
          content: `User request: ${userPrompt}\nMerchant: ${merchantId}\nReturn ONLY JSON for the plan.`,
        },
      ],
      temperature: 0,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${res.statusText} - ${text}`);
  }
  const json: any = await res.json();
  const text: string = json?.choices?.[0]?.message?.content?.trim() || '';
  const plan = safeJsonParse(text);
  if (!plan) throw new Error('Failed to parse plan JSON from OpenAI response');
  return plan as Plan;
}

type ToolResult = { name: string; output: unknown };



// Deterministic micro-composer: map slots → fetch → aggregate → join → present
function composePlanFromSlots(hints: any, merchantId: string): Plan {
  const metric = hints.metric || 'revenue';
  // Compute dates from intent (fallback: last 60 days)
  const now = new Date();
  const resolved = resolveDateIntent(hints.dateIntent, now);
  const end = resolved?.end || new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
  const start = resolved?.start || (() => {
    const d = new Date(end + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - 60);
    return d.toISOString().slice(0, 10);
  })();

  const originalPrompt: string = String(hints?.originalPrompt || '');
  const topMatch = originalPrompt.match(/\btop\s*(\d{1,2})\b/i);
  const requestedTopN: number | undefined = hints.topN || (topMatch ? parseInt(topMatch[1], 10) : undefined);
  const wantsProduct: boolean = (hints?.meta?.targetDimension === 'product') || /\b(items?|products?|menu\s*items?)\b/i.test(originalPrompt);

  // Branch: Top-N product analysis → product item fetch → sum by item → topN → present
  if (wantsProduct || (requestedTopN && requestedTopN > 0)) {
    const steps: PlanStep[] = [];
    steps.push({ tool: 'tenzo.fetchSalesProductItem', params: { merchantId, startDate: start, endDate: end } });
    const sumParams: any = { rows: [], keySelector: 'menuitem' };
    if (metric === 'revenue' && hints.revenueOptions) sumParams.revenueOptions = hints.revenueOptions;
    steps.push({ tool: 'aggregate.sumRevenueByKey', params: sumParams });
    steps.push({ tool: 'aggregate.topN', params: { entries: {}, limit: Math.max(1, Math.min(50, requestedTopN || 5)) } });
    steps.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: originalPrompt } });
    return {
      version: '1.0',
      intent: `top_${requestedTopN || 5}_${metric}_items`,
      steps,
      explanation: `Top ${requestedTopN || 5} items by ${metric} from ${start} to ${end}`,
      data_scope: { dates: { start, end }, entities: [merchantId] },
      metrics: [metric],
    };
  }

  // Determine temporal granularity
  const gk: string[] = Array.isArray(hints.groupKeys) ? [...hints.groupKeys] : [];
  const wantsWeek = gk.includes('week');
  const wantsMonth = gk.includes('month');
  const wantsDate = gk.includes('date') || gk.includes('date_of_business');
  const groupBy = wantsMonth ? 'month' : wantsWeek ? 'week' : wantsDate ? 'date' : 'date';
  // Ensure temporal key is first
  const nonTemporal = gk.filter((k: string) => !['date','week','month','date_of_business'].includes(String(k)));
  const groupKeys = [groupBy, ...nonTemporal.filter((v, i, a) => a.indexOf(v) === i)];

  // Preferred fetch for location breakdowns: per-location
  const fetchTool = 'tenzo.fetchRevenueCentersPerLocation';
  const steps: PlanStep[] = [];
  const fetchParams: any = { merchantId, startDate: start, endDate: end };
  if (Array.isArray(hints.locationIds) && hints.locationIds.length) fetchParams.locationIds = hints.locationIds;
  if (hints.revenueOptions) fetchParams.revenueOptions = hints.revenueOptions;
  steps.push({ tool: fetchTool, params: fetchParams });

  // Aggregate by temporal + dimension(s)
  const aggParams: any = { metric, groupBy, groupKeys };
  if (hints.revenueOptions && metric === 'revenue') aggParams.revenueOptions = hints.revenueOptions;
  steps.push({ tool: 'aggregate.byDate', params: aggParams });

  // Fetch locations and join names for nicer output if location_id present
  if (groupKeys.includes('location_id')) {
    steps.push({ tool: 'tenzo.fetchLocations', params: { merchantId } });
    steps.push({ tool: 'aggregate.joinLocationNames', params: { rows: [], locations: [] } });
  }

  // Final composition/presenter
  steps.push({ tool: 'aggregate.composeAnswer', params: { results: [], prompt: String(hints?.originalPrompt || '') } });

  return {
    version: '1.0',
    intent: `analyze_${metric}`,
    steps,
    explanation: `Deterministic plan from slots: ${metric} grouped by ${groupKeys.join(', ')} from ${start} to ${end}`,
    data_scope: { dates: { start, end }, entities: [merchantId] },
    metrics: [metric],
  };
}

function tryAutoWireParam(
  paramName: string,
  expectedKind: 'array' | 'object',
  params: Record<string, unknown>,
  previousResults: ToolResult[],
  stepIndex: number
) {
  if (stepIndex <= 0) return;
  const prev = previousResults[stepIndex - 1];
  const output = prev?.output as any;
  if (!output || typeof output !== 'object') return;

  // Candidate fields by convention
  const candidates: unknown[] = [];
  if (expectedKind === 'array') {
    if (Array.isArray(output.rows)) candidates.push(output.rows);
    if (Array.isArray(output.aggregated)) candidates.push(output.aggregated);
    if (Array.isArray(output.topN)) candidates.push(output.topN);
    if (Array.isArray(output)) candidates.push(output);
  } else if (expectedKind === 'object') {
    if (output.revenueMap && typeof output.revenueMap === 'object') candidates.push(output.revenueMap);
    if (output.entries && typeof output.entries === 'object') candidates.push(output.entries);
    if (!Array.isArray(output) && typeof output === 'object') candidates.push(output);
  }

  const current = params[paramName];
  const needsFill =
    current === undefined ||
    (expectedKind === 'array' && Array.isArray(current) && current.length === 0) ||
    (expectedKind === 'object' && typeof current === 'object' && current !== null && Object.keys(current as any).length === 0);

  if (needsFill) {
    const found = candidates.find((c) =>
      (expectedKind === 'array' && Array.isArray(c)) ||
      (expectedKind === 'object' && c && typeof c === 'object' && !Array.isArray(c))
    );
    if (found !== undefined) {
      params[paramName] = found as any;
      console.log(`  🔄 Auto-wired param '${paramName}' from previous step output`);
    }
  }
}

async function executeRealStep(step: PlanStep, stepIndex: number, previousResults: ToolResult[], merchantId: string, prompt: string): Promise<ToolResult> {
  const DBG = Boolean((globalThis as any).__RUNREQ_DEBUG);
  if (DBG) {
    console.log(`🔧 EXECUTING TOOL: ${step.tool} (step ${stepIndex + 1})`);
    console.log(`  📋 Params:`, JSON.stringify(step.params, null, 2));
  }
  
  // Note: The LLM should now provide all required parameters based on enhanced tool guidance
  const tool = tools[step.tool];
  if (!tool) {
    const availableTools = Object.keys(tools).join(', ');
    throw new Error(`Unknown tool: ${step.tool}. Available tools: ${availableTools}`);
  }
  // Apply explicit param mapping hints from the tool, if any (apply BEFORE generic auto-wiring)
  if (tool.paramMappingHints && stepIndex > 0) {
    // Search backwards through previous results to find a matching source key
    for (const [param, source] of Object.entries(tool.paramMappingHints)) {
      const current = (step.params as any)[param];
      const emptyArray = Array.isArray(current) && current.length === 0;
      const emptyObj = current && typeof current === 'object' && !Array.isArray(current) && Object.keys(current).length === 0;
      if (current !== undefined && !emptyArray && !emptyObj) continue;
      let wired = false;
      for (let i = stepIndex - 1; i >= 0; i--) {
        const out: any = previousResults[i]?.output || {};
        if (source in out) {
          (step.params as any)[param] = out[source];
          console.log(`  🔄 Auto-wired param '${param}' from hint '${source}' (from step ${i + 1})`);
          wired = true;
          break;
        }
      }
      if (!wired && stepIndex > 0) {
        // Fallback: if the immediate previous has a common container
        const prevOut: any = previousResults[stepIndex - 1]?.output || {};
        if (source === 'rows' && Array.isArray(prevOut.rows)) {
          (step.params as any)[param] = prevOut.rows;
          console.log(`  🔄 Auto-wired param '${param}' from prev.rows as fallback`);
        }
      }
    }
  }

  // Generic auto-wiring based on input schema and previous outputs (apply AFTER mapping hints)
  const rawShape: any = (tool.inputSchema as any)?._def?.shape;
  const shape: Record<string, any> = typeof rawShape === 'function' ? rawShape() : (rawShape || {});
  const paramNames = Object.keys(shape);
  for (const name of paramNames) {
    const def = shape[name];
    const typeName = def?._def?.typeName;
    // Handle arrays
    if (typeName === 'ZodArray') {
      tryAutoWireParam(name, 'array', step.params, previousResults, stepIndex);
    }
    // Handle records/objects likely used for maps
    if (typeName === 'ZodRecord' || typeName === 'ZodObject') {
      if (name === 'entries') {
        tryAutoWireParam(name, 'object', step.params, previousResults, stepIndex);
      }
    }
    // Special convention: param named 'data'
    if (name === 'data') {
      tryAutoWireParam(name, 'array', step.params, previousResults, stepIndex);
    }
    // Special convention: param named 'results' (composeAnswer)
    if (name === 'results') {
      // Always populate with ALL previous step results
      (step.params as any).results = previousResults.slice();
      if (DBG) console.log(`  🔄 Auto-populated 'results' with ${previousResults.length} prior step outputs`);
    }
  }
  
  // Tool already resolved above
  
  try {
    // Validate input parameters
    const validatedParams = tool.inputSchema.parse(step.params);
     if (DBG) console.log(`  ✅ Input validation passed`);
    
    // Execute the tool (with generic fetch policy for single-day widen)
    let result: any;
    if (step.tool === 'tenzo.fetchSalesDay') {
      result = await tool.execute(validatedParams);
      // If single day and empty, widen one day and inform
      const sd = (validatedParams as any).startDate;
      const ed = (validatedParams as any).endDate;
      if (Array.isArray(result?.rows) && result.rows.length === 0 && sd && ed && sd === ed) {
        const d = new Date(String(sd) + 'T00:00:00Z');
        d.setUTCDate(d.getUTCDate() - 1);
        const prev = d.toISOString().slice(0,10);
        const widened = await tool.execute({ ...validatedParams, startDate: prev, endDate: ed });
        result = widened;
        // push info window
        previousResults.push({ name: 'info.fetchWindow', output: { start: prev, end: ed, target: sd } });
      }
    } else {
      result = await tool.execute(validatedParams);
    }
    if (DBG) console.log(`  ✅ Tool execution completed`);
    
    // Validate output
    const validatedResult = tool.outputSchema.parse(result);
    if (DBG) console.log(`  ✅ Output validation passed`);
    
    // Log the result
    if (DBG) {
      if ((result as any).rows) {
        console.log(`  📊 RESULT: ${step.tool} returned ${(result as any).rows.length} rows`);
      } else if ((result as any).trend) {
        console.log(`  📈 RESULT: ${step.tool} returned trend: ${(result as any).trend}`);
      } else if ((result as any).answer) {
        const ans = String((result as any).answer);
        console.log(`  💬 RESULT: ${step.tool} returned answer: ${ans.substring(0, 100)}...`);
      } else {
        console.log(`  ✅ RESULT: ${step.tool} completed successfully`);
      }
    }
    
    return { name: step.tool, output: validatedResult };
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      if (DBG) console.log(`  ❌ Input validation failed:`, error.errors);
      throw new Error(`Tool ${step.tool} input validation failed: ${error.errors.map(e => e.message).join(', ')}`);
    }
    
    if (DBG) console.log(`  ❌ Tool execution failed:`, error);
    throw new Error(`Tool ${step.tool} execution failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Unused analytics helper functions removed - now in tool registry




// Removed legacy composition helpers (createFocusedSummary, composeAnswerWithLLM, composeAnswerFromResults)

function generateHumanReadableInterpretation(hints: any, prompt: string): string {
  const parts: string[] = [];
  
  if (hints.metric) {
    parts.push(`show ${hints.metric}`);
  }
  
  if (hints.dateIntent) {
    parts.push(`for ${hints.dateIntent}`);
  }
  
  if (hints.locationNames?.length) {
    if (hints.locationNames.length === 1) {
      parts.push(`at ${hints.locationNames[0]}`);
    } else {
      parts.push(`at ${hints.locationNames.slice(0, -1).join(', ')} and ${hints.locationNames[hints.locationNames.length - 1]}`);
    }
  }
  
  if (hints.groupKeys?.length) {
    parts.push(`grouped by ${hints.groupKeys.join(' and ')}`);
  }
  
  if (hints.revenueOptions) {
    const revenueParts: string[] = [];
    if (hints.revenueOptions.includeVAT === false) revenueParts.push('excluding VAT');
    if (hints.revenueOptions.includeServiceCharge === false) revenueParts.push('excluding service charge');
    if (hints.revenueOptions.includeDiscounts === false) revenueParts.push('excluding discounts');
    if (hints.revenueOptions.includeComps === false) revenueParts.push('excluding comps');
    if (revenueParts.length) {
      parts.push(`(${revenueParts.join(', ')})`);
    }
  }
  
  if (parts.length === 0) {
    return `analyze the data`;
  }
  
  return parts.join(' ');
}

function getConfidenceReason(key: string, score: number, hints: any): string {
  switch (key) {
    case 'metric':
      return hints.metric ? 'Clear metric specified' : 'No metric mentioned in prompt';
    case 'dateIntent':
      return hints.dateIntent ? 'Date reference found' : 'No date/time reference detected';
    case 'locations':
      return hints.locationNames?.length ? `${hints.locationNames.length} location(s) identified` : 'No specific locations mentioned';
    case 'grouping':
      return hints.groupKeys?.length ? 'Grouping preferences specified' : 'Using default grouping';
    case 'revenueOptions':
      return hints.revenueOptions ? 'Revenue calculation preferences specified' : 'Using standard revenue calculation';
    default:
      return 'Unknown confidence factor';
  }
}

async function main() {
  const args = parseArgs(process.argv);
  let merchantId = args['merchant'] || args['m'];
  let prompt = args['prompt'] || args['p'];
  if ((!merchantId || !prompt) && !(args['answer'] && args['id'])) {
    console.error('Usage: pnpm tsx scripts/run-request.ts --merchant "<Link ID>" --prompt "<question>"');
    console.error('Or resume a clarification: pnpm tsx scripts/run-request.ts --id <request_id> --answer "<your answer>"');
    process.exit(1);
  }

  const supabase = getSupabaseAdmin();

  // JSONL event mode (for REPL consumption)
  const jsonl = (args['output'] || '').toLowerCase() === 'jsonl';
  // When in JSONL mode, only emit JSONL lines; suppress human logs below
  const emit = (type: string, payload: Record<string, unknown> = {}) => {
    if (!jsonl) return;
    try {
      const line = JSON.stringify({ type, ...payload });
      // Distinguish event lines so REPL can filter
      console.log('@@JSONL ' + line);
    } catch {}
  };

  try {
    if (!jsonl) console.log('PHASE: planning');
    // Clarification resume path
    let resumingExisting = false;
    let currentRequestId: string | null = null;
    if (args['answer'] && args['id']) {
      const requestId = args['id'];
      const answer = args['answer'];
      // Load last clarification step
      const { data, error } = await supabase
        .from('request_steps')
        .select('payload')
        .eq('request_id', requestId)
        .order('step_index', { ascending: false })
        .limit(5);
      if (error) throw error;
      const pendingStep = (data || []).map(r => (r as any).payload).find((p: any) => p?.type === 'input_request' || p?.input || p?.clarification || p?.approval);
      const clar = (pendingStep?.input || pendingStep?.clarification || pendingStep) as any;
      if (!clar && String(answer).toLowerCase() !== 'proceed') throw new Error('No pending clarification found.');
      // Allow numeric index answers (1-based)
      let resolvedAnswer = answer;
      if (/^\d+$/.test(answer) && Array.isArray(clar?.options)) {
        const idx = Math.max(0, parseInt(answer, 10) - 1);
        if (clar.options[idx]) resolvedAnswer = String(clar.options[idx].id || clar.options[idx].label || answer);
      }
      // Accept y/yes as proceed
      if (/^(y|yes)$/i.test(resolvedAnswer)) resolvedAnswer = 'proceed';
      const pick = String(resolvedAnswer).toLowerCase() === 'proceed'
        ? { id: 'proceed', confidence: 1 }
        : fuzzyPickOption(resolvedAnswer, clar?.options || []);
      if (!pick || (pick as any).confidence < 0.7) {
        console.log(`Could not confidently match answer. Please reply with one of: ${(clar?.options||[]).map((o: any, i: number) => `${i + 1}. ${o.label || o.id}`).join(' | ')}`);
        process.exit(1);
      }
      // Persist the selection for cumulative application across clarifications/approval
      await addStep(supabase, requestId, 'result', { type: 'input_answer', choice: (pick as any).id });
      // Resume the original prompt with overrides routed via hints
      const origReq = await supabase.from('requests').select('prompt, merchant_id').eq('id', requestId).single();
      if (origReq.error) throw origReq.error;
      merchantId = String((origReq.data as any).merchant_id);
      prompt = String((origReq.data as any).prompt);
      // Load cached hints from session
      const sess = loadSession();
      const reqCache = (sess.requests && sess.requests[requestId]) ? sess.requests[requestId] : {};
      if (reqCache && reqCache.hints) (args as any).__cachedHints = reqCache.hints;
      // Normalize selection id and pass forward for application
      const selectionId = String((pick as any).id);
      (args as any).__selectionId = selectionId;
      args['answer'] = selectionId;
      // Carry override forward in args so we can inject into hints later (only for location clarifications)
      if (clar && String(clar.key || '').toLowerCase() === 'locationid') {
        args['override_locationIds'] = Array.isArray((pick as any).id) ? ((pick as any).id as any[]).join(',') : String((pick as any).id);
      }
      // Update session defaults immediately for robust carry-over
      try {
        const sess2 = loadSession();
        sess2.defaults = sess2.defaults || {};
        const mDef: any = (sess2.defaults[merchantId] || {});
        if (selectionId.startsWith('metric:')) mDef.metric = selectionId.split(':')[1];
        if (selectionId.startsWith('granularity:')) {
          const g = selectionId.split(':')[1];
          mDef.groupKeys = g === 'date' ? ['date'] : g === 'week' ? ['week'] : g === 'month' ? ['month'] : mDef.groupKeys;
        }
        if (selectionId.startsWith('group:')) {
          const g = selectionId.split(':')[1];
          if (g === 'location') mDef.groupKeys = ['date','location_id'];
          else if (g === 'revenue_center') mDef.groupKeys = ['date','revenue_center'];
        }
        if (selectionId.startsWith('topN:')) mDef.topN = Number(selectionId.split(':')[1]);
        if (selectionId.startsWith('rev:exclude_vat')) mDef.revenueOptions = { ...(mDef.revenueOptions || {}), includeVAT: false };
        if (selectionId.startsWith('rev:include_vat')) mDef.revenueOptions = { ...(mDef.revenueOptions || {}), includeVAT: true };
        sess2.defaults[merchantId] = mDef;
        saveSession(sess2);
      } catch {}
      const keyLabel = clar?.key ?? 'selection';
      console.log(`Resuming with selected ${keyLabel}: ${selectionId}`);
      emit('answer_received', { requestId, selectionId });
      // Load all prior clarification answers to build cumulative overrides
      try {
        const history = await supabase
          .from('request_steps')
          .select('payload')
          .eq('request_id', requestId)
          .order('step_index', { ascending: true });
        const selections: string[] = (history.data || [])
          .map((r: any) => r?.payload)
          .filter((p: any) => p && p.type === 'clarificationAnswer' && typeof p.choice === 'string')
          .map((p: any) => String(p.choice));
        if (selections.length) args['override_selections'] = selections.join(';');
      } catch {}
      // We will continue on the same request id (no new request created)
      resumingExisting = true;
      currentRequestId = requestId;
      await updateStatus(supabase, requestId, 'running');
      emit('status', { requestId, value: 'running' });
    }

    const existing = await findActiveRequest(supabase, merchantId);
    if (!resumingExisting && existing) {
      if (!jsonl) console.log(`Found existing active request ${existing.id} for merchant ${merchantId}. Cancelling it...`);
      await cancelRequest(supabase, existing.id);
    }
    // Maintain request id across clarification resumes
    let reqId: string | null = currentRequestId || null;
    let id: string;
    if (resumingExisting && reqId) {
      id = reqId;
      console.log(`Resuming request: ${id} (merchant: ${merchantId})`);
      emit('resuming_request', { requestId: id, merchantId });
    } else {
      const created = await insertRequest(supabase, merchantId, prompt);
      id = created.id;
      reqId = id;
    if (!jsonl) console.log(`Request created: ${id} (merchant: ${merchantId})`);
    await updateStatus(supabase, id, 'running');
      emit('request_created', { requestId: id, merchantId });
      emit('status', { requestId: id, value: 'running' });
    }

    // PLAN
    const useNoLlmSlots = (args['no-llm-slots'] || 'false').toLowerCase() === 'true' || process.env.TENZO_DISABLE_LLM_SLOTS === '1';
    const base = (args as any).__cachedHints ? { ...(args as any).__cachedHints } : extractSlots(prompt);
    const hints = useNoLlmSlots ? base : await extractSlotsWithLLM(prompt);
    // Merge merchant-scoped session defaults if present
    try {
      const sess = loadSession();
      const mDef = (sess.defaults && sess.defaults[merchantId]) ? sess.defaults[merchantId] : undefined;
      if (mDef) {
        if (!hints.metric && mDef.metric) (hints as any).metric = mDef.metric;
        if (!hints.dateIntent && mDef.dateIntent) (hints as any).dateIntent = mDef.dateIntent;
        if ((!hints.groupKeys || hints.groupKeys.length === 0) && Array.isArray(mDef.groupKeys)) (hints as any).groupKeys = mDef.groupKeys;
        if (!hints.revenueOptions && mDef.revenueOptions) (hints as any).revenueOptions = mDef.revenueOptions;
        if (!Array.isArray((hints as any).locationIds) && Array.isArray(mDef.locationIds)) (hints as any).locationIds = mDef.locationIds;
        if (mDef.topN && !(hints as any).topN) (hints as any).topN = mDef.topN;
      }
    } catch {}

    // Apply overrides from clarification answer if present
    if (args['override_locationIds']) {
      (hints as any).locationIds = String(args['override_locationIds']).split(',').filter(Boolean);
    }
    // Apply overrides from clarification answers (metric/grouping/granularity/topN/revenue options)
    const applySelection = (sel: string) => {
      if (sel.startsWith('metric:')) (hints as any).metric = sel.split(':')[1];
      if (sel.startsWith('granularity:')) {
        const g = sel.split(':')[1];
        (hints as any).groupKeys = g === 'date' ? ['date'] : g === 'week' ? ['week'] : g === 'month' ? ['month'] : (hints as any).groupKeys;
      }
      if (sel.startsWith('group:')) {
        const g = sel.split(':')[1];
        (hints as any).groupKeys = g === 'location' ? ['date','location_id'] : g === 'revenue_center' ? ['date','revenue_center'] : (hints as any).groupKeys;
      }
      if (sel.startsWith('topN:')) (hints as any).topN = Number(sel.split(':')[1]);
      if (sel.startsWith('rev:exclude_vat')) (hints as any).revenueOptions = { ...((hints as any).revenueOptions || {}), includeVAT: false };
      if (sel.startsWith('rev:include_vat')) (hints as any).revenueOptions = { ...((hints as any).revenueOptions || {}), includeVAT: true };
      if (sel.startsWith('date:last12months')) (hints as any).dateIntent = 'last12months';
      if (sel.startsWith('date:lastcalendaryear')) (hints as any).dateIntent = 'lastcalendaryear';
    };
    const ans = String(args['answer'] || '');
    if (ans) applySelection(ans);
    if (args['override_selections']) String(args['override_selections']).split(';').forEach(applySelection);

    // Persist updated defaults after applying selections
    try {
      const sess = loadSession();
      const mDef = (sess.defaults && sess.defaults[merchantId]) ? sess.defaults[merchantId] : {};
      const nextDef: any = { ...mDef };
      if ((hints as any).metric) nextDef.metric = (hints as any).metric;
      if ((hints as any).dateIntent) nextDef.dateIntent = (hints as any).dateIntent;
      if (Array.isArray((hints as any).groupKeys) && (hints as any).groupKeys.length) nextDef.groupKeys = (hints as any).groupKeys;
      if ((hints as any).revenueOptions) nextDef.revenueOptions = (hints as any).revenueOptions;
      if ((hints as any).topN) nextDef.topN = (hints as any).topN;
      sess.defaults = sess.defaults || {};
      sess.defaults[merchantId] = nextDef;
      saveSession(sess);
    } catch {}
    
    // Show parsed results and ask for human confirmation
    const humanReadable = generateHumanReadableInterpretation(hints, prompt);
    if (!jsonl) {
    console.log('\n🤖 I parsed from your request:');
    console.log(`  📝 Interpretation: "${humanReadable}"`);
    console.log(`  📊 Metric: ${hints.metric || 'Not specified'}`);
    console.log(`  📅 Date Intent: ${hints.dateIntent || 'Not specified'}`);
    console.log(`  🏪 Locations: ${hints.locationNames?.length ? hints.locationNames.join(', ') : 'Not specified'}`);
    console.log(`  🔢 Grouping: ${hints.groupKeys?.length ? hints.groupKeys.join(', ') : 'Not specified'}`);
    console.log(`  💰 Revenue Options: ${hints.revenueOptions ? JSON.stringify(hints.revenueOptions) : 'Use defaults'}`);
    }
    emit('interpretation', { requestId: reqId, hints });
    
    // Calculate confidence scores for each parsed element
    const confidenceScores = {
      metric: hints.metric ? 0.9 : 0.0,
      dateIntent: hints.dateIntent ? 0.8 : 0.0,
      locations: hints.locationNames?.length ? 0.7 : 0.0,
      grouping: hints.groupKeys?.length ? 0.6 : 0.0,
      revenueOptions: hints.revenueOptions ? 0.5 : 0.0
    };
    
    const overallConfidence = Object.values(confidenceScores).reduce((a, b) => a + b, 0) / Object.keys(confidenceScores).length;
    
    const slotSummary = `metric=${hints.metric || 'n/a'}; date=${hints.dateIntent || 'n/a'}; grouping=${Array.isArray(hints.groupKeys) && hints.groupKeys.length ? hints.groupKeys.join(',') : 'n/a'}; VAT=${(hints.revenueOptions && (hints.revenueOptions as any).includeVAT !== undefined) ? ((hints.revenueOptions as any).includeVAT ? 'include' : 'exclude') : 'n/a'}`;
    if (!jsonl) {
    console.log(`\n📊 Overall Confidence: ${Math.round(overallConfidence * 100)}%`);
    Object.entries(confidenceScores).forEach(([key, score]) => {
      const emoji = score > 0.7 ? '✅' : score > 0.4 ? '⚠️' : '❌';
      const reason = getConfidenceReason(key, score, hints);
        let detail = '';
        if (key === 'metric' && hints.metric) detail = `: ${hints.metric}`;
        if (key === 'dateIntent' && hints.dateIntent) detail = `: ${hints.dateIntent}`;
        if (key === 'grouping' && Array.isArray(hints.groupKeys) && hints.groupKeys.length) detail = `: ${hints.groupKeys.join(',')}`;
        if (key === 'revenueOptions' && hints.revenueOptions && (hints.revenueOptions as any).includeVAT !== undefined) detail = `: VAT ${(hints.revenueOptions as any).includeVAT ? 'include' : 'exclude'}`;
        console.log(`  ${emoji} ${key}: ${Math.round(score * 100)}% - ${reason}${detail}`);
      });
    }
    
    // Ask for human confirmation or trigger clarification if confidence is low
    const autoProceed = (args['auto-proceed'] || 'false').toLowerCase() === 'true';
    if (!args['answer'] && !args['id'] && !autoProceed) {
      // Date ambiguity: "last year" could mean rolling 12 months vs last calendar year
      const ambiguousLastYear = /\blast\s+year\b/i.test(prompt);
      if (ambiguousLastYear) {
        const options: Array<{ id: string; label: string }>= [
          { id: 'date:last12months', label: 'Rolling last 12 months (up to today)' },
          { id: 'date:lastcalendaryear', label: 'Last calendar year' }
        ];
        await addStep(supabase, id, 'result', { type: 'input_request', input: { key: 'date_range', options } });
        if (!jsonl) {
          const msg = `Clarification needed. Options:\n${options.map((o, i) => `  ${i + 1}. ${o.label}`).join('\n')}\nReply: tenzo answer ${id} --answer "<your choice>"`;
          console.log(msg);
          console.log('STATUS: pending_input');
        }
        await updateStatus(supabase, id, 'running');
        emit('input_request', { requestId: id, key: 'date_range', options });
        emit('status', { requestId: id, value: 'pending_input' });
        process.exit(0);
      }
      const lowConfidence = Math.round(overallConfidence * 100) < 60;
      if (lowConfidence) {
        const options: Array<{ id: string; label: string; hint?: string }> = [];
        if (!hints.metric) {
          options.push({ id: 'metric:revenue', label: 'Metric: revenue' }, { id: 'metric:tickets', label: 'Metric: tickets' });
        }
        if (!hints.groupKeys || !hints.groupKeys.some((g: string) => ['date','week','month'].includes(g))) {
          options.push({ id: 'granularity:date', label: 'Granularity: daily' }, { id: 'granularity:week', label: 'Granularity: weekly' }, { id: 'granularity:month', label: 'Granularity: monthly' });
        }
        if (!hints.groupKeys || hints.groupKeys.length === 0) {
          options.push({ id: 'group:location', label: 'Group by location' }, { id: 'group:revenue_center', label: 'Group by revenue center' });
        }
        if (/\btop\b/i.test(prompt) && !/\btop\s*\d+/i.test(prompt)) {
          options.push({ id: 'topN:5', label: 'Top N: 5' }, { id: 'topN:10', label: 'Top N: 10' });
        }
        if (!hints.revenueOptions) {
          options.push({ id: 'rev:exclude_vat', label: 'Exclude VAT' }, { id: 'rev:include_vat', label: 'Include VAT' });
        } else if ((hints.revenueOptions as any).includeVAT === undefined) {
          options.push({ id: 'rev:exclude_vat', label: 'Exclude VAT' }, { id: 'rev:include_vat', label: 'Include VAT' });
        }
        if (options.length === 0) {
          if (!jsonl) {
            console.log('\n❓ I have what I need to answer your question. Are you happy for me to proceed?');
            console.log('Reply to proceed: tenzo answer ' + id + ' --answer "proceed"');
            console.log('STATUS: pending_input');
          }
          // Store unified input_request for approval
          await addStep(supabase, id, 'result', { type: 'input_request', input: { key: 'approval', options: [{ id: 'proceed', label: 'Proceed' }] } });
          await updateStatus(supabase, id, 'running');
          emit('input_request', { requestId: id, key: 'approval', options: [{ id: 'proceed', label: 'Proceed' }] });
          emit('status', { requestId: id, value: 'pending_input' });
          process.exit(0);
        }
        const clar = { key: 'plan_preferences', options };
        // Store unified input_request for clarification
        await addStep(supabase, id, 'result', { type: 'input_request', input: clar });
        try {
          const sess = loadSession();
          sess.requests = sess.requests || {};
          sess.requests[id] = { hints };
          const mDef = sess.defaults && sess.defaults[merchantId] ? sess.defaults[merchantId] : {};
          const nextDef = { ...mDef } as any;
          if (hints.metric) nextDef.metric = hints.metric;
          if (hints.dateIntent) nextDef.dateIntent = hints.dateIntent;
          if (Array.isArray(hints.groupKeys) && hints.groupKeys.length) nextDef.groupKeys = hints.groupKeys;
          if (hints.revenueOptions) nextDef.revenueOptions = hints.revenueOptions;
          if ((hints as any).topN) nextDef.topN = (hints as any).topN;
          sess.defaults = sess.defaults || {};
          sess.defaults[merchantId] = nextDef;
          saveSession(sess);
        } catch {}
        if (!jsonl) {
          const msg = `Clarification needed. Options:\n${options.map((o, i) => `  ${i + 1}. ${o.label}`).join('\n')}\nReply: tenzo answer ${id} --answer "<your choice>"`;
          console.log(msg);
          console.log('STATUS: pending_input');
        }
        await updateStatus(supabase, id, 'running');
        emit('input_request', { requestId: id, key: 'plan_preferences', options });
        emit('status', { requestId: id, value: 'pending_input' });
        process.exit(0);
      } else {
        // Require explicit proceed approval
        if (!jsonl) {
          console.log('\n❓ Does this interpretation look correct?');
          console.log('Reply to proceed: tenzo answer ' + id + ' --answer "proceed"');
          console.log('STATUS: pending_input');
        }
        await addStep(supabase, id, 'result', { type: 'approval', message: 'awaiting proceed' });
        await updateStatus(supabase, id, 'running');
        emit('input_request', { requestId: id, key: 'approval', options: [{ id: 'proceed', label: 'Proceed' }] });
        emit('status', { requestId: id, value: 'pending_input' });
        process.exit(0);
      }
    }

    // If user answered 'proceed', continue; otherwise any other answer selections have been handled above
    if (String(args['answer'] || '').toLowerCase() === 'proceed') {
      // fall through to execution
    }
    
    const useLlmPlanner = (args['llm-planner'] || 'false').toLowerCase() === 'true';
    let plan: Plan = useLlmPlanner ? await callOpenAIForPlan(prompt, merchantId) : composePlanFromSlots({ ...hints, originalPrompt: prompt }, merchantId);
    plan = PlanSchema.parse(plan);
    // Deterministic pre-validation/normalization
    const validated = validateAndNormalizePlan(plan, hints);
    plan = validated.plan;
    plan = normalizeRelativeDates(plan, prompt);
    const isDebug = (args['debug'] || 'false').toLowerCase() === 'true';
    ;(globalThis as any).__RUNREQ_DEBUG = isDebug;
    const isDryRun = (args['dry-run'] || 'false').toLowerCase() === 'true';
    await addStep(supabase, id, 'plan', plan);
    // Emit a concise one-line execution summary in normal mode
    try {
      const first = plan.steps[0];
      const fetchLabel = first?.tool || '';
      const p: any = first?.params || {};
      const dateLbl = p.startDate && p.endDate ? `${p.startDate} → ${p.endDate}` : '';
      const grouping = plan.steps.find((s) => s.tool === 'aggregate.byDate')?.params as any;
      const gkeys = grouping?.groupKeys ? ` group by ${Array.isArray(grouping.groupKeys) ? grouping.groupKeys.join(',') : grouping.groupKeys}` : '';
      const top = plan.steps.find((s) => s.tool === 'aggregate.topN')?.params as any;
      const topLbl = top?.limit ? ` top ${top.limit}` : '';
      const oneLine = [fetchLabel, dateLbl, gkeys, topLbl].filter(Boolean).join(' | ');
      if (!jsonl && oneLine) console.log(`Executing: ${oneLine}`);
      emit('executing_summary', { requestId: reqId, fetchTool: fetchLabel, dateRange: { start: p.startDate, end: p.endDate }, groupKeys: grouping?.groupKeys, topN: top?.limit });
    } catch {}
    const verbose = (args['verbose'] || 'false').toLowerCase() === 'true';
    if (verbose || isDebug) {
      if (isDebug) {
        console.log('Hints:');
        console.log(JSON.stringify(hints, null, 2));
        console.log('\n🔍 Confidence Analysis:');
        Object.entries(confidenceScores).forEach(([key, score]) => {
          const reason = getConfidenceReason(key, score, hints);
          console.log(`  ${key}: ${Math.round(score * 100)}% - ${reason}`);
        });
      }
      console.log('Plan:');
      console.log(JSON.stringify(plan, null, 2));
    }
    if (isDryRun) {
      console.log('Dry-run: No execution.');
      await updateStatus(supabase, id, 'done', 'Dry-run: plan created (see above).');
      process.exit(0);
    }
    if (!jsonl) console.log('Plan created. Executing steps...');

    const results: ToolResult[] = [];
    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];
      await addStep(supabase, id, 'tool_call', { tool: step.tool, params: step.params });
      // Phase markers for CLI progress (standard mode)
      if (step.tool.startsWith('tenzo.fetch')) {
        if (!jsonl) console.log('PHASE: fetching');
        emit('phase', { requestId: reqId, value: 'fetching' });
      } else if (step.tool === 'aggregate.composeAnswer') {
        if (!jsonl) console.log('PHASE: composing');
        emit('phase', { requestId: reqId, value: 'composing' });
      } else {
        if (!jsonl) console.log('PHASE: analyzing');
        emit('phase', { requestId: reqId, value: 'analyzing' });
      }
      
      let res: ToolResult;
      
      // Handle special case for composeAnswer (needs actual tool results)
      if (step.tool === 'aggregate.composeAnswer') {
        const updatedParams = { 
          ...step.params, 
          results: results, // Pass the actual tool results for analysis
          prompt: prompt // Add the missing prompt parameter
        };
        res = await executeRealStep({ ...step, params: updatedParams }, i, results, merchantId, prompt);
      } else {
        // Execute the step with automatic data chaining
        res = await executeRealStep(step, i, results, merchantId, prompt);
      }
      
      results.push(res);
      // No special case here; policy wrapper below will emit window info
      // Runtime clarification detection (from resolveContext output)
      if (res.name === 'tenzo.resolveContext') {
        const out: any = res.output;
        if (out && out.clarification) {
          const clar = out.clarification;
          // Store as a result step to satisfy DB constraint on type
          await addStep(supabase, id, 'result', { type: 'clarification', clarification: clar });
          const msg = `Clarification needed: ${clar.question}\nOptions:\n${Array.isArray(clar.options) ? clar.options.map((o: any, idx: number) => `  ${idx + 1}. ${o.label || o.id}${o.hint ? ` (${o.hint})` : ''}`).join('\n') : ''}\nReply: tenzo answer ${id} --answer "<your choice>"`;
          console.log(msg);
          console.log('STATUS: pending_input');
          await updateStatus(supabase, id, 'pending_input');
          emit('input_request', { requestId: id, key: clar.key || 'clarification', options: clar.options || [] });
          emit('status', { requestId: id, value: 'pending_input' });
          process.exit(0);
        }
      }
      await addStep(supabase, id, 'result', { tool: res.name, output: res.output });
      if (verbose) {
        console.log(`Step result (${res.name}):`);
        console.log(JSON.stringify(res.output, null, 2));
      }
    }

    // Final answer must come from aggregate.composeAnswer
    const composeStep = results.find(r => r.name === 'aggregate.composeAnswer');
    if (!composeStep || !(composeStep.output as any).answer) {
      throw new Error('Missing compose step or answer. Planner must include aggregate.composeAnswer as the final step.');
    }
    const finalAnswer: string = (composeStep.output as any).answer;
    
    await updateStatus(supabase, id, 'done', finalAnswer);
    if (!jsonl) {
    console.log('Final answer:');
    console.log(finalAnswer);
    console.log('STATUS: done');
    }
    emit('final_answer', { requestId: id, answer: finalAnswer });
    emit('status', { requestId: id, value: 'done' });
    process.exit(0);
  } catch (err: any) {
    console.error('Execution failed:', err?.message || err);
    try {
      // Attempt to mark the latest active or most recent queued request for this merchant as failed
      const { data, error } = await supabase
        .from('requests')
        .select('id')
        .eq('merchant_id', merchantId)
        .in('status', ['queued', 'running'])
        .order('created_at', { ascending: false })
        .limit(1);
      if (!error && data && data[0]) {
        await updateStatus(supabase, data[0].id as string, 'failed', undefined, String(err?.message || err));
      }
    } catch {
      // ignore secondary failure
    }
    console.log('STATUS: failed');
    emit('error', { message: String(err?.message || err) });
    process.exit(2);
  }
}

main();

function normalizeRelativeDates(plan: Plan, prompt: string): Plan {
  // If prompt implies relative dates (contains 'last' or 'previous') and plan dates are stale/future, normalize.
  const relative = /\b(last|previous|prev|vs)\b/i.test(prompt);
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const steps = plan.steps.map((s) => ({ ...s, params: { ...(s.params || {}) } }));
  const msPerDay = 86400000;
  const isBad = (d?: string) => !d || isNaN(Date.parse(d)) || Math.abs(today.getTime() - new Date(d).getTime()) / msPerDay > 120 || new Date(d) > today;
  if (relative) {
    const end = today;
    const start = new Date(end);
    start.setUTCDate(end.getUTCDate() - 7);
    const prevStart = new Date(start);
    prevStart.setUTCDate(start.getUTCDate() - 7);
    const prevEnd = new Date(start);
    let fixed = 0;
    for (const s of steps) {
      if (s.tool === 'tenzo.fetchTickets') {
        const sd = String((s.params as any).startDate || '');
        const ed = String((s.params as any).endDate || '');
        if (isBad(sd) || isBad(ed)) {
          if (fixed === 0) {
            (s.params as any).startDate = iso(start);
            (s.params as any).endDate = iso(end);
          } else if (fixed === 1) {
            (s.params as any).startDate = iso(prevStart);
            (s.params as any).endDate = iso(prevEnd);
          }
          (s.params as any).granularity = (s.params as any).granularity || 'day';
          fixed++;
        }
      }
    }
  }
  return { ...plan, steps };
}


