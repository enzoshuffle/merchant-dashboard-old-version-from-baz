#!/usr/bin/env tsx
/*
  Friendly CLI wrapper for conversation runs.

  Usage examples:
    npm run tenzo -- ask "revenue last week" --merchant merch123 --debug
    npm run tenzo -- help
*/

import { spawn } from 'child_process';
import readline from 'readline';
import fs from 'fs';
import path from 'path';
// Old conversation logic removed - LLM handles context internally

// Load environment variables from .env files (same as run-request.ts)
import dotenv from 'dotenv';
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

// Optimize Tenzo API scopes to only request working ones
process.env.TENZO_SCOPES = 'tenzo/area:read tenzo/location:read tenzo/sales:read tenzo/forecast:read';

// Simple global conversation context storage
class ConversationContext {
  private readonly contextFile = '.tenzo-conversations/global-context.json';
  private readonly maxEntries = 100; // Keep last 100 conversations

  constructor() {
    this.ensureContextDir();
  }

  private ensureContextDir(): void {
    const contextDir = path.dirname(this.contextFile);
    if (!fs.existsSync(contextDir)) {
      fs.mkdirSync(contextDir, { recursive: true });
    }
  }

  async loadContext(): Promise<ConversationEntry[]> {
    try {
      if (!fs.existsSync(this.contextFile)) {
        return [];
      }
      const data = await fs.promises.readFile(this.contextFile, 'utf8');
      const context = JSON.parse(data) as ConversationEntry[];
      return context.slice(-this.maxEntries); // Keep only recent entries
    } catch (error) {
      return []; // Return empty context if file is corrupted
    }
  }

  async saveContext(context: ConversationEntry[]): Promise<void> {
    // Keep only the most recent entries
    const recentContext = context.slice(-this.maxEntries);
    await fs.promises.writeFile(this.contextFile, JSON.stringify(recentContext, null, 2), 'utf8');
  }

  async addEntry(entry: ConversationEntry): Promise<void> {
    const context = await this.loadContext();
    context.push(entry);
    await this.saveContext(context);
  }

  // Find relevant context for the current query
  async findRelevantContext(currentQuery: string): Promise<ConversationEntry[]> {
    const context = await this.loadContext();
    if (context.length === 0) return [];

    // Simple relevance scoring based on query similarity
    const relevant = context
      .map(entry => ({
        entry,
        score: this.calculateRelevanceScore(currentQuery, entry)
      }))
      .filter(item => item.score > 0.3) // Only include somewhat relevant entries
      .sort((a, b) => b.score - a.score)
      .slice(0, 5) // Top 5 most relevant
      .map(item => item.entry);

    return relevant;
  }

  private calculateRelevanceScore(query: string, entry: ConversationEntry): number {
    const queryLower = query.toLowerCase();
    let score = 0;

    // Score based on intent similarity
    if (entry.query.intent.toLowerCase().includes(queryLower) || 
        queryLower.includes(entry.query.intent.toLowerCase())) {
      score += 0.5;
    }

    // Score based on time range
    if (entry.query.timeRange.toLowerCase().includes(queryLower) || 
        queryLower.includes(entry.query.timeRange.toLowerCase())) {
      score += 0.3;
    }

    // Score based on entities
    entry.query.entities.forEach(entity => {
      if (queryLower.includes(entity.toLowerCase())) {
        score += 0.2;
      }
    });

    // Score based on metrics
    entry.query.metrics.forEach(metric => {
      if (queryLower.includes(metric.toLowerCase())) {
        score += 0.2;
      }
    });

    // Bonus for recent entries
    const hoursAgo = (Date.now() - new Date(entry.timestamp).getTime()) / (1000 * 60 * 60);
    if (hoursAgo < 24) score += 0.1;

    return Math.min(score, 1.0);
  }
}

// Precise conversation data structures
interface ConversationEntry {
  timestamp: string;
  merchantId: string;
  prompt: string;
  
  // EXACT query details
  query: {
    intent: string;           // "revenue analysis", "location breakdown"
    timeRange: string;        // "last week", "August 23"
    entities: string[];       // ["Manchester", "Dockside"]
    metrics: string[];        // ["revenue", "tickets"]
  };
  
  // EXACT transformations used
  execution: {
    tools: string[];          // ["tenzo.fetchRevenueCentersPerLocation", "aggregate.byDate"]
    dataFlow: string[];       // ["fetch → aggregate → enrich → present"]
    keyResults: string[];     // ["Total: $95,078.67", "Peak: August 23"]
  };
  
  // LLM can search by these fields
  tags: string[];             // ["revenue", "location", "weekly", "spike"]
}

// Simple LLM Agent that handles all queries intelligently
class SimpleLLMAgent {
  private lastPrompt: string = '';
  private conversationHistory: Array<{
    prompt: string;
    plan: any;
    results: any;
    timestamp: Date;
  }> = [];
  private storage: ConversationContext;
  
  constructor(private merchantId: string, private debug: boolean = false) {
    this.storage = new ConversationContext();
  }

  async process(prompt: string): Promise<any> {
    try {
      this.lastPrompt = prompt;
      // Import tools dynamically
      const { tools } = await import('./toolRegistry');
      
      // Load conversation context
      const conversation = await this.storage.loadContext();
      
      // Get tool descriptions for LLM
      const toolDescriptions = Object.entries(tools).map(([name, tool]) => ({
        name,
        description: tool.description,
        inputSchema: tool.inputSchema,
        outputSchema: tool.outputSchema
      }));
      
      // Create LLM prompt with conversation context
      const systemPrompt = `You are an intelligent analytics agent. You have access to these tools:

${toolDescriptions.map(t => `- ${t.name}: ${t.description}`).join('\n')}

Your job is to:
1. Understand what the user wants
2. Select the appropriate tools
3. Create an execution plan
4. Execute the plan and return results

Current merchant: ${this.merchantId}

${this.buildConversationContext(conversation)}

User request: "${prompt}"

Respond with a JSON plan like this:
{
  "plan": {
    "steps": [
      {
        "tool": "tool_name",
        "params": { "param1": "value1" }
      }
    ],
    "explanation": "What I'm going to do"
  }
}`;

      // ACTUALLY CALL THE LLM (not hardcoded rules!)
      const plan = await this.callLLMForPlan(systemPrompt, prompt);
      
      // Execute the plan
      let results = await this.executePlan(plan, tools);
      
      // Self-correction is disabled since our improved prompt generates complete workflows
      // const correctedPlan = await this.validateAndCorrectWorkflow(plan, results, prompt);
      // if (correctedPlan) {
      //   if (this.debug) console.log(`🔄 Executing corrected workflow...`);
      //   results = await this.executePlan(correctedPlan, tools);
      // }
      
      // Store conversation entry
      await this.storeConversationEntry(prompt, plan, results);
      
      this.conversationHistory.push({ prompt, plan: plan, results, timestamp: new Date() });
      const response = await this.generateConversationalResponse(prompt, results);
      return { status: 'success', prompt, merchantId: this.merchantId, plan: plan, results, response };
    } catch (error) {
      console.error('❌ Error in SimpleLLMAgent.process:', error);
      throw error;
    }
  }

  private async storeConversationEntry(prompt: string, plan: any, results: any[]): Promise<void> {
    try {
      // Extract real data from results and plan
      const intent = this.extractIntent(prompt);
      const timeRange = this.extractTimeRange(prompt, results);
      const entities = this.extractEntities(results);
      const metrics = this.extractMetrics(results);
      const tools = this.extractTools(plan);
      const dataFlow = this.extractDataFlow(plan);
      const keyResults = this.extractKeyResults(results);
      const tags = this.extractTags(prompt, results);
      
      const entry: ConversationEntry = {
        timestamp: new Date().toISOString(),
        merchantId: this.merchantId,
        prompt,
        query: {
          intent,
          timeRange,
          entities,
          metrics
        },
        execution: {
          tools,
          dataFlow,
          keyResults
        },
        tags
      };
      
      await this.storage.addEntry(entry);
    } catch (error) {
      if (this.debug) {
        console.error('⚠️ Failed to store conversation entry:', error);
      }
    }
  }

  private extractIntent(prompt: string): string {
    const lower = prompt.toLowerCase();
    if (lower.includes('revenue')) return 'revenue analysis';
    if (lower.includes('location')) return 'location breakdown';
    if (lower.includes('ticket')) return 'ticket analysis';
    if (lower.includes('trend')) return 'trend analysis';
    if (lower.includes('compare')) return 'comparison analysis';
    return 'general analysis';
  }

  private extractTimeRange(prompt: string, results: any[]): string {
    const lower = prompt.toLowerCase();
    if (lower.includes('today')) return 'today';
    if (lower.includes('yesterday')) return 'yesterday';
    if (lower.includes('last week')) return 'last week';
    if (lower.includes('last month')) return 'last month';
    if (lower.includes('august')) return 'August 2025';
    return 'recent period';
  }

  private extractEntities(results: any[]): string[] {
    const entities: string[] = [];
    results.forEach(result => {
      if (result.result && result.result.aggregated) {
        result.result.aggregated.forEach((row: any) => {
          if (row.location_name && !entities.includes(row.location_name)) {
            entities.push(row.location_name);
          }
        });
      }
    });
    return entities.slice(0, 5); // Max 5 entities
  }

  private extractMetrics(results: any[]): string[] {
    const metrics: string[] = [];
    results.forEach(result => {
      if (result.tool.includes('revenue')) metrics.push('revenue');
      if (result.tool.includes('ticket')) metrics.push('tickets');
      if (result.tool.includes('location')) metrics.push('locations');
    });
    return [...new Set(metrics)]; // Remove duplicates
  }

  private extractTools(plan: any): string[] {
    return plan.steps?.map((step: any) => step.tool) || [];
  }

  private extractDataFlow(plan: any): string[] {
    const tools = this.extractTools(plan);
    if (tools.length === 0) return [];
    
    const flow: string[] = [];
    if (tools.some(t => t.includes('fetch'))) flow.push('fetch');
    if (tools.some(t => t.includes('aggregate'))) flow.push('aggregate');
    if (tools.some(t => t.includes('join'))) flow.push('enrich');
    if (tools.some(t => t.includes('toTable'))) flow.push('present');
    
    return flow.length > 0 ? [flow.join(' → ')] : [];
  }

  private extractKeyResults(results: any[]): string[] {
    const keyResults: string[] = [];
    
    for (const step of results) {
      const out = step?.result;
      const rows: any[] | undefined = Array.isArray(out?.aggregated)
        ? out.aggregated
        : Array.isArray(out?.rows)
          ? out.rows
          : undefined;
      if (!rows || rows.length === 0) continue;

      // If there is a 'total' field across rows, report overall total safely
      const hasTotalField = rows.some(r => r && typeof r.total === 'number');
      if (hasTotalField) {
        const sumTotal = rows.reduce((acc, r) => acc + (typeof r.total === 'number' ? r.total : 0), 0);
        if (sumTotal > 0) keyResults.push(`Total: ${sumTotal}`);
      }

      // If there is a 'count' field, report overall count
      const hasCountField = rows.some(r => r && typeof r.count === 'number');
      if (hasCountField) {
        const sumCount = rows.reduce((acc, r) => acc + (typeof r.count === 'number' ? r.count : 0), 0);
        if (sumCount > 0) keyResults.push(`Count: ${sumCount}`);
      }

      // If there is a 'revenue' field, report peak revenue value
      const hasRevenueField = rows.some(r => r && typeof r.revenue === 'number');
      if (hasRevenueField) {
        const maxRevenue = rows.reduce((max, r) => {
          const v = typeof r.revenue === 'number' ? r.revenue : -Infinity;
          return v > max ? v : max;
        }, -Infinity);
        if (isFinite(maxRevenue)) keyResults.push(`Peak: $${maxRevenue.toFixed(2)}`);
      }
    }
    
    return keyResults.slice(0, 3); // Max 3 key results
  }

  private extractTags(prompt: string, results: any[]): string[] {
    const tags: string[] = [];
    const lower = prompt.toLowerCase();
    
    // Add tags based on prompt content
    if (lower.includes('revenue')) tags.push('revenue');
    if (lower.includes('location')) tags.push('location');
    if (lower.includes('weekly')) tags.push('weekly');
    if (lower.includes('monthly')) tags.push('monthly');
    if (lower.includes('spike')) tags.push('spike');
    if (lower.includes('trend')) tags.push('trend');
    
    // Add tags based on results
    if (results.some(r => r.tool.includes('revenue'))) tags.push('revenue-data');
    if (results.some(r => r.tool.includes('location'))) tags.push('location-data');
    
    return [...new Set(tags)]; // Remove duplicates
  }

  private buildConversationContext(conversation: ConversationEntry[]): string {
    if (conversation.length === 0) {
      return '';
    }

    const recent = conversation.slice(-3); // Last 3 exchanges
    const context = recent.map(entry => 
      `Previous: "${entry.prompt}" → ${entry.query.intent} (${entry.query.timeRange})`
    ).join('\n');

    return `\nConversation Context:\n${context}\n\nUse this context to provide more relevant and connected responses.`;
  }

  private async generateConversationalResponse(prompt: string, results: any[]): Promise<string> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable not set');
    }

    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    
    // Create a summary of the results for the LLM, using the summarized outputs
    const resultsSummary = results.map(r => ({
      tool: r.tool,
      output: this.summarizeToolOutput(r.result)
    }));

    const conversationPrompt = `You are a helpful analytics assistant. The user asked: "${prompt}"

Here are the results from the analysis tools (already summarized for clarity):
${JSON.stringify(resultsSummary, null, 2)}

IMPORTANT: When referencing locations in your response, use the human-readable location names (like "Manchester", "Dockside", "Bold St", "The One O'Clock Gun") rather than location IDs. The data has been enriched with these names.

Please provide a conversational, insightful response that:
1. Directly answers the user's question
2. Highlights key insights from the data
3. Uses natural language (not raw data dumps)
4. Suggests relevant follow-up questions or analysis
5. Maintains a helpful, conversational tone
6. Always uses location names instead of IDs when discussing locations

If the data shows trends, explain them. If there are interesting patterns, point them out. Make the user feel like they're talking to a knowledgeable analyst.

Respond in a conversational way:`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'You are a helpful analytics assistant that presents data insights conversationally.' },
          { role: 'user', content: conversationPrompt }
        ],
        temperature: 0.7,
        max_tokens: 1000
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('No content received from LLM');
    }

    return content;
  }

  private summarizeToolOutput(output: any): any {
    // Normalize rows with a friendly location label if available
    const rows = Array.isArray(output?.rows) ? output.rows : Array.isArray(output?.aggregated) ? output.aggregated : undefined;
    if (rows && rows.length) {
      return rows.map((r: any) => ({
        date: r.date || r.date_of_business,
        location: (typeof r.location_name === 'string' && r.location_name) || r.location || r.location_id,
        revenue: typeof r.revenue === 'number' ? r.revenue : (r.paid_sales_with_tax ?? 0) + (r.included_service_charge_with_tax ?? 0) + (r.promos_with_tax ?? 0) + (r.comps_with_tax ?? 0),
        tickets: r.tickets ?? r.number_transactions
      }));
    }
    return output;
  }

  private async callLLMForPlan(systemPrompt: string, userPrompt: string): Promise<any> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable not set');
    }

    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    
    if (this.debug) console.log('🤖 Calling LLM to create execution plan...');
    
    // Import the same tool information functions that run-request.ts uses
    const { getToolDescriptions, getToolUsagePatterns, getToolRelationships, tools } = await import('./toolRegistry');
    
    const ENABLED_TOOLS = getToolDescriptions();
    const toolUsagePatterns = getToolUsagePatterns();
    const toolRelationships = getToolRelationships();
    
    // Build the same sophisticated prompt structure as run-request.ts
    const allowedToolsBlock = ENABLED_TOOLS.map((t) => `- ${t.signature}`).join('\n');
    
    const toolUsageBlock = toolUsagePatterns.map(tool => 
      `${tool.name}:\n` +
      `  Usage: ${tool.patterns.join('; ')}\n` +
      `  Examples: ${tool.examples.join(' | ')}`
    ).join('\n\n');
    
    const toolRelationshipsBlock = toolRelationships.map(tool => 
      `${tool.name} → ${tool.relatedTools.join(', ')}`
    ).join('\n');
    
    const toolCapabilitiesBlock = ENABLED_TOOLS.map(t => {
      const meta: any = tools[t.name] || {};
      const tags = Array.isArray(meta.tags) ? meta.tags.join(',') : '';
      const inputKinds = Array.isArray(meta.inputKinds) ? meta.inputKinds.join(',') : '';
      const preferredFor = meta.preferredFor ? JSON.stringify(meta.preferredFor) : '{}';
      return `${t.name}: tags=${tags}; inputKinds=${inputKinds}; preferredFor=${preferredFor}`;
    }).join('\n');

    const today = new Date();
    const todayIso = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
      .toISOString()
      .slice(0, 10);

    const system = `You are a planning agent that converts a user's analytics request into a strict JSON execution plan.
You MUST output only valid JSON matching this schema:
{"version":"1.0","intent":"string","steps":[{"tool":"string","params":{}}],"explanation":"string","assumptions":["string"],"data_scope":{"dates":{"start":"YYYY-MM-DD","end":"YYYY-MM-DD"},"entities":["<merchantId>"]},"metrics":["tickets"],"post_processing":"string"}

Allowed tools ONLY (and param shapes):
${allowedToolsBlock}

TOOL USAGE PATTERNS:
${toolUsageBlock}

TOOL RELATIONSHIPS:
${toolRelationshipsBlock}

TOOL CAPABILITIES:
${toolCapabilitiesBlock}

IMPORTANT: The system will automatically handle result presentation - you don't need to include aggregate.composeAnswer in your plans.

CRITICAL DATA FLOW RULES:
- For ANY aggregation tool (detectTrends, calculateGrowthRate, peakHoursAnalysis, etc.), you MUST set the data parameter to an empty array [] - the system will automatically pass the output from the previous step
- NEVER hardcode data values in your plan - always use [] for data parameters
- The system automatically chains data between steps
- ALWAYS provide required parameters for fetch tools (merchantId, startDate, endDate)
- For tenzo.fetchRevenueCenters, you MUST include: merchantId, startDate, endDate
- For tenzo.fetchSalesDay, you MUST include: merchantId, startDate, endDate

WORKFLOW DISCOVERY:
Instead of following hardcoded patterns, discover the right workflow:

1. Identify what data you need (look at TOOL CAPABILITIES for data fetching tools)
2. Identify how to process it (look for aggregation/analysis tools)
3. Identify how to present results (look for presentation tools)
4. Use TOOL RELATIONSHIPS to understand how tools can be chained

IMPORTANT: For location breakdowns, you MUST include these steps in order:
1. Data fetching (e.g., tenzo.fetchRevenueCentersPerLocation)
2. Aggregation (e.g., aggregate.byDate with groupKeys: ["date", "location_id"])
3. Location enrichment (tenzo.fetchLocations + aggregate.joinLocationNames)
4. Final presentation (aggregate.toTable)

The system will automatically handle data flow between steps using paramMappingHints.

WORKFLOW BUILDING:
- Build your workflow based on the discovered tools and their relationships
- Use the TOOL CAPABILITIES to find tools that match your requirements
- Let the system handle data flow automatically using paramMappingHints

Rules:
- Today (UTC) is ${todayIso}. Respect it when computing relative ranges.
- If the user asks for relative time like "last 7 days": end at today (UTC), cap ranges to <= 31 days.
- If the user specifies exact dates, use them as-is.
- End dates must be <= today (UTC).
- Use the provided merchantId exactly: ${this.merchantId}.
- Keep steps <= 4. Prefer one fetch followed by 1–2 aggregates.
- Do NOT include chain-of-thought. Output JSON only.

CAPABILITY-DRIVEN SELECTION:
Use the TOOL CAPABILITIES section above to discover the right tools for your needs:

- For single-day totals: Look for tools tagged with 'singleDayReliable' and 'dailyTotals'
- For multi-day trends: Look for tools tagged with 'trend' 
- For location breakdowns: Look for tools tagged with 'location', 'locationBreakdown', or 'perLocation'
- For aggregation: Look for tools tagged with 'aggregation', 'grouping', or 'temporal'
- For presentation: Look for tools tagged with 'presentation', 'table', or 'output'

DISCOVERY INSTRUCTIONS:
1. First, identify what type of analysis you need
2. Look at the TOOL CAPABILITIES to find tools that match your requirements
3. Use TOOL RELATIONSHIPS to understand how tools can be chained together
4. Build your workflow from the discovered tools, not from hardcoded patterns

Revenue and grouping controls (map user wording → parameters):
- "exclude VAT" / "net of VAT" / "before VAT": set revenueOptions.includeVAT=false
- "gross" / "incl. VAT": set revenueOptions.includeVAT=true
- "exclude service charge": set revenueOptions.includeServiceCharge=false; "include service charge": true
- "include discounts": set revenueOptions.includeDiscounts=true; "exclude discounts": set it false (defaults subtract discounts)
- "include comps": set revenueOptions.includeComps=true; "exclude comps": set it false (defaults subtract comps)
- "by location" / "per site": set aggregate.byDate.groupKeys=["date","location_id"] (or ["month","location_id"] if monthly)
- "by revenue center": set aggregate.byDate.groupKeys=["date","revenue_center"]
- If user doesn't specify, omit revenueOptions and groupKeys to use system defaults

Examples (parameterized, not full plans):
- aggregate.byDate { groupKeys: ["date","location_id"] }
- aggregate.byDate { groupKeys: ["month","location_id"] }
- aggregate.sumRevenueByKey { revenueOptions: { includeVAT: false } }

For multi-dimensional breakdowns:
- Use the appropriate data fetching tool based on the dimensions needed
- Aggregate the data using the appropriate grouping tools
- Enrich the data with human-readable names if reference data is available
- Present the results in a clear, readable format

Guidance on grouping:
- groupBy should be a single temporal key ("date" or "month" or "week")
- Use groupKeys for additional dimensions as needed
- Choose the appropriate aggregation tool based on the data structure and requirements`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          {
            role: 'user',
            content: `User request: ${userPrompt}\nMerchant: ${this.merchantId}\nReturn ONLY JSON for the plan.`
          }
        ],
        temperature: 0, // Same as run-request.ts
        max_tokens: 1000
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('No content received from LLM');
    }

    if (this.debug) console.log('🤖 LLM Response:', content);
    
    // Parse the JSON plan from LLM response
    try {
      // Extract JSON from the response (in case LLM adds extra text)
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in LLM response');
      }
      
      const plan = JSON.parse(jsonMatch[0]);
      if (this.debug) console.log('✅ Plan parsed successfully:', plan);
      
      return plan;
      
    } catch (parseError) {
      console.error('❌ Failed to parse LLM response as JSON:', parseError);
      console.error('Raw LLM response:', content);
      throw new Error(`Failed to parse LLM plan: ${(parseError as any)?.message || String(parseError)}`);
    }
  }

  private async executePlan(plan: any, tools: any): Promise<any> {
    const results: Array<{ tool: string; result: any }> = [];
    
    const pickArrayOutput = (out: any): any[] | undefined => {
      if (!out) return undefined;
      if (Array.isArray(out)) return out;
      if (Array.isArray(out.rows)) return out.rows;
      if (Array.isArray(out.aggregated)) return out.aggregated;
      if (Array.isArray(out.breakdown)) return out.breakdown;
      if (Array.isArray(out.topN)) return out.topN;
      return undefined;
    };
    const pickMapOutput = (out: any): Record<string, any> | undefined => {
      if (!out) return undefined;
      if (out.revenueMap && typeof out.revenueMap === 'object') return out.revenueMap;
      if (out.entries && typeof out.entries === 'object') return out.entries;
      if (!Array.isArray(out) && typeof out === 'object') return out as Record<string, any>;
      return undefined;
    };

    for (const [stepIndex, step] of plan.steps.entries()) {
      const tool = tools[step.tool];
      if (!tool) {
        throw new Error(`Tool not found: ${step.tool}`);
      }
      
      // Minimal auto-wiring like run-request
      const params = step.params || (step.params = {});
      const prevOut = results.length > 0 ? results[results.length - 1].result : undefined;

              // Apply tool-specific param mapping hints (like the legacy system)
        if (tool?.paramMappingHints && stepIndex > 0) {
          for (const [param, source] of Object.entries(tool.paramMappingHints)) {
            const current = (params as any)[param];
            const isEmptyArray = Array.isArray(current) && current.length === 0;
            const isEmptyObject = current && typeof current === 'object' && !Array.isArray(current) && Object.keys(current).length === 0;
            
            if (current === undefined || isEmptyArray || isEmptyObject) {
              // Search backwards through previous results to find the step that has the required field
              let found = false;
              for (let i = results.length - 1; i >= 0; i--) {
                const prevOut = results[i].result;
                if (typeof source === 'string' && source in prevOut) {
                  (params as any)[param] = prevOut[source];
                  if (this.debug) console.log(`  🔄 Auto-wired param '${param}' from hint '${source}' (from step ${i + 1})`);
                  found = true;
                  break;
                }
              }
              if (!found && this.debug) {
                console.log(`  ⚠️ Could not find '${source}' in any previous step for param '${param}'`);
              }
            }
          }
        }

      // Special: composeAnswer collects all prior results
      if (step.tool === 'aggregate.composeAnswer') {
        // Transform results to the structure composeAnswer expects: { name, output }
        const transformedResults = results.map(r => ({
          name: r.tool,
          output: r.result
        }));
        (params as any).results = transformedResults;
        (params as any).prompt = this.lastPrompt;
        // Ensure composeAnswer has proper context to avoid undefined errors
        (params as any).context = (params as any).context || {
          currency: 'GBP',
          metric: 'revenue',
          merchantId: this.merchantId
        };
      }

      if (this.debug) console.log(`🔧 Executing: ${step.tool}`);
      try {
        const result = await tool.execute(params);
        if (this.debug) {
          console.log(`  📊 Tool output:`, JSON.stringify(result, null, 2));
        }
        results.push({ tool: step.tool, result });
      } catch (error) {
        console.error('❌ Error executing tool:', step.tool);
        if (this.debug) {
          console.error('❌ Error details:', error);
          if (error instanceof Error) {
            console.error('❌ Stack trace:', error.stack);
          }
        } else {
          console.error('❌', (error as any)?.message || String(error));
        }
        throw error;
      }
    }
    
    // Return results - conversational response is handled in the main process method
    return results;
  }

  private async validateAndCorrectWorkflow(plan: any, results: any[], prompt: string): Promise<any | null> {
    // Check if workflow is complete based on intent
    const needsLocationEnrichment = prompt.toLowerCase().includes('location') && 
                                   !plan.steps.some(step => step.tool === 'tenzo.fetchLocations');
    
    const needsPresentation = !plan.steps.some(step => step.tool === 'aggregate.toTable');
    
    const hasIncompleteData = results.some(result => 
      result.result && 
      result.result.aggregated && 
      result.result.aggregated.some((row: any) => row.location_id && !row.location_name)
    );
    
    if (needsLocationEnrichment || needsPresentation || hasIncompleteData) {
      if (this.debug) {
        console.log(`⚠️  Workflow validation failed:`);
        if (needsLocationEnrichment) console.log(`  - Missing location enrichment step`);
        if (needsPresentation) console.log(`  - Missing presentation step`);
        if (hasIncompleteData) console.log(`  - Data has incomplete location information`);
      }
      
      // Ask LLM to fix the workflow
      return await this.fixIncompleteWorkflow(plan, results, prompt, {
        needsLocationEnrichment,
        needsPresentation,
        hasIncompleteData
      });
    }
    
    return null; // Workflow is complete
  }

  private async fixIncompleteWorkflow(
    originalPlan: any, 
    results: any[], 
    prompt: string,
    issues: { needsLocationEnrichment: boolean; needsPresentation: boolean; hasIncompleteData: boolean }
  ): Promise<any> {
    if (this.debug) console.log(`🔧 Asking LLM to fix incomplete workflow...`);
    
    const fixPrompt = `Fix this incomplete plan by adding missing steps.

CURRENT: ${originalPlan.steps.map(s => s.tool).join(' → ')}

ADD THESE STEPS:
${issues.needsLocationEnrichment ? 'tenzo.fetchLocations → aggregate.joinLocationNames → ' : ''}${issues.needsPresentation ? 'aggregate.toTable' : ''}

Return ONLY valid JSON like this:
{"version":"1.0","intent":"same","steps":[{"tool":"tenzo.fetchRevenueCentersPerLocation","params":{}},{"tool":"aggregate.byDate","params":{}},{"tool":"tenzo.fetchLocations","params":{}},{"tool":"aggregate.joinLocationNames","params":{}},{"tool":"aggregate.toTable","params":{}}]}`;

    const fixedPlanJson = await this.callLLMForPlan(fixPrompt, '');
    
    try {
      const fixedPlan = JSON.parse(fixedPlanJson);
      if (this.debug) console.log(`✅ LLM fixed workflow:`, JSON.stringify(fixedPlan.steps.map(s => s.tool)));
      return fixedPlan;
    } catch (error) {
      console.error(`❌ Failed to parse fixed plan:`, error);
      throw new Error('LLM failed to fix incomplete workflow');
    }
  }

  private getLastWeekStart(): string {
    const now = new Date();
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return lastWeek.toISOString().slice(0, 10);
  }

  private getLastWeekEnd(): string {
    const now = new Date();
    return now.toISOString().slice(0, 10);
  }

  private getYesterday(): string {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return yesterday.toISOString().slice(0, 10);
  }

  // Optimize Tenzo API scopes to only request working ones
  private getOptimizedTenzoScopes(): string[] {
    // Based on actual granted scopes from our tests, only request what works
    return [
      'tenzo/area:read',
      'tenzo/location:read', 
      'tenzo/sales:read',
      'tenzo/forecast:read'
    ];
  }
}

function parseArgs(argv: string[]): { cmd?: string; rest: string[] } {
  const args = argv.slice(2);
  const cmd = args[0] && !args[0].startsWith('--') ? args[0] : undefined;
  const rest = cmd ? args.slice(1) : args;
  return { cmd, rest };
}

function runNode(commandArgs: string[]): Promise<number> {
  return new Promise((resolve) => {
    const p = spawn('tsx', commandArgs, { stdio: 'inherit', env: { ...process.env, DOTENV_SILENT: 'true', DOTENV_CONFIG_SILENT: 'true', DOTENVX_QUIET: 'true' } });
    p.on('close', (code) => resolve(code || 0));
  });
}

function help() {
  console.log(`tenzo CLI

Commands:
  tenzo ask "<prompt>" --merchant <linkId> [--debug]
  tenzo help

Examples:
  tenzo ask "break down revenue by location last week" --merchant merchantaq9b4o
  tenzo ask "revenue last month" --merchant merch123 --debug

Interactive commands:
  /help            Show this help
  /debug on|off    Toggle debug logging for this session
`);
}

async function main() {
  const { cmd, rest } = parseArgs(process.argv);

  if (!cmd) {
    // Interactive REPL mode
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const defaultMerchant = process.env.TENZO_DEFAULT_MERCHANT || 'merchantaq9b4o';
    let merchantId: string = defaultMerchant;
    let debugMode = false;
    // LLM handles conversation context internally
    const askQ = (q: string) => new Promise<string>((res) => rl.question(q, (a) => res(a)));
    console.log(`Connected to merchant: ${merchantId}`);
    console.log('Welcome! Ask a question to get started. For other commands, type /help');
    
    for (;;) {
      const line = (await askQ('tenzo> ')).trim();
      if (!line) continue;
      if (line === 'exit' || line === 'quit') break;
      if (line === 'help' || line === '/help' || line === '?') { help(); continue; }
      if (line.startsWith('/debug')) {
        const arg = line.split(/\s+/)[1] || '';
        if (arg.toLowerCase() === 'on') debugMode = true;
        else if (arg.toLowerCase() === 'off') debugMode = false;
        else debugMode = !debugMode;
        console.log(`Debug ${debugMode ? 'ON' : 'OFF'}`);
        continue;
      }
      
      // Treat as a fresh question
      {
        // Use our LLM Agent instead of run-request.ts
        const agent = new SimpleLLMAgent(merchantId, debugMode);
        try {
          console.log(`🤖 Processing: "${line}"`);
          const result = await agent.process(line);
          
          if (debugMode) {
            console.log('Debug - Full result:', result);
          }
          
          // Display the conversational response
          if (result.response) {
            console.log(result.response);
          }
        } catch (error) {
          console.error('Error:', error);
          if (debugMode) {
            console.error('Debug - Full error:', error);
          }
        }
      }
    }
    rl.close();
    process.exit(0);
  }

  if (cmd === 'ask') {
    // Use our new LLM Agent instead of run-request.ts
    const args: string[] = [];
    let prompt = '';
    let merchantId = '';
    let debugFlag = false;
    
    // Parse arguments
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '--merchant' && i + 1 < rest.length) {
        merchantId = rest[i + 1];
        i++; // Skip the value
      } else if (rest[i] === '--prompt' && i + 1 < rest.length) {
        prompt = rest[i + 1];
        i++; // Skip the value
      } else if (rest[i] === '--debug') {
        debugFlag = true;
      } else if (!rest[i].startsWith('--') && !prompt) {
        // First non-flag argument is the prompt
        prompt = rest[i];
      }
    }
    
    if (!prompt) {
      console.error('Usage: tenzo ask "<prompt>" --merchant <merchantId>');
      process.exit(1);
    }
    
    if (!merchantId) {
      console.error('Usage: tenzo ask "<prompt>" --merchant <merchantId>');
      process.exit(1);
    }
    
    // Use our LLM Agent
    const agent = new SimpleLLMAgent(merchantId, debugFlag);
    try {
      const result = await agent.process(prompt);
      
      if (result.status === 'success') {
        if (debugFlag) {
          console.log(`📋 Plan:`, JSON.stringify(result.plan, null, 2));
          console.log(`📊 Results:`, JSON.stringify(result.results, null, 2));
        }
        
        // Display the conversational response cleanly
        if (result.response) {
          console.log(result.response);
        }
      } else {
        console.log(`❌ Error: ${result.error}`);
        process.exit(1);
      }
    } catch (error) {
      console.error('Error:', error);
      process.exit(1);
    }
    
    process.exit(0);
  }

  console.error(`Unknown command: ${cmd}`);
  help();
  process.exit(1);
}

main();


