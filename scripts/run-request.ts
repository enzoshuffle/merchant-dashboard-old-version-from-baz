/*
 Minimal CLI to submit and execute a request.
 Usage:
   pnpm tsx scripts/run-request.ts --merchant "<Link ID>" --prompt "Compare last 7 days vs previous 7 days tickets for maray"

  Environment:
   SUPABASE_URL, SUPABASE_SERVICE_KEY
   OPENAI_API_KEY (planner)
*/

import dotenv from 'dotenv';
// Prefer .env.local, then fallback to .env
dotenv.config({ path: '.env.local' });
dotenv.config();
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { tools, getToolDescriptions, getToolUsagePatterns, getToolRelationships } from './toolRegistry';
import { extractSlots } from './slotExtractor';
import { validateAndNormalizePlan } from './planValidator';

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

  const system = `You are a planning agent that converts a user's analytics request into a strict JSON execution plan.\nYou MUST output only valid JSON matching this schema:\n{\n  "version": "1.0",\n  "intent": "string",\n  "steps": [ { "tool": "string", "params": { } } ],\n  "explanation": "string",\n  "assumptions": ["string"],\n  "data_scope": { "dates": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" }, "entities": ["<merchantId>"] },\n  "metrics": ["tickets"],\n  "post_processing": "string"\n}\n\nAllowed tools ONLY (and param shapes):\n${allowedToolsBlock}\n\nTOOL USAGE PATTERNS:\n${toolUsageBlock}\n\nTOOL RELATIONSHIPS:\n${toolRelationshipsBlock}\n\nTOOL CAPABILITIES:\n${toolCapabilitiesBlock}\n\nIMPORTANT: When using aggregate.composeAnswer, you MUST set results to an empty array [] - the system will automatically populate it with all previous step results.\n\nCRITICAL DATA FLOW RULES:\n- For ANY aggregation tool (detectTrends, calculateGrowthRate, peakHoursAnalysis, etc.), you MUST set the data parameter to an empty array [] - the system will automatically pass the output from the previous step\n- NEVER hardcode data values in your plan - always use [] for data parameters\n- The system automatically chains data between steps\n- ALWAYS provide required parameters for fetch tools (merchantId, startDate, endDate)\n- For tenzo.fetchRevenueCenters, you MUST include: merchantId, startDate, endDate\n- For tenzo.fetchSalesDay, you MUST include: merchantId, startDate, endDate\n\nFor top N analysis:\n- First fetch ALL data (don't limit the fetch)\n- Then use aggregate.sumRevenueByKey to sum revenue by product\n- Then use aggregate.topN to get the top N products\n- Finally use aggregate.composeAnswer to compose the answer\n\nFor trend analysis:\n- First fetch data with tenzo.fetchRevenueCenters or tenzo.fetchSalesDay\n- Then use aggregate.byDate to consolidate data by date (combines multiple revenue centers per day)\n- Then use aggregate.detectTrends with data: [] (system will auto-populate from byDate output)\n- Finally use aggregate.composeAnswer with results: [] (system will auto-populate)\n\nRules:\n- Today (UTC) is ${todayIso}. Respect it when computing relative ranges.\n- If the user asks for relative time like "last 7 days": end at today (UTC), cap ranges to <= 31 days.\n- If the user specifies exact dates, use them as-is.\n- End dates must be <= today (UTC).\n- Use the provided merchantId exactly: ${merchantId}.\n- Keep steps <= 4. Prefer one fetch followed by 1–2 aggregates.\n- Do NOT include chain-of-thought. Output JSON only.\n\nCAPABILITY-DRIVEN SELECTION:\n- If the intent is a single-day daily total (e.g., 'yesterday', 'today'), prefer tools tagged singleDayReliable and dailyTotals (e.g., tenzo.fetchSalesDay) followed by aggregation.\n- Use tools tagged trend for multi-day trends; breakdown for per-center breakdowns.`;

  // Additional mapping guidance so the planner can infer parameters like revenueOptions and groupKeys from user language
  const additionalGuidance = `\n\nRevenue and grouping controls (map user wording → parameters):\n- "exclude VAT" / "net of VAT" / "before VAT": set revenueOptions.includeVAT=false\n- "gross" / "incl. VAT": set revenueOptions.includeVAT=true\n- "exclude service charge": set revenueOptions.includeServiceCharge=false; "include service charge": true\n- "include discounts": set revenueOptions.includeDiscounts=true; "exclude discounts": set it false (defaults subtract discounts)\n- "include comps": set revenueOptions.includeComps=true; "exclude comps": set it false (defaults subtract comps)\n- "by location" / "per site": set aggregate.byDate.groupKeys=["date","location_id"]\n- "by revenue center": set aggregate.byDate.groupKeys=["date","revenue_center"]\n- If user doesn’t specify, omit revenueOptions and groupKeys to use system defaults\n\nExamples (parameterized, not full plans):\n- aggregate.byDate { groupKeys: ["date","location_id"] }\n- aggregate.sumRevenueByKey { revenueOptions: { includeVAT: false } }`;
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
  // Generic auto-wiring based on input schema and previous outputs
  const tool = tools[step.tool];
  if (!tool) {
    const availableTools = Object.keys(tools).join(', ');
    throw new Error(`Unknown tool: ${step.tool}. Available tools: ${availableTools}`);
  }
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
  }

  // Apply explicit param mapping hints from the tool, if any
  if (tool.paramMappingHints && stepIndex > 0) {
    const prev = previousResults[stepIndex - 1];
    const out: any = prev?.output || {};
    for (const [param, source] of Object.entries(tool.paramMappingHints)) {
      const current = (step.params as any)[param];
      const emptyArray = Array.isArray(current) && current.length === 0;
      const emptyObj = current && typeof current === 'object' && !Array.isArray(current) && Object.keys(current).length === 0;
      if (current === undefined || emptyArray || emptyObj) {
        if (source in out) {
          (step.params as any)[param] = out[source];
          console.log(`  🔄 Auto-wired param '${param}' from hint '${source}'`);
        }
      }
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

  try {
    // Clarification resume path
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
      const clarStep = (data || []).map(r => (r as any).payload).find((p: any) => p?.type === 'clarification' || p?.clarification);
      if (!clarStep) throw new Error('No pending clarification found.');
      const clar = (clarStep.clarification || clarStep) as any;
      const pick = fuzzyPickOption(answer, clar.options || []);
      if (!pick || pick.confidence < 0.7) {
        console.log(`Could not confidently match answer. Please reply with one of: ${clar.options.map((o: any, i: number) => `${i + 1}. ${o.label || o.id}`).join(' | ')}`);
        process.exit(1);
      }
      // Resume the original prompt with overrides routed via hints
      const origReq = await supabase.from('requests').select('prompt, merchant_id').eq('id', requestId).single();
      if (origReq.error) throw origReq.error;
      merchantId = String((origReq.data as any).merchant_id);
      prompt = String((origReq.data as any).prompt);
      // Carry override forward in args so we can inject into hints later
      args['override_locationIds'] = Array.isArray(pick.id) ? (pick.id as any[]).join(',') : String(pick.id);
      console.log(`Resuming with selected ${clar.key}: ${args['override_locationIds']}`);
    }
    const existing = await findActiveRequest(supabase, merchantId);
    if (existing) {
      console.log(`Found existing active request ${existing.id} for merchant ${merchantId}. Cancelling it...`);
      await cancelRequest(supabase, existing.id);
    }
    let currentRequestId: string | null = null;
    const { id } = await insertRequest(supabase, merchantId, prompt);
    currentRequestId = id;
    console.log(`Request created: ${id} (merchant: ${merchantId})`);
    await updateStatus(supabase, id, 'running');

    // PLAN
    const hints = extractSlots(prompt);
    // Apply overrides from clarification answer if present
    if (args['override_locationIds']) {
      (hints as any).locationIds = String(args['override_locationIds']).split(',').filter(Boolean);
    }
    let plan: Plan = await callOpenAIForPlan(prompt, merchantId);
    plan = PlanSchema.parse(plan);
    // Deterministic pre-validation/normalization
    const validated = validateAndNormalizePlan(plan, hints);
    plan = validated.plan;
    plan = normalizeRelativeDates(plan, prompt);
    const isDebug = (args['debug'] || 'false').toLowerCase() === 'true';
    ;(globalThis as any).__RUNREQ_DEBUG = isDebug;
    const isDryRun = (args['dry-run'] || 'false').toLowerCase() === 'true';
    await addStep(supabase, id, 'plan', plan);
    const verbose = (args['verbose'] || 'false').toLowerCase() === 'true';
    if (verbose || isDebug) {
      if (isDebug) {
        console.log('Hints:');
        console.log(JSON.stringify(hints, null, 2));
      }
      console.log('Plan:');
      console.log(JSON.stringify(plan, null, 2));
    }
    if (isDryRun) {
      console.log('Dry-run: No execution.');
      await updateStatus(supabase, id, 'done', 'Dry-run: plan created (see above).');
      process.exit(0);
    }
    console.log('Plan created. Executing steps...');

    const results: ToolResult[] = [];
    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];
      await addStep(supabase, id, 'tool_call', { tool: step.tool, params: step.params });
      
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
          await addStep(supabase, id, 'clarification', { clarification: clar });
          const msg = `Clarification needed: ${clar.question}\nOptions:\n${Array.isArray(clar.options) ? clar.options.map((o: any, idx: number) => `  ${idx + 1}. ${o.label || o.id}${o.hint ? ` (${o.hint})` : ''}`).join('\n') : ''}\nReply: tenzo answer ${id} --answer "<your choice>"`;
          console.log(msg);
          console.log('STATUS: pending_input');
          await updateStatus(supabase, id, 'pending_input');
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
    console.log('Final answer:');
    console.log(finalAnswer);
    console.log('STATUS: done');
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


