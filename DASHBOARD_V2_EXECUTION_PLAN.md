# Dashboard V2 Execution Plan

## Overview

This document outlines the step-by-step implementation plan for Dashboard V2, which will transform the current single-page dashboard into a tabbed interface with enhanced functionality for reward meal tracking, direct debit status, and POS data integration.

## Current State Analysis

### Existing Structure

- **Single-page dashboard** with all information displayed in one view
- **Three main sections:**
  - Group Performance (Loan Remaining, Loan Impact, Borrow More cards)
  - Brand Performance (tables showing brand data)
  - Welcome Header and Last Updated pill

### Current Data Sources

- CSV files in `/public/data/` (monthly_impact_stats, overall_impact_stats, loan_remaining_csv, etc.)
- Static data processing via `csvDataService.ts`
- Weekly updates via `calculate-group-impact.js` script

### New Data Approach: Maray Use Case

- **`TxnData_Maray.csv`** (1,286 transactions): Individual transaction line items with customer details, amounts, dates, locations (July-August 2025)
- **`UserStats_Maray.csv`** (798 user records): Customer status classification (new/existing/reactivated), spending patterns, frequency data, historical trends
- **`payments_index-export-EX00046M88AHF3.csv`**: GoCardless direct debit data
- **`Tenzo Ticket ID w_ Closed Time - 1st Jul 2025 to 1st Aug 2025.csv`**: Tenzo POS data

## Phase 1: Tabbed Navigation Foundation ✅ COMPLETED

### UX Decisions ✅

1. **Tab Positioning**: Tabs at the top of the page ✅
2. **Tab Styling**: Re-use existing button styles with new `xl` size (larger than `lg`) ✅
3. **Tab Labels**: "Overview" (main) and "Brand Performance" (secondary) ✅
4. **Tab Icons**: Add icons to tabs (home icon, chart icon) ✅
5. **Content Split**:
   - Overview tab: Group Performance cards (Loan Remaining → Weekly Reward Meal Progress, Loan Impact, Borrow More)
   - Brand Performance tab: Brand Performance tables ✅
6. **Welcome Header**: Stays at the top across all tabs ✅
7. **Last Updated Pill**: Repositioned below WelcomeHeader in header ✅
8. **URL Routing**: Default to Overview tab if no URL param ✅
9. **Mobile**: Responsive tabs with proper touch targets ✅
10. **Sticky Navigation**: Header and tabs stay visible when scrolling ✅
11. **Subtle Animations**: Simple color transitions, no jarring effects ✅

### Implementation Tasks ✅

- [x] Create new `xl` button size in `button.tsx`
- [x] Add tabbed navigation using `@radix-ui/react-tabs`
- [x] Create Overview and Brand Performance tabs
- [x] Move existing Group Performance section to Overview tab
- [x] Move existing Brand Performance section to Brand Performance tab
- [x] Preserve existing functionality during transition
- [x] Add URL routing for tabs
- [x] Implement mobile-responsive tab navigation
- [x] Add tab icons (home, chart)
- [x] Test tab switching and content preservation
- [x] Implement sticky navigation
- [x] Reposition LastUpdatedPill
- [x] Add subtle animations

### Technical Details ✅

- Use existing `buttonVariants` with new `xl` size ✅
- Implement URL-based tab routing with default to Overview ✅
- Preserve all existing component functionality ✅
- Add mobile dropdown menu for tab navigation ✅
- Sticky header with backdrop blur ✅
- Auto-scroll to content when switching tabs ✅

## Phase 2: Enhanced Home Tab (2-3 weeks)

### UX Decisions ✅

1. **Weekly Reward Meal Progress**: Replace Loan Remaining card with table format
   - Header: Summary of total reward meal progress with straight bar chart (not semi-circle)
   - Rows: Weekly spend with GoCardless charge status
   - Layout: Left 2/3 of page
2. **GoCardless Integration**: Direct integration into weekly view with colored badges
3. **Status Mappings** (from DashboardV2_input.md):
   - `submitted`: "Charged, not received by Shuffle"
   - `failed`: "Failed"
   - `paid_out`: "Received by Shuffle"
   - `confirmed`: "Charged, not received by Shuffle"
   - `cancelled`: "Cancelled"
4. **POS Data Integration**: Show total spend for each week alongside Shuffle spend
5. **Empty Weeks**: Show "£0 spend" for weeks with no data
6. **Loan Impact Enhancement**: Combine with "Access further funding" in right 1/3 of page
7. **Waterfall Chart**: Replace existing bar chart to show total benefit calculation
8. **Enhanced Explanations**: Expand tooltips into clear text sections
9. **ROI Display**: Waterfall chart at top, ROI box below, then explanatory text

### Implementation Tasks

- [ ] Create WeeklyRewardMealProgress component (table format)
- [ ] Integrate GoCardless CSV data with status mappings
- [ ] Create status badge component with color coding
- [ ] Implement straight bar chart for overall progress
- [ ] Add POS data integration for weekly spend totals
- [ ] Create waterfall chart component using Recharts
- [ ] Enhance LoanImpactCard with waterfall chart and ROI
- [ ] Implement 2/3 + 1/3 layout for Overview tab
- [ ] Add enhanced explanations and tooltips
- [ ] Test data integration and status display

### Technical Details

- Use Recharts for waterfall chart implementation
- Integrate GoCardless status mappings from DashboardV2_input.md
- Create reusable status badge component
- Implement responsive 2/3 + 1/3 layout

## Phase 3: Enhanced Brand Performance Tab (3-4 weeks)

### UX Decisions ⏳ (To be clarified before implementation)

- **Note**: Phase 3 UX decisions will be addressed before starting this phase
- **Data Integration**: Tenzo POS data integration
- **Transaction Views**: Detailed transaction line information
- **User Classification**: New/existing/reactivated user tracking
- **Monthly Aggregation**: Transaction data aggregation to monthly numbers

### Implementation Tasks

- [ ] **UX Clarification Step**: Review and finalize UX decisions for Phase 3
- [ ] Integrate Tenzo CSV data
- [ ] Create detailed transaction views
- [ ] Implement user classification display
- [ ] Add monthly aggregation functionality
- [ ] Create enhanced brand performance tables
- [ ] Test data integration and display

### Technical Details

- Tenzo API integration (credentials already in .env)
- Transaction data processing and aggregation
- User classification system
- Enhanced table components

## Phase 4: API Integration (2-3 weeks)

### Implementation Tasks

- [ ] Implement GoCardless API integration
- [ ] Implement Tenzo API integration
  - [ ] Backend OAuth 2.0 Authorization Code flow (no secrets in browser)
  - [ ] Backend proxy endpoints for Tenzo data
  - [ ] Token storage and automatic refresh
  - [ ] Frontend switched to call backend proxy
- [ ] Replace static CSV data with live API data
- [ ] Add error handling and fallback to CSV data
- [ ] Test API integration and data accuracy
- [ ] Implement data caching and performance optimization

### Technical Details

- GoCardless API: Payment endpoints for direct debit status
- Tenzo API: POS data integration
  - Auth: OAuth 2.0 Authorization Code flow per Tenzo docs (server-side)  
    Reference: Tenzo Partner Docs (Auth Flow) [link](https://developers.gotenzo.com/#section/Introduction/Setup)
  - Do not call Tenzo from the browser; use a backend proxy to attach the bearer token
  - Token lifecycle: persist access + refresh tokens; auto-refresh before expiry
- Error handling and fallback mechanisms
- Data caching and performance optimization

### Tenzo OAuth + Backend Proxy (New)

Goals

- Keep Tenzo credentials out of the client; avoid CORS problems
- Provide stable backend routes the UI can use without knowledge of Tenzo auth

Environment Variables

- `TENZO_CLIENT_ID`
- `TENZO_CLIENT_SECRET`
- `TENZO_REDIRECT_URI` (e.g., http://localhost:5173/auth/tenzo/callback or a backend callback URL)
- `TENZO_SCOPES` (as required by Tenzo; comma/space separated)

Backend Endpoints

- `GET /auth/tenzo/start` → Redirect to Tenzo authorize URL
- `GET /auth/tenzo/callback` → Exchange code for tokens; persist tokens; redirect to app
- `GET /api/tenzo/locations` → Proxy to Tenzo `/v1/locations`
- `GET /api/tenzo/tickets` → Proxy to Tenzo `/v1/tickets` with query: `start_date`, `end_date`, `location`, pagination

Implementation Notes

- Authorization endpoint: Tenzo authorize URL (per docs)  
  Token endpoint: `https://api.gotenzo.com/oauth/token` (not versioned)  
  Resource base: `https://api.gotenzo.com/v1`
- Store tokens in secure server-side storage (initially in-memory; later Supabase/DB)
- Add auto-refresh middleware to ensure valid access tokens before proxying
- Validate and sanitize query params in proxy routes
- Frontend switches `tenzoApiService` to use `/api/tenzo/*` endpoints

Acceptance Criteria

- Able to complete Tenzo OAuth via `/auth/tenzo/start` → `/auth/tenzo/callback`
- Calling `/api/tenzo/locations` returns real locations list when authorized
- Calling `/api/tenzo/tickets?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` returns tickets
- No Tenzo secrets or direct Tenzo calls in the browser
- Clear error messages and retry guidance in UI (connection test + data table)

## Deployment & Security for Tenzo Integration

### How this works in production

1. The frontend (Vite-built static files) is deployed to a static host (e.g., Vercel/Netlify/S3+CloudFront).
2. The backend (Node/Express in `server/index.ts`) is deployed as a long-running service (e.g., Render/Fly.io/Heroku/AWS). It exposes:
   - `GET /auth/tenzo/start` and `GET /auth/tenzo/callback` for OAuth
   - `GET /api/tenzo/*` proxy endpoints that add the Tenzo bearer token
3. The browser only talks to our backend. Our backend talks to Tenzo. No Tenzo secrets are ever shipped to the client.
4. On first connection, a user/admin completes the OAuth flow via `/auth/tenzo/start`. The backend stores access and refresh tokens. Subsequent data fetches use auto-refresh.

### Environment variables (server-only)

- `TENZO_CLIENT_ID`
- `TENZO_CLIENT_SECRET`
- `TENZO_REDIRECT_URI` (must match Tenzo app settings)
- `TENZO_SCOPES` (as required by Tenzo)
- `PORT` (optional, defaults to 4000)

Store these in your hosting provider’s secrets manager (Render/Fly/Heroku config vars, AWS SSM/Secrets Manager, Vercel/Netlify env for server deploys). Never commit secrets to git.

### Redirect URI considerations

- Dev: `http://localhost:4000/auth/tenzo/callback` (or wherever the backend runs)
- Prod: `https://<backend-domain>/auth/tenzo/callback`
- Register both dev and prod callback URLs in Tenzo’s app config.

### Token storage and lifecycle

- Dev: File-based storage (e.g., `.tenzo-tokens.json`) is acceptable for local testing, git-ignored.
- Prod: Use a secure store (e.g., Postgres/Supabase/Redis). Encrypt at rest.
- Rotate and refresh: Implement auto-refresh via `refresh_token` before expiry. Log refresh failures with redacted details; retry with backoff.

### CORS and network security

- Allow CORS only from known frontend origins (dev and prod) to the backend.
- All backend-to-Tenzo calls use HTTPS. Do not expose Tenzo endpoints directly to the client.

### Secrets handling and logging

- Never log client secret, access tokens, or refresh tokens. Redact tokens in error logs.
- Restrict logs to status codes and high-level errors.

### CI/CD checks

- Add checks for: `npm run build`, `npm run lint`, minimal backend start test.
- Optionally run a smoke test curl against `/health` post-deploy.

### Acceptance criteria (deployment)

- Frontend loads without any Tenzo secrets present in built assets.
- Backend `GET /health` returns 200 in dev and prod.
- OAuth can be completed in prod; tokens are stored server-side and refreshed automatically.
- `GET /api/tenzo/locations` and `GET /api/tenzo/tickets` return data in prod.

Reference: Tenzo Partner Docs – Auth Flow [link](https://developers.gotenzo.com/#section/Introduction/Setup)

## Phase 5: Testing and Refinement (1-2 weeks)

### Implementation Tasks

- [ ] Comprehensive testing of all features
- [ ] Performance optimization
- [ ] Mobile responsiveness testing
- [ ] Data accuracy validation
- [ ] User acceptance testing
- [ ] Documentation updates

## Technical Stack

### Current Stack

- React 18 with TypeScript
- Vite for build tooling
- Tailwind CSS for styling
- shadcn/ui for UI components
- Recharts for data visualization
- CSV data processing

### New Additions

- Tabbed navigation (Radix UI) ✅
- Waterfall charts (Recharts)
- API integration (GoCardless, Tenzo)
- Enhanced data processing

## Data Structure Changes

### New Data Files

- `TxnData_Maray.csv`: Transaction line items
- `UserStats_Maray.csv`: User classification and stats
- `payments_index-export-EX00046M88AHF3.csv`: GoCardless direct debit data
- `Tenzo Ticket ID w_ Closed Time - 1st Jul 2025 to 1st Aug 2025.csv`: Tenzo POS data

### Data Processing

- Enhanced CSV processing for new data formats
- API data integration
- Real-time data updates
- Data aggregation and calculation

## Success Criteria

### Phase 1 ✅ COMPLETED

- [x] Tabbed navigation works seamlessly
- [x] All existing functionality preserved
- [x] Mobile-responsive design
- [x] URL routing functional
- [x] Sticky navigation implemented
- [x] Subtle animations working
- [x] LastUpdatedPill repositioned

### Phase 2

- [ ] Weekly reward meal progress table functional
- [ ] GoCardless status integration working
- [ ] Waterfall chart displaying correctly
- [ ] Enhanced explanations clear and helpful

### Phase 3

- [ ] Enhanced brand performance views
- [ ] Transaction data integration
- [ ] User classification working
- [ ] Monthly aggregation accurate

### Phase 4

- [ ] API integration functional
- [ ] Real-time data updates working
- [ ] Error handling robust
- [ ] Performance optimized

### Phase 5

- [ ] All features tested and working
- [ ] Performance meets requirements
- [ ] Mobile experience optimized
- [ ] Documentation complete

## Risk Mitigation

### Technical Risks

- **API Integration Complexity**: Start with static CSV data, implement APIs incrementally
- **Data Processing Performance**: Implement caching and optimization strategies
- **Mobile Responsiveness**: Test early and often on mobile devices

### UX Risks

- **User Confusion**: Preserve existing functionality during transition
- **Information Overload**: Implement progressive disclosure and clear navigation
- **Performance Issues**: Optimize data loading and rendering

## Next Steps

1. **✅ Phase 1 Complete**: Tabbed navigation foundation implemented
2. **🔄 Phase 2 Prep**: Review data structures and component requirements
3. **UX Review**: Conduct UX review before starting Phase 3
4. **Data Validation**: Validate new data formats and processing
5. **API Testing**: Test API integrations with mock data first
6. **User Testing**: Conduct user testing at each phase completion
