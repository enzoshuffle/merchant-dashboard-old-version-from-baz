import { ApiDataItem, GroupData, GroupMapping, BrandData } from '@/types/merchant';

export interface TrendMessage {
  metric_type: string;
  trend_condition: string;
  message: string;
}

// Feature flag to switch between CSV and Google Sheets
const USE_CSV = import.meta.env.VITE_USE_CSV_DATA === 'true' || true; // Default to CSV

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

export const fetchGroupMapping = async (): Promise<GroupMapping[]> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log('🔗 [TIMING] Starting CSV group mapping fetch...');
    
    try {
      const response = await fetch('/data/group_mapping.csv');
      
      if (!response.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV group mapping fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
        throw new Error(`Failed to fetch group mapping: ${response.status}`);
      }

      const parseStartTime = performance.now();
      const csvText = await response.text();
      const data = parseCSV(csvText);
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV group mapping fetch took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      console.log('📊 [DATA] CSV group mapping length:', data.length);
      
      return data;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] CSV group mapping fetch error after ${errorTime.toFixed(2)}ms:`, error);
      throw error;
    }
  } else {
    // Fallback to Google Sheets API
    const { fetchGroupMapping: fetchGoogleSheetsGroupMapping } = await import('./googleSheetsApi');
    return fetchGoogleSheetsGroupMapping();
  }
};

export const fetchBrandData = async (brandName: string): Promise<BrandData[]> => {
  if (USE_CSV) {
    const startTime = performance.now();
    console.log(`🏪 [TIMING] Starting CSV brand data fetch for: ${brandName}`);
    
    try {
      // Try multiple approaches for fetching brand data files
      let response;
      let lastError;
      
      // Approach 1: Try without encoding first (works better with production servers)
      try {
        response = await fetch(`/data/brand_timeseries/${brandName}.csv`);
        if (response.ok) {
          console.log(`✅ [DEBUG] Successfully fetched brand data without encoding`);
        }
      } catch (error) {
        lastError = error;
        console.log(`⚠️ [DEBUG] No encoding approach failed:`, error);
      }
      
      // Approach 2: Try with encodeURI (less aggressive than encodeURIComponent)
      if (!response || !response.ok) {
        try {
          response = await fetch(`/data/brand_timeseries/${encodeURI(brandName)}.csv`);
          if (response.ok) {
            console.log(`✅ [DEBUG] Successfully fetched brand data using encodeURI`);
          }
        } catch (error) {
          lastError = error;
          console.log(`⚠️ [DEBUG] encodeURI approach failed:`, error);
        }
      }
      
      // Approach 3: Try with encodeURIComponent (most aggressive encoding)
      if (!response || !response.ok) {
        try {
          response = await fetch(`/data/brand_timeseries/${encodeURIComponent(brandName)}.csv`);
          if (response.ok) {
            console.log(`✅ [DEBUG] Successfully fetched brand data using encodeURIComponent`);
          }
        } catch (error) {
          lastError = error;
          console.log(`⚠️ [DEBUG] encodeURIComponent approach failed:`, error);
        }
      }
      
      // If all approaches failed, throw the last error
      if (!response || !response.ok) {
        const errorTime = performance.now() - startTime;
        console.error(`❌ [TIMING] CSV brand data fetch for "${brandName}" failed after ${errorTime.toFixed(2)}ms with status: ${response?.status || 'unknown'}`);
        console.error(`❌ [DEBUG] Tried URLs:`, [
          `/data/brand_timeseries/${brandName}.csv`,
          `/data/brand_timeseries/${encodeURI(brandName)}.csv`,
          `/data/brand_timeseries/${encodeURIComponent(brandName)}.csv`
        ]);
        throw new Error(`Failed to fetch brand data for ${brandName}: ${response?.status || 'unknown error'}`);
      }

      const parseStartTime = performance.now();
      const csvText = await response.text();
      const data = parseCSV(csvText);
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV brand data fetch for "${brandName}" took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      console.log(`📊 [DATA] CSV brand data for "${brandName}" length:`, data.length);
      
      return data;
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
      const response = await fetch('/data/merchant_links.csv');
      
      if (!response.ok) {
        const errorTime = performance.now() - startTime;
        console.warn(`⚠️ [TIMING] CSV last updated fetch failed after ${errorTime.toFixed(2)}ms, using fallback`);
        return null;
      }

      const parseStartTime = performance.now();
      const csvText = await response.text();
      const data = parseCSV(csvText);
      const endTime = performance.now();
      
      console.log(`⏱️ [TIMING] CSV last updated fetch took: ${(endTime - startTime).toFixed(2)}ms`);
      console.log(`⏱️ [TIMING] CSV parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
      
      // Look for the specific merchant link and get its LastUpdated field
      if (Array.isArray(data) && data.length > 0) {
        const merchantLink = data.find((row: any) => row['Link ID'] === linkId);
        
        if (merchantLink && merchantLink.LastUpdated) {
          console.log(`📅 [DATA] Found LastUpdated for linkId ${linkId}:`, merchantLink.LastUpdated);
          return merchantLink.LastUpdated;
        }
        
        if (merchantLink) {
          console.log(`📅 [DATA] Found merchant link but no LastUpdated field. Available fields:`, Object.keys(merchantLink));
        } else {
          console.log(`📅 [DATA] No merchant link found for linkId: ${linkId}`);
          console.log(`📅 [DATA] Available Link IDs:`, data.map((row: any) => row['Link ID']).filter(Boolean));
        }
      }
      
      console.log('📅 [DATA] No LastUpdated field found for this merchant link');
      return null;
    } catch (error) {
      const errorTime = performance.now() - startTime;
      console.warn(`⚠️ [TIMING] CSV last updated fetch error after ${errorTime.toFixed(2)}ms:`, error);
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