import { ApiDataItem, GroupData, GroupMapping, BrandData } from '@/types/merchant';

export interface TrendMessage {
  metric_type: string;
  trend_condition: string;
  message: string;
}

// Feature flag to switch between CSV and Google Sheets
const USE_CSV = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_CSV_DATA === 'true') || 
                process.env.VITE_USE_CSV_DATA === 'true' || 
                true; // Default to CSV

// Enhanced CSV parser that handles quoted values and currency symbols
function parseCSV(csvText: string): any[] {
  const lines = csvText.split('\n').filter(line => line.trim());
  if (lines.length === 0) return [];
  
  const headers = lines[0].split(',').map(h => h.trim());
  
  return lines.slice(1).map(line => {
    // Parse CSV line properly handling quoted values
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim()); // Add the last value
    
    return headers.reduce((obj, header, i) => {
      let value = values[i] || '';
      
      // Remove quotes if present
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }
      
      // Clean currency symbols and convert to number if possible
      if (value.includes('£') || value.includes('$') || value.includes('%')) {
        // Remove currency symbols and percentage signs
        const cleaned = value.replace(/[£$%]/g, '').replace(/,/g, '');
        const numValue = parseFloat(cleaned);
        obj[header] = isNaN(numValue) ? value : numValue;
      } else {
        // Try to convert to number if it's numeric
        const numValue = parseFloat(value);
        obj[header] = isNaN(numValue) ? value : numValue;
      }
      
      return obj;
    }, {} as any);
  });
}

// CSV Data Service Functions
export const fetchMerchantData = async (): Promise<ApiDataItem[]> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log('📡 [TIMING] Starting CSV merchant data fetch...');
    
    try {
      const response = await fetch('/data/merchant_links.csv');
      
      if (!response.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV merchant data fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const parseStartTime = performance.now();
      const csvText = await response.text();
      const data = parseCSV(csvText);
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV merchant data fetch took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      console.log('📊 [DATA] CSV merchant data length:', data.length);
      
      return data;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] CSV merchant data fetch error after ${errorTime.toFixed(2)}ms:`, error);
      throw error;
    }
  }
};

export const fetchGroupData = async (): Promise<GroupData[]> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log('📊 [TIMING] Starting CSV group data fetch...');
    
    try {
      const response = await fetch('/data/group_data.csv');
      
      if (!response.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV group data fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
        throw new Error(`Failed to fetch group data: ${response.status}`);
      }

      const parseStartTime = performance.now();
      const csvText = await response.text();
      const data = parseCSV(csvText);
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV group data fetch took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      console.log('📊 [DATA] CSV group data length:', data.length);
      
      return data;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] CSV group data fetch error after ${errorTime.toFixed(2)}ms:`, error);
      throw error;
    }
  } else {
    // Fallback to Google Sheets API
    const { fetchGroupData: fetchGoogleSheetsGroupData } = await import('./googleSheetsApi');
    return fetchGoogleSheetsGroupData();
  }
};

export const fetchBrandNamesFromGroupTotals = async (merchantName: string): Promise<string[]> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log(`🔗 [TIMING] Starting brand names fetch for merchant: ${merchantName}`);
    
    try {
      const response = await fetch('/data/loan_remaining_csv/group_totals.csv');
      
      if (!response.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV group totals fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
        throw new Error(`Failed to fetch group totals: ${response.status}`);
      }

      const parseStartTime = performance.now();
      const csvText = await response.text();
      const data = parseCSV(csvText);
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV group totals fetch took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      
      // Find the merchant's group data
      const merchantGroup = data.find((item: any) => item['Group Name'] === merchantName);
      if (!merchantGroup) {
        console.log(`⚠️ [DEBUG] No group found for merchant: ${merchantName}`);
        return [];
      }
      
      // Extract brand names from Merchants Processed field
      const merchantsProcessed = merchantGroup['Merchants Processed'];
      if (!merchantsProcessed) {
        console.log(`⚠️ [DEBUG] No merchants processed for group: ${merchantName}`);
        return [];
      }
      
      // Remove quotes and split by comma
      const brandNames = merchantsProcessed.replace(/^"|"$/g, '').split(',').map((brand: string) => brand.trim());
      
      console.log(`📊 [DATA] Found ${brandNames.length} brands for merchant ${merchantName}:`, brandNames);
      
      return brandNames;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] CSV brand names fetch error after ${errorTime.toFixed(2)}ms:`, error);
      throw error;
    }
  } else {
    // Fallback to Google Sheets API - would need to implement this
    throw new Error('Brand names from group totals not implemented for Google Sheets');
  }
};

/**
 * Convert normalized brand name to display format
 * e.g., "affleck__brown" -> "Affleck Brown"
 */
function normalizeBrandNameForDisplay(normalizedName: string): string {
  return normalizedName
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const fetchBrandData = async (brandName: string): Promise<BrandData[]> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log(`🏪 [TIMING] Starting CSV brand data fetch for: ${brandName}`);
    
    try {
      // Fetch monthly impact stats
      const monthlyUrl = `/data/monthly_impact_stats/${brandName}_monthly_impact_stats_2025.csv`;
      console.log(`🔍 [DEBUG] Attempting to fetch monthly data from: ${monthlyUrl}`);
      
      const monthlyResponse = await fetch(monthlyUrl);
      
      if (!monthlyResponse.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV monthly data fetch for "${brandName}" failed after ${errorTime.toFixed(2)}ms with status: ${monthlyResponse.status}`);
        console.error(`❌ [DEBUG] Failed URL: ${monthlyUrl}`);
        throw new Error(`Failed to fetch monthly data for ${brandName}: ${monthlyResponse.status}`);
      }

      // Fetch overall impact stats for avg_amount_before and avg_amount_after
      const overallUrl = `/data/overall_impact_stats/${brandName}_overall_impact_stats.csv`;
      console.log(`🔍 [DEBUG] Attempting to fetch overall data from: ${overallUrl}`);
      
      const overallResponse = await fetch(overallUrl);
      
      if (!overallResponse.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV overall data fetch for "${brandName}" failed after ${errorTime.toFixed(2)}ms with status: ${overallResponse.status}`);
        console.error(`❌ [DEBUG] Failed URL: ${overallUrl}`);
        throw new Error(`Failed to fetch overall data for ${brandName}: ${overallResponse.status}`);
      }

      const parseStartTime = performance.now();
      const monthlyCsvText = await monthlyResponse.text();
      const overallCsvText = await overallResponse.text();
      
      const monthlyData = parseCSV(monthlyCsvText);
      const overallData = parseCSV(overallCsvText);
      
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV brand data fetch for "${brandName}" took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      console.log(`📊 [DATA] CSV monthly data for "${brandName}" length:`, monthlyData.length);
      console.log(`📊 [DATA] CSV overall data for "${brandName}" length:`, overallData.length);
      
      // Combine monthly data with overall data (avg_amount_before and avg_amount_after)
      if (overallData.length > 0) {
        const overallStats = overallData[0];
        const combinedData = monthlyData.map(monthlyRow => ({
          ...monthlyRow,
          AvgMealsBefore: overallStats.avg_amount_before,
          AvgMealsAfter: overallStats.avg_amount_after
        }));
        
        console.log(`📊 [DATA] Combined data for "${brandName}" with avg amounts:`, {
          before: overallStats.avg_amount_before,
          after: overallStats.avg_amount_after
        });
        
        return combinedData;
      }
      
      return monthlyData;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] CSV brand data fetch error for "${brandName}" after ${errorTime.toFixed(2)}ms:`, error);
      throw error;
    }
  } else {
    // Fallback to Google Sheets API
    const { fetchBrandData: fetchGoogleSheetsBrandData } = await import('./googleSheetsApi');
    return fetchGoogleSheetsBrandData(brandName);
  }
};

export const fetchTrendMessages = async (): Promise<TrendMessage[]> => {
  if (USE_CSV) {
    // For now, return default trend messages since trend_messages.csv is not used
    return getDefaultTrendMessages();
  } else {
    // Fallback to Google Sheets API
    const { fetchTrendMessages: fetchGoogleSheetsTrendMessages } = await import('./googleSheetsApi');
    return fetchGoogleSheetsTrendMessages();
  }
};

export const fetchLastUpdated = async (linkId: string): Promise<string | null> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log(`🕒 [TIMING] Starting CSV last updated fetch for linkId: ${linkId}`);
    
    try {
      const response = await fetch('/data/last-updated.json');
      
      if (!response.ok) {
        const errorTime = performance.now() - startTime;
        console.warn(`⚠️ [TIMING] CSV last updated fetch failed after ${errorTime.toFixed(2)}ms, using fallback`);
        return null;
      }

      const parseStartTime = performance.now();
      const data = await response.json();
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV last updated fetch took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] JSON parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      
      if (data && data.lastUpdatedFormatted) {
        console.log(`📅 [DATA] Found last updated date: ${data.lastUpdatedFormatted}`);
        return data.lastUpdatedFormatted;
      }
      
      console.log('📅 [DATA] No lastUpdatedFormatted field found in JSON');
      return null;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] CSV last updated fetch error after ${errorTime.toFixed(2)}ms:`, error);
      return null;
    }
  } else {
    // Fallback to Google Sheets API
    const { fetchLastUpdated: fetchGoogleSheetsLastUpdated } = await import('./googleSheetsApi');
    return fetchGoogleSheetsLastUpdated(linkId);
  }
};

const getDefaultTrendMessages = (): TrendMessage[] => [
  { metric_type: 'weekly_spend', trend_condition: 'positive', message: 'Excellent spending performance this week!' },
  { metric_type: 'weekly_spend', trend_condition: 'negative', message: 'Spending is below target this week.' },
  { metric_type: 'weekly_spend', trend_condition: 'neutral', message: 'Spending is within normal range.' },
  { metric_type: 'weekly_visits', trend_condition: 'positive', message: 'Great visitor traffic this week!' },
  { metric_type: 'weekly_visits', trend_condition: 'negative', message: 'Visitor numbers are lower than expected.' },
  { metric_type: 'weekly_visits', trend_condition: 'neutral', message: 'Visitor traffic is steady.' },
  { metric_type: 'profiles', trend_condition: 'positive', message: 'Strong new customer acquisition!' },
  { metric_type: 'profiles', trend_condition: 'negative', message: 'New customer numbers need improvement.' },
  { metric_type: 'profiles', trend_condition: 'neutral', message: 'Customer acquisition is on track.' },
  { metric_type: 'roi', trend_condition: 'positive', message: 'Outstanding return on investment!' },
  { metric_type: 'roi', trend_condition: 'negative', message: 'ROI is below target range.' },
  { metric_type: 'roi', trend_condition: 'neutral', message: 'ROI is performing adequately.' },
]; 