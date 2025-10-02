import { EntityMapping } from '@/types/merchant';
import { loadEntityMappings } from '@/utils/gocardlessDataService';

// Opt-in debug logging (quiet by default, even in dev). Enable with:
// - URL param: ?dd_debug=1
// - or localStorage.setItem('dd_debug', '1')
function isDebugEnabled(): boolean {
  try {
    const hasWindow = typeof window !== 'undefined';
    if (!hasWindow) return false;
    const fromQuery = new URLSearchParams(window.location.search).get('dd_debug');
    if (fromQuery === '1' || fromQuery === 'true') return true;
    return window.localStorage.getItem('dd_debug') === '1';
  } catch {
    return false;
  }
}
const DD_DEBUG = isDebugEnabled();
const ddLog = (...args: any[]) => { if (DD_DEBUG) console.log(...args); };
const ddWarn = (...args: any[]) => { if (DD_DEBUG) console.warn(...args); };

export interface DirectDebitTransaction {
  accountId: string;
  amount: number;
  transactionInformation: string;
  date: string;
  location?: string;
  total: number;
}

export interface WeeklyTransactionData {
  weekStart: string;
  weekNumber: number;
  totalAmount: number;
  transactionCount: number;
  transactions: DirectDebitTransaction[];
  sourceFiles?: string[]; // Track which CSV files contributed to this week
}

// Parse CSV content into DirectDebitTransaction objects
export function parseDirectDebitCSV(csvContent: string): DirectDebitTransaction[] {
  const lines = csvContent.split('\n').map(l => l.replace(/\r$/, ''));
  if (lines.length === 0) return [];

  // Find the header row (contains Account ID / Transaction information / Date)
  let headerIndex = lines.findIndex(l => /Account ID/i.test(l) && /Transaction information/i.test(l) && /Date/i.test(l));
  if (headerIndex === -1) {
    ddWarn('❌ [DIRECT-DEBIT-TRANSACTIONS] Header row not found. First 5 lines:', lines.slice(0, 5));
    return [];
  }

  const headers = csvSafeSplit(lines[headerIndex]).map(h => h.split('"').join('').trim());
  const dataRows = lines.slice(headerIndex + 1).filter(l => l.trim().length > 0);

  // Locate column indexes
  const accountIdx = headers.findIndex(h => /^Account ID$/i.test(h));
  const infoIdx = headers.findIndex(h => /^Transaction information$/i.test(h));
  const dateIdx = headers.findIndex(h => /^Date$/i.test(h));
  const locationIdx = headers.findIndex(h => /^Location$/i.test(h));
  const amountIdx = accountIdx >= 0 ? accountIdx + 1 : -1; // amount is the column immediately after Account ID

  if (accountIdx === -1 || infoIdx === -1 || dateIdx === -1 || amountIdx === -1) {
    ddWarn('❌ [DIRECT-DEBIT-TRANSACTIONS] Required columns missing:', { headers, accountIdx, infoIdx, dateIdx, amountIdx, locationIdx });
    return [];
  }

  const parsed = dataRows.map((line, i) => {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    // CSV splitting with quote handling
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current);

    const get = (idx: number) => (values[idx] || '').replace(/^\"|\"$/g, '').trim();
    const amountRaw = get(amountIdx);
    const amount = parseFloat(amountRaw);
    if (Number.isNaN(amount)) {
      ddWarn('⚠️ [DIRECT-DEBIT-TRANSACTIONS] Invalid amount, skipping row', { row: i + 1 + headerIndex, amountRaw });
      return null;
    }

    const normalizedDate = normalizeCsvDate(get(dateIdx));
    if (!normalizedDate) {
      ddWarn('⚠️ [DIRECT-DEBIT-TRANSACTIONS] Invalid date, skipping row', { row: i + 1 + headerIndex, dateRaw: get(dateIdx) });
      return null;
    }

    return {
      accountId: get(accountIdx),
      amount,
      transactionInformation: get(infoIdx),
      date: normalizedDate,
      location: locationIdx >= 0 ? get(locationIdx) : undefined,
      total: amount,
    } as DirectDebitTransaction;
  }).filter(Boolean) as DirectDebitTransaction[];
  if (parsed.length === 0) {
    ddWarn('⚠️ [DIRECT-DEBIT-TRANSACTIONS] Parsed zero valid rows after validation');
  }
  return parsed;
}

function csvSafeSplit(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
}

function normalizeCsvDate(value: string): string {
  if (!value) return '';
  // DD-MM-YYYY or DD/MM/YYYY → YYYY-MM-DD
  let m = value.match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/);
  if (m) {
    const [_, dd, mm, yyyy] = m;
    return `${yyyy}-${mm}-${dd}`;
  }
  // Already ISO-like
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return '';
}

// Get week start (Monday) for a given date
export function getWeekStart(date: Date): Date {
  const d = new Date(date.getTime());
  const day = d.getDay();
  const daysToSubtract = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - daysToSubtract);
  return d;
}

// Get week number for a given date
export function getWeekNumber(date: Date): number {
  const d = new Date(date.getTime());
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return weekNo;
}

function normalizeToken(s: string): string {
  return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function parseCsvFilename(fileName: string): { weekLabel: string; merchant: string } | null {
  // Support variants: "W_C" or "WC"; trailing section can be "WK 33 - 11 Aug.csv" or "WK33.2025 - 11 Aug.csv"
  // Example variants observed:
  // - WK33.2025 - W_C 11 Aug 2025 - Merchant - WK 33 - 11 Aug.csv
  // - WK33.2025 - W_C 11 Aug 2025 - Merchant - WK33.2025 - 11 Aug.csv
  // - WK06.2025 - WC 3 Feb 2025 - Merchant - WK06 - 03 Feb.csv
  const patterns: Array<{label: string; re: RegExp}> = [
    { label: 'A', re: /^WK\d+\.\d+\s*-\s*W_?C\s+\d+\s+\w+\s+\d+\s*-\s*(.+?)\s*-\s*WK\s*\d+\s*-\s*\d+\s+\w+\.csv$/ },
    { label: 'B', re: /^WK\d+\.\d+\s*-\s*W_?C\s+\d+\s+\w+\s+\d+\s*-\s*(.+?)\s*-\s*WK\d+\.\d+\s*-\s*\d+\s+\w+\.csv$/ }
  ];

  for (const p of patterns) {
    const m = fileName.match(p.re);
    if (m) {
      // Clean up merchant token (handle cases like "- -Trof")
      const merchant = (m[1] || '').replace(/^[^A-Za-z0-9]+/, '').trim();
      return { weekLabel: p.label, merchant };
    }
  }
  return null;
}

// Fetch all direct debit CSV files for a merchant
export async function fetchDirectDebitTransactions(merchantName: string): Promise<WeeklyTransactionData[]> {
  try {
    ddLog('🔍 [DIRECT-DEBIT-TRANSACTIONS] Fetching transactions for merchant:', merchantName);
    
    // Get entity mappings to find the merchant's entities
    const mappings = await loadEntityMappings();
    const merchantMapping = mappings.find(mapping => 
      mapping.dashboardMerchant === merchantName.toLowerCase().replace(/\s+/g, '_')
    );
    
    if (!merchantMapping) {
      console.log('🔍 [DIRECT-DEBIT-TRANSACTIONS] No mapping found for merchant:', merchantName);
      return [];
    }
    
    ddLog('🔍 [DIRECT-DEBIT-TRANSACTIONS] Found mapping:', merchantMapping);
    
    // Load manifest built at predev/prebuild
    let manifest;
    if (process.env.NODE_ENV === 'cli') {
      // CLI usage - read from filesystem
      const fs = await import('fs');
      const path = await import('path');
      const manifestPath = path.join(process.cwd(), 'public', 'data', 'direct-debit-csvs', 'manifest.json');
      try {
        const manifestContent = fs.readFileSync(manifestPath, 'utf8');
        manifest = JSON.parse(manifestContent);
      } catch (error) {
        ddWarn('⚠️ [DIRECT-DEBIT-TRANSACTIONS] manifest.json not found');
        return [];
      }
    } else {
      // Browser usage - fetch from server
      const manifestResp = await fetch('/data/direct-debit-csvs/manifest.json');
      if (!manifestResp.ok) {
        ddWarn('⚠️ [DIRECT-DEBIT-TRANSACTIONS] manifest.json not found');
        return [];
      }
      manifest = await manifestResp.json();
    }
    const csvFiles: string[] = manifest.files || [];
    ddLog('🔍 [DIRECT-DEBIT-TRANSACTIONS] Found CSV files via manifest:', csvFiles.length);
    
    const weeklyData: { [weekStart: string]: WeeklyTransactionData } = {};
    
    // Process each CSV file
    const matchedFiles: string[] = [];
    for (const fileName of csvFiles) {
      const parsed = parseCsvFilename(fileName);
      if (!parsed) continue;
      // Check if this file is for one of the merchant's entities
      const isRelevantFile = merchantMapping.directDebitEntities.some(entity => 
        normalizeToken(parsed.merchant) === normalizeToken(entity.entity)
      );
      
      if (!isRelevantFile) continue;
      matchedFiles.push(fileName);
      
      try {
        let csvContent;
        if (process.env.NODE_ENV === 'cli') {
          // CLI usage - read from filesystem
          const fs = await import('fs');
          const path = await import('path');
          const filePath = path.join(process.cwd(), 'public', 'data', 'direct-debit-csvs', fileName);
          csvContent = fs.readFileSync(filePath, 'utf8');
        } else {
          // Browser usage - fetch from server
          const fileResponse = await fetch(`/data/direct-debit-csvs/${encodeURIComponent(fileName)}`);
          csvContent = await fileResponse.text();
        }
        let transactions = parseDirectDebitCSV(csvContent);
        const originalCount = transactions.length;

        // Apply special per-entity filters if present (searchTerms / location)
        const entityConfigs = merchantMapping.directDebitEntities.filter(entity => normalizeToken(parsed.merchant) === normalizeToken(entity.entity));
        if (entityConfigs.length > 0) {
          const withKnown = entityConfigs.filter(e => (e as any).searchTerms || (e as any).location);
          if (withKnown.length > 0) {
            let filtered: DirectDebitTransaction[] = [];
            for (const cfg of withKnown as any[]) {
              const terms: string[] = (cfg.searchTerms || []).map((t: string) => t.toLowerCase());
              const loc: string | undefined = cfg.location;
              const cfgMatches = transactions.filter(row => {
                const info = (row.transactionInformation || '').toLowerCase();
                const rowLocation = (row.location || '').toLowerCase();
                const locationMatch = loc ? rowLocation.includes(String(loc).toLowerCase()) : true;
                const termMatch = terms.length > 0 ? terms.some(t => info.includes(t)) : true;
                return locationMatch && termMatch;
              });
              filtered = filtered.concat(cfgMatches);
            }
            // Fallback: if nothing matched and there's an "unknown" searchTerm, keep unfiltered
            const hasUnknown = withKnown.some((cfg: any) => (cfg.searchTerms || []).includes('unknown'));
            if (filtered.length === 0 && hasUnknown) {
              // keep as-is
            } else if (filtered.length > 0) {
              transactions = filtered;
            } else {
              transactions = [];
            }
          }
        }
        
        ddLog(`🔍 [DIRECT-DEBIT-TRANSACTIONS] File ${fileName}: ${transactions.length} transactions (from ${originalCount})`);
        if (transactions.length > 0) {
          const sampleDates = transactions.slice(0, 2).map(t => t.date);
          ddLog(`🗓️ [DIRECT-DEBIT-TRANSACTIONS] Sample normalized dates for ${fileName}:`, sampleDates);
        }
        // Diagnostic: per-file per-week contribution
        try {
          const perWeekTotals: Record<string, { total: number; rows: number }> = {};
          transactions.forEach(t => {
            const parts = (t.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!parts) return;
            const d = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
            const ws = getWeekStart(d).toISOString().split('T')[0];
            if (!perWeekTotals[ws]) perWeekTotals[ws] = { total: 0, rows: 0 };
            perWeekTotals[ws].total += t.amount;
            perWeekTotals[ws].rows += 1;
          });
          const summary = Object.entries(perWeekTotals).map(([ws, v]) => ({ weekStart: ws, total: Number(v.total.toFixed(2)), rows: v.rows }));
          ddLog(`[DD DIAG] File week contributions for ${fileName}:`, summary);
        } catch {}
        
        // Group transactions by week
        transactions.forEach(transaction => {
          if (!transaction.date) return; // skip rows with bad dates
          const iso = transaction.date;
          const parts = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (!parts) return;
          const transactionDate = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
          const weekStart = getWeekStart(transactionDate);
          
          // Use actual CSV week (no artificial offset)
          const weekKey = weekStart.toISOString().split('T')[0];
          const weekNumber = getWeekNumber(weekStart);
          
          if (!weeklyData[weekKey]) {
            weeklyData[weekKey] = {
              weekStart: weekKey,
              weekNumber,
              totalAmount: 0,
              transactionCount: 0,
              transactions: [],
              sourceFiles: []
            };
          }
          
          weeklyData[weekKey].totalAmount += transaction.amount;
          weeklyData[weekKey].transactionCount += 1;
          weeklyData[weekKey].transactions.push(transaction);
          
          // Track source file
          if (!weeklyData[weekKey].sourceFiles!.includes(fileName)) {
            weeklyData[weekKey].sourceFiles!.push(fileName);
          }
        });
      } catch (error) {
        ddWarn(`Error processing file ${fileName}:`, error);
      }
    }
    ddLog('🔍 [DIRECT-DEBIT-TRANSACTIONS] Matched CSV files for merchant:', matchedFiles.length);
    if (matchedFiles.length > 0) {
      ddLog('🔍 [DIRECT-DEBIT-TRANSACTIONS] First 5 matched files:', matchedFiles.slice(0,5));
    }
    
    const result = Object.values(weeklyData).sort((a, b) => 
      new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime()
    );
    
    ddLog('🔍 [DIRECT-DEBIT-TRANSACTIONS] Final result:', result.length, 'weeks');
    // Always-on concise summary
    console.log('[DD TEST] Summary:', {
      merchant: merchantName,
      totalCsvFilesInManifest: Array.isArray(csvFiles) ? csvFiles.length : 0,
      csvFilesMatched: matchedFiles.length,
      weeksProduced: result.length,
      totalRows: Object.values(weeklyData).reduce((s, w) => s + w.transactionCount, 0)
    });
    return result;
  } catch (error) {
    ddWarn('Error fetching direct debit transactions:', error);
    return [];
  }
}

// Integration test: Compare totals between direct debits and CSVs
export async function runIntegrationTest(merchantName: string): Promise<{
  success: boolean;
  discrepancies: Array<{
    weekStart: string;
    directDebitTotal: number;
    csvTotal: number;
    difference: number;
    percentageDiff: number;
    gocardlessData?: any;
    csvData?: any;
    csvFiles?: string[];
  }>;
  matches: Array<{
    weekStart: string;
    directDebitTotal: number;
    csvTotal: number;
    difference: number;
    percentageDiff: number;
    gocardlessData?: any;
    csvData?: any;
    csvFiles?: string[];
  }>;
  summary: {
    totalWeeks: number;
    matchingWeeks: number;
    discrepantWeeks: number;
    averageDifference: number;
  };
  analysis: {
    csvOnlyWeeks: Array<{ weekStart: string; csvTotal: number; csvFiles?: string[] }>;
    gocardlessOnlyWeeks: Array<{ weekStart: string; directDebitTotal: number; gocardlessData?: any }>;
    discrepancyPatterns: {
      csvHigher: number;
      gocardlessHigher: number;
      zeroCsvWeeks: number;
      zeroGocardlessWeeks: number;
    };
    recommendations: string[];
  };
}> {
  console.log('🧪 [INTEGRATION-TEST] Starting integration test for:', merchantName);
  
  try {
    // Fetch both datasets
    const [weeklyData, csvData] = await Promise.all([
      import('@/utils/gocardlessDataService').then(module => module.fetchGoCardlessData(merchantName)),
      fetchDirectDebitTransactions(merchantName)
    ]);
    
    ddLog('🧪 [INTEGRATION-TEST] Data loaded:', {
      weeklyData: weeklyData.length,
      csvData: csvData.length
    });
    
    // Print weekly summaries to validate raw totals
    try {
      const csvWeeksSummary = [...csvData]
        .sort((a, b) => new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime())
        .map(w => ({ weekStart: w.weekStart, csvTotal: Number(w.totalAmount.toFixed(2)), rows: w.transactionCount }));
      const gcWeeksSummary = [...weeklyData]
        .sort((a, b) => new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime())
        .map(w => ({ weekStart: w.weekStart, gcTotal: Number((w.totalAmount || w.rewardMeals).toFixed(2)) }));
      console.log('[DD TEST] CSV weeks (top 8):', csvWeeksSummary.slice(0, 8));
      console.log('[DD TEST] GC weeks (top 8):', gcWeeksSummary.slice(0, 8));
      // Side-by-side for first 5 CSV weeks → nearest GC week
      const sideBySide = csvWeeksSummary.slice(0, 5).map(cw => {
        const cTime = new Date(cw.weekStart).getTime();
        let best: { weekStart: string; gcTotal: number; diffDays: number } | null = null;
        for (const gw of gcWeeksSummary) {
          const diffDays = Math.round(Math.abs((new Date(gw.weekStart).getTime() - cTime) / (1000 * 60 * 60 * 24)));
          if (best === null || diffDays < best.diffDays) {
            best = { weekStart: gw.weekStart, gcTotal: gw.gcTotal, diffDays };
          }
        }
        return { csvWeek: cw.weekStart, csvTotal: cw.csvTotal, nearestGcWeek: best?.weekStart || null, gcTotal: best?.gcTotal ?? null, diffDays: best?.diffDays ?? null };
      });
      console.log('[DD TEST] CSV→Nearest GC totals (first 5 CSV weeks):', sideBySide);
    } catch {}

    const discrepancies: Array<{
      weekStart: string;
      directDebitTotal: number;
      csvTotal: number;
      difference: number;
      percentageDiff: number;
      gocardlessData?: any;
      csvData?: any;
      csvFiles?: string[];
    }> = [];
    const matches: Array<{
      weekStart: string;
      directDebitTotal: number;
      csvTotal: number;
      difference: number;
      percentageDiff: number;
      gocardlessData?: any;
      csvData?: any;
      csvFiles?: string[];
    }> = [];
    
    // Alignment diagnostic: for first 3 GC weeks, find nearest CSV weekStart within ±21 days
    try {
      const gcWeeksSample = weeklyData.slice(0, 3).map(w => w.weekStart);
      const csvWeeks = csvData.map(c => c.weekStart);
      const diag = gcWeeksSample.map(gcWeek => {
        const gcDate = new Date(gcWeek).getTime();
        let best: { csvWeek: string; diffDays: number } | null = null;
        for (const cw of csvWeeks) {
          const diffDays = Math.round(Math.abs((new Date(cw).getTime() - gcDate) / (1000 * 60 * 60 * 24)));
          if (best === null || diffDays < best.diffDays) {
            best = { csvWeek: cw, diffDays };
          }
        }
        return { gcWeek, nearestCsvWeek: best?.csvWeek || null, diffDays: best?.diffDays ?? null };
      });
      console.log('[DD TEST] Alignment check (first 3 GC weeks → nearest CSV week):', diag);
      // Diagnostic: pick the most recent overlapping calendar week (exact match by string) and print per-entity totals
      const overlap = gcWeeksSample.find(ws => csvWeeks.includes(ws));
      if (overlap) {
        // Per-entity CSV totals for that week
        const csvWeek = csvData.find(c => c.weekStart === overlap);
        const csvEntityTotals: Record<string, number> = {};
        csvWeek?.transactions.forEach(t => {
          const key = (t.transactionInformation || '').split(/[\s,]/)[0] || 'unknown';
          csvEntityTotals[key] = (csvEntityTotals[key] || 0) + t.amount;
        });
        const gcWeek = weeklyData.find(w => w.weekStart === overlap);
        console.log('[DD DIAG] Overlap week:', overlap, { csvTotal: csvWeek?.totalAmount, gcTotal: (gcWeek?.totalAmount || gcWeek?.rewardMeals || 0) });
        console.log('[DD DIAG] CSV per-entity approx keys (first tokens):', Object.entries(csvEntityTotals).slice(0, 10));
      }
    } catch {}
    
    // Compare totals for each week
    weeklyData.forEach(week => {
      const csvWeek = csvData.find(csv => csv.weekStart === week.weekStart);

      if (csvWeek) {
        const directDebitTotal = week.totalAmount || week.rewardMeals;
        const csvTotal = csvWeek.totalAmount;
        const difference = Math.abs(directDebitTotal - csvTotal);
        const percentageDiff = csvTotal > 0 ? (difference / csvTotal) * 100 : 0;
        
        // Consider it a discrepancy if difference is > 1% or > £10
        if (difference > 10 || percentageDiff > 1) {
          discrepancies.push({
            weekStart: week.weekStart,
            directDebitTotal,
            csvTotal,
            difference,
            percentageDiff,
            gocardlessData: week,
            csvData: csvWeek,
            csvFiles: csvWeek.sourceFiles || []
          });
        } else {
          matches.push({
            weekStart: week.weekStart,
            directDebitTotal,
            csvTotal,
            difference,
            percentageDiff,
            gocardlessData: week,
            csvData: csvWeek,
            csvFiles: csvWeek.sourceFiles || []
          });
        }
        
        ddLog(`🧪 [INTEGRATION-TEST] Week ${week.weekStart}:`, {
          directDebit: directDebitTotal,
          csv: csvTotal,
          difference,
          percentageDiff: `${percentageDiff.toFixed(2)}%`
        });
      } else {
        // No CSV week found for this card week – treat as discrepancy
        const directDebitTotal = week.totalAmount || week.rewardMeals;
        discrepancies.push({
          weekStart: week.weekStart,
          directDebitTotal,
          csvTotal: 0,
          difference: directDebitTotal,
          percentageDiff: 100,
          gocardlessData: week,
          csvData: null,
          csvFiles: []
        });
        ddWarn(`🧪 [INTEGRATION-TEST] Missing CSV week for ${week.weekStart} – treating as discrepancy.`);
      }
    });
    
    const summary = {
      totalWeeks: weeklyData.length,
      matchingWeeks: weeklyData.length - discrepancies.length,
      discrepantWeeks: discrepancies.length,
      averageDifference: discrepancies.length > 0 
        ? discrepancies.reduce((sum, d) => sum + d.difference, 0) / discrepancies.length 
        : 0
    };
    
    // Enhanced analysis
    const csvWeekKeys = new Set(csvData.map(c => c.weekStart));
    const gocardlessWeekKeys = new Set(weeklyData.map(w => w.weekStart));
    
    const csvOnlyWeeks = csvData
      .filter(c => !gocardlessWeekKeys.has(c.weekStart))
      .map(c => ({ 
        weekStart: c.weekStart, 
        csvTotal: c.totalAmount,
        csvFiles: c.sourceFiles || []
      }));
    
    const gocardlessOnlyWeeks = weeklyData
      .filter(w => !csvWeekKeys.has(w.weekStart))
      .map(w => ({ 
        weekStart: w.weekStart, 
        directDebitTotal: w.totalAmount || w.rewardMeals,
        gocardlessData: w
      }));
    
    const discrepancyPatterns = {
      csvHigher: discrepancies.filter(d => d.csvTotal > d.directDebitTotal).length,
      gocardlessHigher: discrepancies.filter(d => d.directDebitTotal > d.csvTotal).length,
      zeroCsvWeeks: discrepancies.filter(d => d.csvTotal === 0).length,
      zeroGocardlessWeeks: discrepancies.filter(d => d.directDebitTotal === 0).length
    };
    
    const recommendations = [];
    if (discrepancyPatterns.zeroCsvWeeks > 0) {
      recommendations.push(`${discrepancyPatterns.zeroCsvWeeks} weeks have CSV=0 - check for missing CSV files or entity mapping issues`);
    }
    if (csvOnlyWeeks.length > 0) {
      recommendations.push(`${csvOnlyWeeks.length} weeks have CSV data but no GoCardless data - check for unmapped entities`);
    }
    if (gocardlessOnlyWeeks.length > 0) {
      recommendations.push(`${gocardlessOnlyWeeks.length} weeks have GoCardless data but no CSV data - check for missing CSV files`);
    }
    if (discrepancyPatterns.csvHigher > discrepancyPatterns.gocardlessHigher) {
      recommendations.push('CSV totals are generally higher - check for duplicate transactions or incorrect filtering');
    } else if (discrepancyPatterns.gocardlessHigher > discrepancyPatterns.csvHigher) {
      recommendations.push('GoCardless totals are generally higher - check for missing entity mappings or CSV filtering rules');
    }
    
    ddLog('🧪 [INTEGRATION-TEST] Summary:', summary);
    
    // Always-on concise test summary
    const topProblems = discrepancies.slice(0, 3);
    console.log('[DD TEST] Result:', {
      totalWeeks: summary.totalWeeks,
      matches: matches.length,
      discrepancies: discrepancies.length,
      firstIssues: topProblems,
      analysis: {
        csvOnlyWeeks: csvOnlyWeeks.length,
        gocardlessOnlyWeeks: gocardlessOnlyWeeks.length,
        patterns: discrepancyPatterns,
        recommendations: recommendations.slice(0, 3)
      }
    });
    
    return {
      success: discrepancies.length === 0,
      discrepancies,
      matches,
      summary,
      analysis: {
        csvOnlyWeeks,
        gocardlessOnlyWeeks,
        discrepancyPatterns,
        recommendations
      }
    };
  } catch (error) {
    ddWarn('🧪 [INTEGRATION-TEST] Error:', error);
    return {
      success: false,
      discrepancies: [],
      matches: [],
      summary: {
        totalWeeks: 0,
        matchingWeeks: 0,
        discrepantWeeks: 0,
        averageDifference: 0
      },
      analysis: {
        csvOnlyWeeks: [],
        gocardlessOnlyWeeks: [],
        discrepancyPatterns: {
          csvHigher: 0,
          gocardlessHigher: 0,
          zeroCsvWeeks: 0,
          zeroGocardlessWeeks: 0
        },
        recommendations: []
      }
    };
  }
}
