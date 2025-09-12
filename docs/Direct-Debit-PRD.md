## Direct Debit (GoCardless) – Mini PRD

### 1) Objective
Provide a unified, merchant-agnostic Direct Debit experience inside the iframe dashboard:
- Dashboard card shows the latest 3 statements (including the open/current one).
- Statements list view for more history.
- Statement detail view with per-transaction lines, download, and “Report issue”.
- Minimal change: reuse current WeeklyPaymentData shape and GoCardless utilities, swap reward-meals aggregation to all_transactions.csv, and add thin view-model helpers for UI-only fields.

### 2) Data Sources
- **GoCardless CSV**: `public/data/payments_index-export-EX00046M88AHF3.csv`
  - Already parsed by `gocardlessDataService.ts` → weekly GC totals, status, charge date.
- **Direct Debit Transaction CSVs**: `public/data/direct-debit-csvs/` (✅ **NEW - Google Drive Integration**)
  - **Source**: Google Drive weekly folders processed by Google Apps Script
  - **Format**: Individual CSV files per merchant per week
  - **Content**: Account ID, Amount, Transaction information, Date, Total
  - **Automation**: Daily sync at 6 AM UTC via Google Apps Script
  - **Files**: 100 CSV files across 5 weeks (WK01, WK02, WK31, WK33, WK34)
- **Legacy Transactions CSV**: `public/data/transactions/all_transactions.csv` (fallback)
  - Columns: includes `merchant_name`, `booking_date`, `amount` (eligible reward meal value).
  - We will aggregate by merchant and week (week starts Monday) to compute weekly reward-meal totals and counts.
- **Mapping**: `public/data/entity_mappings.json` (GoCardless company → dashboard merchant) + existing group/brand mapping where needed.

### 3) Minimal-Change Data Contract
- Keep using `WeeklyPaymentData` as-is:
  - `weekStart: string` (YYYY-MM-DD, Monday)
  - `weekNumber: number`
  - `totalAmount: number` (GoCardless charged amount; 0 for future/projected weeks)
  - `status: string` (paid_out, submitted, confirmed, failed, cancelled, pending)
  - `chargeDate?: string` (YYYY-MM-DD)
  - `rewardMeals: number` (sum of eligible `amount` from all_transactions.csv)
- Any extra display info (e.g., “closes in N days”, weekEnd) computed in view-model helpers; no type changes required.

### 4) Core Logic
- Week bucketing: Monday–Sunday (matches current GC service). 
- Offset alignment: a GC charge is linked to reward-meals from 2 weeks earlier.
  - We already compute `adjustedWeekStart = chargeWeekStart - 2 weeks` in `groupPaymentsByWeek()`.
  - For weeks returned solely from all_transactions (no GC yet), mark `status = 'pending'`/“Collecting” in UI; `totalAmount = 0`.
- Merge pipeline per merchant:
  1. Parse GC → `WeeklyPaymentData[]` (existing).
  2. Aggregate all_transactions.csv by merchant + weekStart (eligible reward `amount` sums + transaction counts).
  3. Merge by `weekStart` (most recent first). Fill `rewardMeals`; keep GC fields when present; keep projected weeks from transactions if GC missing.

### 5) UI/UX Requirements
- Dashboard Card (Top 3)
  - Show latest 3 merged weeks:
    - Row 1: current/open statement → state chip "Active/Collecting", subcopy "closes <date> (N days)", amount = projected from reward meals (or GC if present).
    - Rows 2–3: past statements with status: "Paid" (Collected <date>), "Pending", or "Failed/Cancelled".
  - CTA: "View all (N) payments" → **Modal overlay** with Statements list.
- **Statements List Modal**
  - **Modal overlay** (dismissible by clicking outside or close button)
  - **Full-width layout** (no sidebar for iframe context)
  - **All available statements** (with lazy loading/pagination for large datasets)
  - Chronological rows with: total (GC if present else projected), X,XXX transactions, status chip on right, date hints ("Collected <date>", "Collecting <date>").
  - **Row click → Statement Detail** (navigation within modal)
- **Statement Detail View**
  - **Back button** and **breadcrumb navigation**
  - Header: statement total, X,XXX transactions, status, download action.
  - **Lines: transactions from `direct-debit-csvs/`** filtered by merchant + week (with 2-week offset validation)
  - **Integration test**: Compare totals between direct debits and CSVs, print discrepancies
  - Actions:
    - Download: CSV of the displayed lines.
    - Report Issue: `mailto:sam@shuffle.finance?subject=Issue%20with%20statement%20<weekStart>`.

### 6) Formatting/Copy
- Status mapping (reuse existing):
  - paid_out → “Paid”
  - submitted/confirmed → “Charged, not received by Shuffle”
  - pending (future/projected) → “Collecting”
  - failed/cancelled → as-is
- Amount formatting: GBP, `£XX,XXX.XX`.
- Y-axis/number style: match Figma (“£XXK”) where charted.
- Conditional copy under chart already updated for net impact; keep similar tone for DD screens.

### 7) Performance & Pagination
- Start simple: compute weekly aggregates in-memory from `all_transactions.csv` for the selected merchant only; list/detail will be bounded (latest 3 in card; list is typically short; detail shows a single week).
- If needed: virtualize list/detail; or pre-aggregate per merchant/week file later.

### 8) Optional Phase 2 – Metabase API
- Replace CSV reads with Metabase API queries to keep data fresh.
- Same merge contract (`WeeklyPaymentData`), different source.

### 9) Acceptance Criteria
- Dashboard card shows 3 rows with correct statuses:
  - Current/open row reflects 2-week offset and uses reward-meals projection if GC not yet available.
  - Past rows show “Collected <date>” when GC shows `paid_out` with the last charge date.
- Statements list displays all weeks available for a merchant; amounts and statuses match merged data.
- Statement detail shows the week’s transactions from `all_transactions.csv`, download works, and “Report issue” opens prefilled email.

### 10) Implementation Plan (Minimal)
1. Data: add a new aggregator over `all_transactions.csv` that returns `{ weekStart, weekNumber, totalAmount: rewardMeals, transactionCount }` per merchant.
2. Merge: adapt `fetchGoCardlessData(merchantName)` to join in the aggregator results (keep signature and return `WeeklyPaymentData[]`).
3. UI: 
   - Create a small selector/helper to derive the “Top 3” card rows from `WeeklyPaymentData[]` (status text, date chips, amounts).
   - Build Statements list and Statement detail screens (reuse table patterns, no heavy styling first).
4. Hook into iframe dashboard under a new section/tab; wire “View all” → list, row click → detail.
5. QA with Maray and one more merchant; verify offset correctness and counts.

### 11) Open Questions / Notes
- Merchant mapping: confirm `merchant_name` values in `all_transactions.csv` align with our dashboard merchant slugs (we may need a small normalization or mapping step).
- Timezone edge cases: ensure Monday week starts align between GC and transaction aggregation.
- Future: if a week has partial transactions (ongoing), display “Active/Collecting” and indicate close date as per Figma.

### 12) Development & Testing Enhancements

**Dev View Improvements**:
- **Full-page iframe** for comprehensive testing
- **Dropdown selector** with all available Airtable names for easy merchant switching
- **Integration testing** to validate data consistency between direct debits and CSVs
- **Responsive design** with scroll support for smaller screens

**Data Validation**:
- **Totals comparison**: Direct debit totals vs CSV totals with discrepancy reporting
- **2-week offset validation**: Verify alignment between GoCardless charges and transaction weeks
- **Entity mapping verification**: Ensure clean_entity_mappings.json correctly maps all entities

**Testing Workflow**:
1. Select merchant from dropdown
2. View dashboard with direct debit component
3. Click "View All payments" to open modal
4. Navigate to statement details
5. Verify transaction totals match CSV data
6. Test download and report issue functionality

### 13) Google Drive Integration – ✅ COMPLETED

**Architecture**: Hybrid Google Apps Script + OAuth2 approach
- **Google Apps Script**: Processes weekly folders and creates individual CSV files
- **OAuth2 Integration**: App reads from shared folder using Google Drive API
- **Data Location**: `public/data/direct-debit-csvs/` (100 CSV files across 5 weeks)

**Automation Setup**:
- **Daily Trigger**: Google Apps Script runs at 6 AM UTC daily
- **Incremental Updates**: Only processes new weekly folders
- **Sync Status**: Tracked in `public/data/last-direct-debit-sync.json`

**Data Structure**:
- **Source**: Google Drive folder with weekly subfolders (WK01.2025, WK02.2025, etc.)
- **Output**: Individual CSV files per merchant per week
- **Format**: `WK01.2025 - W/C 30 Dec 2024 - Merchant Name - WK01.2025 - 30 Dec.csv`
- **Content**: Account ID, Amount, Transaction information, Date, Total

**Available Scripts**:
```bash
# Sync new Direct Debit data
npm run drive:sync sync

# Show data summary
npm run drive:sync summary
```

**Environment Variables** (`.env.local`):
```
# OAuth2 credentials for Google Drive API
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret

# Shared folder ID (created by Google Apps Script)
GOOGLE_DRIVE_FOLDER_ID=1kOxeZmkRKF5G76kIFAM6baF-Wst6bSIP
```

**Current Status**:
- ✅ **100 CSV files** downloaded and ready
- ✅ **5 weeks of data** (WK01, WK02, WK31, WK33, WK34)
- ✅ **Daily automation** running
- ✅ **Incremental sync** system operational
- ✅ **Production ready**

**Integration Points**:
- **Dashboard**: Read CSV files from `public/data/direct-debit-csvs/`
- **Data Processing**: Parse transaction data (Account ID, Amount, Date, etc.)
- **Auto-refresh**: New data available when Google Apps Script runs
- **Gap Detection**: Missing weeks easily identified by file absence
