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

## Simple Implementation Plan

### Step 1: Create CSV Service (1 day)
- Replace `googleSheetsApi.ts` with `csvDataService.ts`
- Use `fetch()` to load CSV files from `/public/data/`
- Parse CSV data to match existing interfaces
- Keep same function names and return types

### Step 2: Test & Switch (1 day)
- Test CSV service works with existing data
- Switch from Google Sheets to CSV
- Remove Google Sheets code
- Update imports

### Step 3: Validation Script (optional)
- Simple script to check CSV files exist and are valid
- Run before deployment

---

## Migration Strategy

### Simple Approach
1. **Create CSV service** that mimics Google Sheets API
2. **Test it works** with existing components
3. **Switch over** and remove Google Sheets code
4. **Done**

### Simple Feature Flag
- Use environment variable `USE_CSV_DATA=true` to switch
- Test CSV service before switching
- Easy rollback by changing env var
- Remove feature flag after migration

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

## Success Criteria

- [ ] CSV service works with existing components
- [ ] No Google Sheets API calls
- [ ] Same data structure and functionality
- [ ] Better performance

---

## Timeline: 2 Days

### Day 1: Create CSV Service with Feature Flag
- Replace `googleSheetsApi.ts` with `csvDataService.ts`
- Add feature flag logic
- Test CSV service with `USE_CSV_DATA=true`

### Day 2: Switch & Cleanup
- Set `USE_CSV_DATA=true` in production
- Remove Google Sheets code
- Remove feature flag
- Test everything works 