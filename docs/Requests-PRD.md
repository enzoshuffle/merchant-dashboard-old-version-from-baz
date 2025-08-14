## Requests Feature – PRD (MVP)

### Summary
Enable dashboard users to submit natural-language analytics requests. An LLM (Anthropic/Claude) produces a structured execution plan, safely calls a curated set of Tenzo API wrappers, and returns a concise answer. The full trace (plan, tool calls, parameters, and summarized outputs) is stored in Supabase and viewable behind a details toggle. MVP uses simple polling, a single active request per merchant, and text-only answers.

### Goals
- **Natural-language analytics**: Users enter a free-text request; the system returns a usable, correct textual answer.
- **Traceability**: Persist a structured plan and step-by-step tool calls. Users can view the trace on demand.
- **Safety**: Restrict the LLM to safe, single-purpose tools (no raw HTTP). Validate parameters and cap ranges.
- **Simplicity**: MVP relies on polling and a single in-flight request per merchant.
- **Merchant-scoped history**: Requests and traces are stored per merchant and listed most-recent-first.

### Non-Goals (MVP)
- Charts or visualizations. (Text answers only.)
- Complex auth and multi-tenant isolation. (Requester is generic; merchant scoping only.)
- Streaming reasoning (SSE). (Use polling for MVP.)
- Arbitrary Tenzo endpoint access. (Curated subset only.)

## Users and Scope
- **User**: Any dashboard user (no per-user auth required in MVP).
- **Merchant scope**: Each request is associated with a `merchant_id`. History is per merchant.
- **Future**: Per-merchant auth and Tenzo instance isolation; SSO for Claude if/when needed.

### Merchant ID definition
- Use the existing dashboard entity slug as `merchant_id` (the slug used in dashboard links).
- Source of truth: current entity mapping (`public/data/merchant_links.csv`)
- Requirements: unique, lowercase, URL-safe slug. Backend loads Tenzo credentials and context by this `merchant_id`.
- UI/CLI/API must pass this slug as `merchant_id`.

## Experience
### CLI-first MVP (backend validation)
- Run a CLI command providing `merchant_id` and a natural-language prompt.
- CLI prints the “active request” status transitions and final answer.
- Stores the request, plan, tool steps, and final answer into Supabase.
- Enqueue and poll: CLI creates the request (status `queued`) and polls until `done`/`failed`.

### UI MVP (Requests tab)
- New `Requests` tab:
  - Text input and “Ask” button.
  - One “active request” card shown at top while running: shows request text and status (`queued` → `running` → `done`/`failed`). A “View details” toggle reveals the plan and step trace.
  - Below, a list of past requests for the merchant, newest first. Cards show final status and timestamp; “View details” expands plan + trace (truncated payloads).
- Input is disabled while a request is active for that merchant.

## System Overview
### Flow
1. User submits prompt (+ merchant_id).
2. Server asks LLM to produce a strict JSON “execution plan” (no chain-of-thought, plan only).
3. Server validates plan against schemas and guardrails.
4. Server executes approved tools (curated Tenzo wrappers; small aggregation helpers).
5. Server composes a concise text answer; stores final answer and full trace in Supabase.
6. Client polls for request state until `done` or `failed` and displays result.

### Update (2025-08-14)
- Implemented: Tool Registry + presenters, currency context, richer trend output; SlotExtractor (metric/grouping/VAT); PlanValidator (fills `period`, `groupKeys`, `revenueOptions`); CLI `--verbose` flow.
- Next: move from implicit array auto-wiring to explicit data flow, add pre-fetch filters (location/area/order-type/category), add ResolveContext, breakdownBy, CLI `--debug`/`--dry-run`, caching, and simple queueing.

### LLM and Tooling
- **LLM**: OpenAI (preferred) and Anthropic supported via env toggles.
- **Plan-first**: LLM must first emit a plan JSON (see schema below). Raw chain-of-thought is neither requested nor stored.
- **Tools**: Expose safe functions like `tenzo.fetchTickets`, `tenzo.fetchLocations`, `tenzo.fetchAreas`, `tenzo.fetchOverviewMetrics`, and simple aggregations like `aggregate.comparePeriods`.
- **Context resolution**: Plans should reference canonical IDs. Use `tenzo.fetchLocations` (or a dedicated `tenzo.resolveContext`) to resolve names to IDs before downstream calls.
- **Guardrails**: Parameter validation (date caps, whitelisted metric/granularity), timeouts, and result truncation in traces. Normalize relative-date plans to end at today (UTC) unless explicit dates given.

#### Explicit data-flow model (planned)
- Prefer plans that reference prior steps explicitly instead of empty-array auto-wiring. Example:
```json
{ "tool": "aggregate.detectTrends", "params": { "inputFrom": "step-2", "metric": "revenue", "period": "daily" } }
```
- Validator will inject/normalize `inputFrom` where unambiguous and deprecate empty-array conventions.

#### Context bundle provided to the LLM
- Merchant metadata: `merchant_id` (entity slug), default timezone, default currency.
- Known locations and canonical IDs (from `tenzo.fetchLocations`).
- Allowed tools and parameter schemas.
- Metric definitions and synonyms (e.g., tickets = orders/transactions).
- Date rules (UTC, max 31 days for relative windows, no future dates).

### Curated Tenzo Endpoints (MVP)
- `tickets` (e.g., daily totals by location)
- `locations` (merchant locations)
- `areas` (if needed for location grouping)
- `overview/metrics` (high-level summaries)

Planned expansions (post-MVP):
- Pagination helpers for `sales/day` and `sales/time_of_day` to support comparisons and breakdowns
- Revenue and ATV aggregations; item/category breakdowns if available
- Location filtering support and merchant context mapping

### Immediate Hardening Items
- Filters before fetch: add optional `locationIds[]`, `areaIds[]`, `orderTypes[]`, `show_visible_only` to existing fetch tools and pass-through.
- ResolveContext tool: map natural names (location/area) to IDs using merchant data; Validator inserts this when needed.
- Generic breakdowns: `aggregate.breakdownBy({ by: string[], metric })` with presenter for top groups + % of total.
- SlotExtractor/Validator: detect location/category/order-type hints; inject filters; default `detectTrends.period='daily'` after daily aggregation.
- CLI modes: `--debug` (print hints/plan/steps) and `--dry-run` (no execution, print validated plan).

### Scale-Out Plan
- Explicit data flow & DAG with `inputFrom`; allow branching and conditional steps.
- Result references: store aggregates and `resultRef` in DB; pass references, not full arrays, between steps.
- Adaptive planning loop: allow mini-iterations (fetch → inspect → conditional fetch → compose).
- Caching & dedup: TTL cache for Tenzo responses keyed by merchant+endpoint+params.
- Queueing: replace single-active with per-merchant queue and small concurrency.
- Large results: stream/chunk processing; store aggregates + samples only.
- Weekly resampling & partial-day: support weekly bucketing; exclude partial “today” by default.

Additional safe tools to add (post-MVP):
- `tenzo.fetchSalesDay({ merchantId, date_from, date_to, locationIds[] })`
- `tenzo.fetchTimeOfDay({ merchantId, date, locationIds[] })`
- `aggregate.topN({ metric, dimension, limit })`

### Safe tool catalog (curated)
Implemented now:
- **tenzo.fetchTickets**: wrapper over `sales/day` returning `{ rows: [{ date, tickets }] }` for a date range. Handles pagination, 31‑day cap, and normalization.
- **aggregate.comparePeriods**: sums two periods for a metric and computes diff/percentage.

Proposed additions:
- **tenzo.fetchSalesDay**: returns raw `sales/day` rows with all sales fields; supports `locationIds`; paginates.
- **tenzo.fetchTimeOfDay**: returns time-of-day rows for a specific date; paginates; helper to bucket to 09-12, 12-16, 16-18, 18-24.
- **tenzo.fetchLocations**: returns canonical location list for the merchant to aid ID resolution.
- **tenzo.fetchAreas**: returns area list for grouping if needed.
- **aggregate.sumRevenue**: sum of paid + included service charge + promos + comps.
- **aggregate.computeATV**: average transaction value from revenue and ticket count.
- **aggregate.topN** (later): pick top N entities by a metric.

Notes:
- All tools validate parameters (ISO dates, range caps) and redact/truncate step outputs.
- Tools return normalized outputs to keep the planner simple and the trace readable.

## Data Model (Supabase)
### Tables
```sql
-- merchants (optional for MVP if ids are provided elsewhere)
create table if not exists merchants (
  id text primary key,
  name text
);

create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  merchant_id text not null,
  prompt text not null,
  status text not null check (status in ('queued','running','done','failed','cancelled')),
  final_answer text,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists requests_merchant_created_at_idx
  on requests (merchant_id, created_at desc);

-- Enforce a single active request per merchant using a partial unique index
create unique index if not exists one_active_request_per_merchant
  on requests (merchant_id)
  where status in ('queued','running');

create table if not exists request_steps (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests(id) on delete cascade,
  step_index int not null,
  type text not null check (type in ('plan','tool_call','result','error')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create unique index if not exists request_steps_unique
  on request_steps (request_id, step_index);
```

### Stored Trace
- `requests.final_answer`: concise text for the UI.
- `request_steps.payload`: stores plan JSON, tool call params, summarized/truncated tool outputs, and errors.

## API (MVP)
Under `api-app`:
- `POST /api/requests` → enqueue a request and return `{ id, status: 'queued' }`. Processing occurs asynchronously (background worker or in-process queue not bound to the HTTP response).
- `GET /api/requests?merchant_id=...&limit=...` → list past requests for merchant, newest first.
- `GET /api/requests/:id` → fetch single request with steps.

Clarifications (optional, single-round for MVP):
- If the LLM cannot confidently plan, it returns a plan with `clarifications: [ { question: string, key: string } ]` and no steps.
- Server stores a `request_steps` row with `type='plan'` and another with `type='clarification'`, and sets status `pending_input`.
- UI shows the question(s) and disables new requests.
- `POST /api/requests/:id/answers` → client submits `{ answers: { [key]: value } }`; server resumes planning/execution and updates status.

Notes:
- Prefer asynchronous processing to avoid serverless timeouts. For local/dev or CLI, you may run an in-process worker.
- Polling cadence: 1–2s initially; back off to 3–5s after 30s of `running` without new steps.
- All endpoints expect `merchant_id` to be the dashboard entity slug.

## CLI MVP
- Command: `node scripts/run-request.mjs --merchant <entity-slug> --prompt "..."` (or `pnpm tsx` with TS).
- Behavior:
  - Creates a request row (`queued` → `running`).
  - Calls LLM for plan → validates → executes tools → writes steps + final answer.
  - Prints the final answer and a summary of steps.
- Env: `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `TENZO_API_KEY` (+ any per-merchant tokens if needed).

## Plan JSON (Schema and Example)
### Schema (conceptual)
```json
{
  "version": "1.0",
  "intent": "string",
  "steps": [
    { "tool": "string", "params": { "...": "..." } }
  ],
  "explanation": "string",
  "assumptions": ["string"],
  "data_scope": { "dates": { "start": "YYYY-MM-DD", "end": "YYYY-MM-DD" }, "entities": ["locationId:..." ] },
  "metrics": ["tickets"],
  "post_processing": "string",
  "date_mode": "relative" | "explicit",
  "clarifications": [ { "question": "string", "key": "string" } ]
}
```

### Example
```json
{
  "version": "1.0",
  "intent": "Compare last 7d vs previous 7d tickets for Maray",
  "steps": [
    {
      "tool": "tenzo.fetchTickets",
      "params": { "locationId": "maray", "startDate": "2025-07-25", "endDate": "2025-08-01", "granularity": "day" }
    },
    {
      "tool": "tenzo.fetchTickets",
      "params": { "locationId": "maray", "startDate": "2025-07-18", "endDate": "2025-07-25", "granularity": "day" }
    },
    {
      "tool": "aggregate.comparePeriods",
      "params": { "metric": "tickets", "method": "sum" }
    }
  ],
  "explanation": "Compare total tickets in the most recent 7-day window vs the prior 7-day window."
}
```

## Guardrails and Limits
- **Allowlist tools**: `tenzo.fetchTickets`, `tenzo.fetchLocations`, `tenzo.fetchAreas`, `tenzo.fetchOverviewMetrics`, `aggregate.*`.
- **Validation**: ISO dates, max range (e.g., 31 days in MVP), required params per tool, known metrics only.
- **Timeouts and retries**: 10–15s per tool call with 1–2 retries and jitter; overall 60s per request budget.
- **Execution caps**: Max 4 steps per plan in MVP; fail fast on unknown tools/params.
- **Cost control**: Token/cost budgets per request and per merchant/day; abort if exceeded.
- **Result truncation**: Step payloads store summaries + first N rows (e.g., 100) and numeric aggregates; redact PII.
- **Error surfacing**: Friendly error in final card; store the error step and message with category (auth/rate-limit/timeout).
- **Rate limiting**: Soft cap per merchant (e.g., 50 requests/day) configurable.
 - **Date normalization**: Normalize relative prompts to valid UTC windows (e.g., last 7d ending today), cap to 31 days; reject future/very stale dates unless explicitly requested.

Clarifications:
- Only one clarification round in MVP; unanswered after N minutes → mark failed with message.
- Store questions and submitted answers in `request_steps`.

## Implementation Notes
### Backend
- Reuse existing Tenzo integrations: `api-app/server-lib/tenzoApi.ts` and available API routes; add thin wrappers if needed.
- Central “planner-executor” service module to run: prompt → plan → validate → execute → compose answer.
- Keep Anthropic key server-side. SSO to Claude is not required in MVP.

### Frontend
- `Requests` page with:
  - Input + submit button.
  - Active request card (status, request text, details toggle for plan/steps).
  - Past requests list (merchant-scoped).
- Poll `/api/requests/:id` every 1–2s while active.

### Observability
- Log request lifecycle and per-tool timings.
- Store per-step timings and retry counts in `request_steps.payload.meta` when available.
- Track approximate LLM token usage and tool call counts for cost monitoring.

## Testing and Acceptance Criteria
### Test Scenarios
- Create a request: “Compare last 7 days vs previous 7 days tickets for Maray.”
- Validate that: plan is produced and stored; tool calls run; final answer is text; trace is viewable; status transitions are correct; active-request limit enforced; polling backoff occurs.
- Mock mode: Run with a fake LLM that returns a deterministic plan and a mock Tenzo layer backed by fixtures from `public/data/...`; golden test the final answer and trace payloads.
- Real mode: Run against real Anthropic and Tenzo with a limited prompt set; verify guardrails and truncation.
- Old dates: Prompt with explicit old dates (e.g., “Oct 2023”) and verify we do not normalize and the plan executes.
- Clarification: Use an ambiguous prompt and verify `pending_input` status, question displays, and resumption after answering.

### Acceptance Criteria
- **Submission**: A prompt with `merchant_id` creates a request in `queued`/`running` states.
- **Planning**: A valid plan JSON is stored as the first step.
- **Execution**: Only allowlisted tools are called with validated params; failures surface as `failed` with error step.
- **Answer**: A concise text answer is stored in `final_answer` and shown in UI/CLI.
- **Traceability**: Users can expand a details panel to see plan and step summaries.
- **Single active request**: UI disabled during active request; API prevents new active requests for same merchant until completion.
- **Polling**: Client fetches updated status until terminal state.

## Milestones
- **M0 – CLI MVP**: Planner + executor + Supabase persistence; runs end-to-end via CLI.
- **M1 – API endpoints**: `POST /api/requests` (enqueue + return id), `GET /api/requests`, `GET /api/requests/:id` with async processing and polling.
- **M2 – UI Requests tab**: Input, active card with polling, history list with details toggle.
- **M3 – Hardening**: More validators, better error messages, rate limits.
- **Later**: SSE streaming; charts; per-merchant auth and isolated Tenzo credentials; tool discovery via OpenAPI.

### Current progress (running)
- CLI with OpenAI planner and date normalization.
- Safe wrapper for `sales/day` (tickets) with pagination and normalized output.
- Real Tenzo end-to-end run validated (plan → steps → answer). Verbose mode prints plan and step outputs.

## Mock Mode
- Toggleable “mock” executor that:
  - Uses a fake LLM returning a known plan for known prompts.
  - Uses a mock Tenzo provider reading fixtures from `public/data/...`.
  - Enables deterministic golden tests for plan/steps/answer without external APIs.

## Open Questions
- Should we enforce a strict merchant → allowed locations mapping in MVP?
- Do we need lightweight synonyms/intent normalization (e.g., “tickets” vs “orders”) in prompts now or later?
- Preferred max retention for raw traces (e.g., 90 days)?


