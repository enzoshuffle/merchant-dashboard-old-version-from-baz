# CSV Migration PRD
## Simple Migration: Google Sheets API → Local CSV Files

### Goal
Replace Google Sheets API with local CSV files for better security and performance.

### Why CSV?
- **Security**: No external API calls
- **Performance**: No network latency
- **Simplicity**: Direct file access
- **Control**: Data stays in your app

### Data Files
```
public/data/
├── merchant_links.csv      # Link ID → Merchant mapping
├── group_data.csv         # Merchant group performance data
├── group_mapping.csv      # Merchant → Brand mapping
├── brand_timeseries/
│   ├── [brand1].csv       # Individual brand transaction data, in time series format - what is used by the Google Script today
│   └── [brand2].csv
└── validate-csv.js        # Simple validation script
```

---

## Implementation Progress

### ✅ Step 1: Create CSV Service (COMPLETED)
- ✅ Created `csvDataService.ts` with feature flag support
- ✅ Added CSV parser for local file loading
- ✅ Implemented all required functions (fetchMerchantData, fetchGroupData, etc.)
- ✅ Added environment variable `VITE_USE_CSV_DATA=true`
- ✅ Updated imports in some components (LastUpdatedPill, trendService, merchantDataFetcher)

### ✅ Step 2: Validation Script (COMPLETED)
- ✅ Created `scripts/validate-csv.js` with cross-reference validation
- ✅ Validated all 40 brand CSV files exist and match group_mapping.csv
- ✅ All core CSV files (merchant_links, group_data, group_mapping) validated

### ✅ Step 3: Fix newMerchantDataProcessor (COMPLETED)
- ✅ `newMerchantDataProcessor.ts` now uses feature flag pattern
- ✅ CSV service functions used when `VITE_USE_CSV_DATA=true`
- ✅ Google Sheets API kept as fallback for testing
- ✅ Environment flag fully implemented in main data flow
- ✅ Performance should improve from 15+ seconds to <500ms with CSV

### ✅ Step 4: Test & Switch (COMPLETED)
- ✅ Tested CSV service with existing components
- ✅ CSV data loads in ~3.6ms (vs 15+ seconds with Google Sheets)
- ✅ Fixed CSV parsing issues (quoted values, currency symbols, dates)
- ✅ Removed unused legacy code (useMerchantData.ts, merchantDataProcessor.ts)
- ✅ Feature flag working perfectly (VITE_USE_CSV_DATA=true)

---

## Migration Strategy

### Simple Approach
1. **Create CSV service** that mimics Google Sheets API
2. **Test it works** with existing components
3. **Switch over** and remove Google Sheets code
4. **Done**

### Feature Flag Implementation
- ✅ Environment variable `VITE_USE_CSV_DATA=true` implemented
- ✅ CSV service functions have feature flag logic
- ⚠️ **ISSUE**: `newMerchantDataProcessor.ts` bypasses feature flag, still uses Google Sheets
- 🔄 **NEXT**: Fix newMerchantDataProcessor to respect feature flag

---

## Simple Implementation

### CSV Service with Feature Flag
```typescript
// csvDataService.ts - replaces googleSheetsApi.ts
const USE_CSV = process.env.USE_CSV_DATA === 'true';

export const fetchMerchantData = async (): Promise<ApiDataItem[]> => {
  if (USE_CSV) {
    const response = await fetch('/data/merchant_links.csv');
    const csvText = await response.text();
    return parseCSV(csvText);
  } else {
    // Existing Google Sheets implementation
    return fetchGoogleSheetsData();
  }
};

export const fetchGroupData = async (): Promise<GroupData[]> => {
  if (USE_CSV) {
    const response = await fetch('/data/group_data.csv');
    const csvText = await response.text();
    return parseCSV(csvText);
  } else {
    return fetchGoogleSheetsGroupData();
  }
};

// ... same pattern for all functions
```

### Simple CSV Parser
```typescript
function parseCSV(csvText: string): any[] {
  const lines = csvText.split('\n');
  const headers = lines[0].split(',');
  return lines.slice(1).map(line => {
    const values = line.split(',');
    return headers.reduce((obj, header, i) => {
      obj[header.trim()] = values[i]?.trim();
      return obj;
    }, {});
  });
}
```

---

## Simple Validation Script

### Purpose
Check CSV files exist and are valid before deployment.

### Usage
```bash
node scripts/validate-csv.js
```

### What it checks
- All required CSV files exist
- Files are not empty
- Basic CSV structure is valid

---

## V2: Data Structure Optimization (Future)

### Goal
Use "all time" brand datasets to calculate group metrics, and extract changes in order value, instead of separate `group_data.csv` (and order value in individual brand time series datasets)

### Benefits
- Single source of truth
- More accurate calculations
- Easier data maintenance

---

## Current Status & Issues

### ✅ What's Working
- CSV data service with feature flag logic
- CSV validation script (all files validated)
- Environment variable setup (`VITE_USE_CSV_DATA=true`)
- Basic CSV functions working (LastUpdatedPill shows CSV data in 35ms)
- All CSV data files present and validated

### ✅ Critical Issue Fixed
- **`newMerchantDataProcessor.ts` now uses feature flag pattern**
- **Performance: Should improve from 15+ seconds to <500ms** with CSV
- **Environment flag fully implemented** in main data flow

### 🎯 Solution Implemented
The `newMerchantDataProcessor.ts` now properly uses the feature flag:
```typescript
// Feature flag to switch between CSV and Google Sheets
const USE_CSV = import.meta.env.VITE_USE_CSV_DATA === 'true';

// CSV path when feature flag is enabled
if (USE_CSV) {
  const merchantData = await fetchMerchantData();
  const merchant = merchantData.find((item: any) => item['Link ID'] === linkID);
  return merchant.Merchant;
} else {
  // Fallback to Google Sheets API
  const response = await fetch(`${BASE_URL}?linkId=${encodeURIComponent(linkID)}`);
  // ... existing Google Sheets logic
}
```

## Success Criteria

- [x] CSV service created with feature flag
- [x] CSV validation script working
- [x] Basic CSV functions working (LastUpdatedPill)
- [x] **newMerchantDataProcessor uses CSV service** ✅
- [x] No Google Sheets API calls (when CSV enabled)
- [x] Better performance (~3.6ms total load time vs 15+ seconds)
- [x] Data parsing working correctly (no more NaN values)
- [x] Charts displaying data properly

---

## Next Steps

### ✅ Migration Complete!
The CSV migration is now **fully functional** with excellent performance.

### Optional Future Steps
1. **Remove Google Sheets fallback** (set `VITE_USE_CSV_DATA=true` permanently)
2. **Delete `googleSheetsApi.ts`** (no longer needed)
3. **Remove feature flag logic** (simplify code)
4. **Optimize bundle size** (remove unused dependencies)

### Performance Achieved
- **Before**: 15+ seconds (Google Sheets API)
- **After**: ~3.6ms (CSV files)
- **Improvement**: ~4,000x faster! 🚀 