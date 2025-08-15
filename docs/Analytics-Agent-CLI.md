# Analytics Agent (CLI)

A conversational analytics CLI that uses natural language to query Tenzo data and generate insights.

## Environment Setup

Required environment variables:

```bash
# OpenAI API for LLM planning
OPENAI_API_KEY=sk-...

# Supabase for request storage and history
SUPABASE_URL=https://...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Tenzo OAuth credentials
TENZO_CLIENT_ID=...
TENZO_CLIENT_SECRET=...
```

## Usage

### Interactive Mode
```bash
npm run tenzo
# or
npm run agent
```
Launches an interactive REPL where you can ask questions directly.

### Command Mode
```bash
# Ask a question
npm run tenzo -- ask "what were my sales yesterday?" --merchant <id>
# or
npm run agent -- ask "what were my sales yesterday?" --merchant <id>

# Resume a clarification request
npm run tenzo -- answer <requestId> --answer "option 2"

# Check available Tenzo scopes
npm run tenzo -- scope

# Debug mode (verbose output)
npm run tenzo -- ask "..." --merchant <id> --debug

# Dry run (plan validation only)
npm run tenzo -- ask "..." --merchant <id> --dry-run
```

## Progress Phases

The CLI shows progress through these phases:
- **Planning**: LLM generating execution plan
- **Fetching Data**: Calling Tenzo APIs
- **Analyzing Data**: Running aggregations and analysis
- **Composing Response**: LLM generating final answer

## Confidence Scoring

Every request shows confidence scores for parsed elements:
- **✅ High (70%+)**: Clear understanding, proceeding automatically
- **⚠️ Medium (40-70%)**: Some ambiguity, may need clarification
- **❌ Low (0-40%)**: Unclear, will likely need user input

Use `--debug` to see detailed reasoning for each confidence score.

## Answer Provenance

Every answer includes traceability:
- **Data Source**: Which endpoints were queried and how many records
- **Fetch Window**: Date range used (with fallback widening if needed)
- **Calculation**: How metrics were computed (e.g., "Revenue = gross - promos - comps")
- **Notes**: Important caveats (e.g., "Using tickets as proxy for customers")

## Parsed Results Display

Before execution, the system shows what it understood:
```
🤖 I parsed from your request:
  📝 Interpretation: "show revenue for yesterday at Maray"
  📊 Metric: revenue
  📅 Date Intent: yesterday
  🏪 Locations: Maray
  🔢 Grouping: Not specified
  💰 Revenue Options: Use defaults

📊 Overall Confidence: 85%
  ✅ metric: 90% - Clear metric specified
  ✅ dateIntent: 80% - Date reference found
  ⚠️ locations: 70% - 1 location(s) identified
  ❌ grouping: 0% - No specific locations mentioned
  ❌ revenueOptions: 0% - Using standard revenue calculation
```

## Clarification Flow

When the system needs more information:
1. Shows `STATUS: pending_input`
2. Presents numbered options or asks for specific input
3. Reply with option number or natural language
4. System continues processing

Example:
```
Which location did you mean?
[1] Maray Liverpool (Dale Street)
[2] Maray Manchester (City Centre)
[3] Bold Street

> 2
```

## Troubleshooting

### Scope Issues
```bash
npm run tenzo -- scope
```
Shows which Tenzo OAuth scopes your client has access to.

### Missing Data
- Check if date range is too recent (data ingestion delay)
- Verify location/area names match Tenzo records
- Use `--debug` to see detailed execution steps

### Debug Mode
Add `--debug` to any command to see:
- LLM planning steps
- Tool execution details
- Parameter auto-wiring
- Raw API responses

## Current Architecture

### Core CLI
- **`scripts/tenzo.ts`**: Interactive CLI wrapper
- **`scripts/run-request.ts`**: Main executor (prints PHASE + STATUS)

### Tool System
- **`scripts/toolRegistry.ts`**: Safe tools + presenters + auto-wiring
- **`scripts/planValidator.ts`**: Plan validation/rewrite (adds compose step)
- **`scripts/slotExtractor.ts`**: Prompt parsing (metric/date/group/locations)

### Utilities
- **`scripts/dateResolver.ts`**: Relative date resolution
- **`scripts/intent.ts`**: Intent classification (NEW_QUERY, DRILL_DOWN, COMPARE)
- **`scripts/conversation.ts`**: Simple conversation context
- **`scripts/tenzo-scope-check.ts`**: Scope diagnostics

### Current Focus
- Clear, human-readable parsing display (metric, dates, locations, grouping, revenue options)
- Built-in clarification flow with `STATUS: pending_input`
- Flexible Tenzo querying via tool registry (`scripts/toolRegistry.ts`)

### Backend
- **`api-app/server-lib/tenzoApi.ts`**: Tenzo wrapper (relaxed scope validation)
- **`api-app/server-lib/tenzoTools.ts`**: Low-level API functions

## Example Queries

```bash
# Basic metrics
"what were my sales yesterday?"
"how many tickets did we serve last week?"

# Comparisons
"compare this week to last week"
"how did Maray perform vs Bold Street?"

# Trends
"show me revenue trends for the last month"
"what were our busiest hours last week?"

# Breakdowns
"break down sales by location"
"what are our top selling products?"
```

## Development

The CLI is designed for rapid iteration:
- Add new tools to `toolRegistry.ts`
- Extend slot extraction in `slotExtractor.ts`
- Improve planning guidance in `run-request.ts`
- Test with `--debug` to see execution flow

### Script Aliases
- `npm run tenzo` - Original name (kept for compatibility)
- `npm run agent` - Clearer name for the analytics agent
