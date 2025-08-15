# Merchant Link Dashboard

A React-based dashboard for viewing merchant performance data from CSV files.

## Project info

**URL**: https://lovable.dev/projects/96ddef8d-9848-4363-8cbf-e32c364c51cb

## Dashboard V2 Development

**Current Status**: Planning Phase

We are currently developing Dashboard V2, which will transform the current single-page dashboard into a tabbed interface with enhanced functionality. See the [Dashboard V2 Execution Plan](DASHBOARD_V2_EXECUTION_PLAN.md) for detailed implementation steps.

### Key V2 Features
- **Tabbed Navigation**: Home and Brand Performance tabs
- **Weekly Reward Meal Progress**: Enhanced tracking with direct debit status
- **Enhanced Brand Performance**: Detailed transaction views and Tenzo POS integration
- **API Integration**: GoCardless and Tenzo API support

## Tenzo POS Integration (V2)

Backend API lives in `api-app/` and is deployed as a separate Vercel project. It proxies Tenzo and computes overview metrics.

- Auth: Tenzo OAuth2 Client Credentials (server-side only)
- Endpoints (examples):
  - `GET /api/tenzo/locations` – locations proxy
  - `GET /api/tenzo/areas` – areas proxy
  - `GET /api/overview/metrics` – returns Yesterday + Week-to-date metrics and breakdowns

### Metrics definitions
- Sales = paid_sales_with_tax + included_service_charge_with_tax + promos_with_tax + comps_with_tax
- ATV = Sales / number_transactions
- Yesterday comparisons: vs same weekday last week, and 8-week same-weekday average
- Week-to-date comparisons: Like-for-like using closed days only (Mon..yesterday) vs same window last week; 8-week WTD average across prior 8 weeks
- Hourly breakdown (Yesterday): 09–12, 12–16, 16–18, 18–24 vs same weekday last week
- Weekly breakdown (This Week): full last week (Mon..Sun) vs this week’s closed days, padded with zeros

### Caching & performance
- Tenzo calls batched and fully paginated
- Edge cache headers on responses (s-maxage + stale-while-revalidate)
- Client-side debounce (150ms), request abort, and in-memory cache

### Security hardening
- CORS allowlist via `ALLOWED_ORIGINS` (comma-separated origins). The API only sets `Access-Control-Allow-Origin` for allowed origins and echoes `Vary: Origin`.
- Basic rate limit per-IP (default 120 req/5 min) to absorb rapid toggling
- Optional debug output (`?debug=1`) governed by env `DEBUG_API` (set to false in production)

#### Configure ALLOWED_ORIGINS (Vercel → API project)
Recommended values:
- Production: `https://merchant-link-dashboard-view-09e7edbb.vercel.app` (and any custom domain)
- Preview/dev: add `http://localhost:5173` and `http://localhost:3000`

### Frontend wiring
- Overview tab fetches from the API (base `VITE_API_BASE`), renders side-by-side Metrics and Breakdown
- Metrics present Actual, Last Week value (with % delta), and 8-week average (with % delta)
- Breakdown uses a dual-series bar chart with clear series labels

### Development Phases
1. **Phase 1**: Tabbed Navigation Foundation (1-2 weeks)
2. **Phase 2**: Enhanced Home Tab (2-3 weeks)
3. **Phase 3**: Enhanced Brand Performance Tab (3-4 weeks)
4. **Phase 4**: API Integration (2-3 weeks)

### New Data Approach: Maray Use Case
We're using **Maray** (corresponding to merchant "Falafale") as a use case for enhanced transaction data:

- **`TxnData_Maray.csv`**: Individual transaction line items (1,286 transactions)
- **`UserStats_Maray.csv`**: Customer status classification (new/existing/reactivated) with spending patterns
- **Real-world Testing**: Actual merchant data for development and validation

This approach provides granular transaction data, customer insights, and real-world testing capabilities.

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/96ddef8d-9848-4363-8cbf-e32c364c51cb) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## Project Structure

```
src/
├── components/
│   ├── dashboard/          # Dashboard-specific components
│   │   ├── LastUpdatedPill.tsx  # Last updated pillbox component
│   │   └── ...            # Other dashboard components
│   ├── charts/            # Chart components
│   └── ui/                # Reusable UI components
├── hooks/                 # Custom React hooks
├── pages/                 # Page components
├── services/              # External service integrations
├── types/                 # TypeScript type definitions
├── utils/                 # Utility functions
│   ├── csvDataService.ts  # CSV data service (primary data source)
│   ├── newMerchantDataProcessor.ts # Merchant data processing
│   └── ...                # Other utilities
└── integrations/          # Third-party integrations
public/
├── data/
│   ├── monthly_impact_stats/     # Time series data per brand
│   ├── overall_impact_stats/     # Overall impact data per brand
│   ├── loan_remaining_csv/       # Loan and credit data
│   ├── group_data.csv           # Calculated group impact data
│   ├── merchant_links.csv       # Merchant link mappings
│   ├── payments_index-export-EX00046M88AHF3.csv  # GoCardless payment data
│   ├── Tenzo Ticket ID w_ Closed Time - 1st Jul 2025 to 1st Aug 2025.csv  # Tenzo POS data
│   ├── TxnData_Maray.csv        # Maray transaction line items (use case)
│   ├── UserStats_Maray.csv      # Maray user statistics (use case)
│   └── last-updated.json        # Last update timestamp
└── ...
scripts/
├── calculate-group-impact.js    # Weekly data processing script
├── validate-csv.js             # CSV validation script
├── tenzo.ts                    # Interactive CLI wrapper (npm run tenzo)
├── run-request.ts              # CLI executor (planning, execution, clarification)
├── toolRegistry.ts             # Safe tools for fetching/aggregation/presentation
├── planValidator.ts            # Plan validation and normalization
├── slotExtractor.ts            # Prompt parsing (metric/date/group/locations)
└── tenzo-scope-check.ts        # Tenzo OAuth scope diagnostics
```

## Major Functionality

- **Merchant Dashboard**: Displays performance metrics for individual merchants
- **Last Updated Pillbox**: Shows when data was last updated from CSV files
- **Fast Data Loading**: Fetches data from local CSV files (~22ms vs 15+ seconds)
- **Responsive Design**: Works on desktop and mobile devices
- **Loading States**: Smooth loading experience with progress indicators
- **Weekly Data Updates**: Automated processing script for fresh data

## Weekly Data Update Process

The dashboard data is updated weekly using the `calculate-group-impact.js` script:

```sh
# Run the weekly data update script
node scripts/calculate-group-impact.js
```

This script:
1. **Calculates group impact** using formulas for cost of goods, missed revenue, net cost, and ROI
2. **Generates merchant links** for any missing merchants
3. **Updates group_data.csv** with calculated metrics
4. **Updates last-updated.json** with the current date
5. **Validates calculations** with test cases

The "Last Updated" pill on the dashboard automatically reflects the date from `last-updated.json`.

## Tenzo Analytics CLI (Agent)

Quickly ask natural-language questions about a merchant's Tenzo data.

Environment variables (set in `.env.local`):

```bash
OPENAI_API_KEY=sk-...
SUPABASE_URL=https://...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
TENZO_CLIENT_ID=...
TENZO_CLIENT_SECRET=...
```

Usage:

```bash
# Interactive mode
npm run tenzo

# Ask a question
npm run tenzo -- ask "what were my sales yesterday?" --merchant <LINK_ID>

# Answer a clarification
npm run tenzo -- answer <REQUEST_ID> --answer "2"

# Check OAuth scopes
npm run tenzo -- scope

# Verbose execution
npm run tenzo -- ask "..." --merchant <LINK_ID> --debug
```

What it shows you:
- Parsed interpretation (metric, dates, locations, grouping, revenue options)
- Confidence per element and overall
- Live phases (Planning, Fetching, Analyzing, Composing)
- Clear clarification prompts when needed

For a deeper guide, examples, and troubleshooting, see `docs/Analytics-Agent-CLI.md`.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/96ddef8d-9848-4363-8cbf-e32c364c51cb) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/tips-tricks/custom-domain#step-by-step-guide)
