import { ApiDataItem, GroupData, GroupMapping, BrandData } from '@/types/merchant';

export interface TrendMessage {
  metric_type: string;
  trend_condition: string;
  message: string;
}

const BASE_URL = 'https://script.google.com/macros/s/AKfycbyY5a7dAiimnBP2-11oVzQ4Qk0awQZIDVDaDzxIhjKMBM5PbZL1XyVkV3Hwts-GElCA/exec';

export const fetchMerchantData = async (): Promise<ApiDataItem[]> => {
  const startTime = performance.now();
  console.log('📡 [TIMING] Starting merchant data fetch...');
  
  const response = await fetch(BASE_URL);

  if (!response.ok) {
    const errorTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Merchant data fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const parseStartTime = performance.now();
  const data = await response.json();
  const endTime = performance.now();
  
  console.log(`⏱️ [TIMING] Merchant data fetch took: ${(endTime - startTime).toFixed(2)}ms`);
  console.log(`⏱️ [TIMING] Response parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
  console.log('📊 [DATA] Complete fetched merchant data length:', Array.isArray(data) ? data.length : 'Not array');
  
  return data;
};

export const fetchGroupData = async (): Promise<GroupData[]> => {
  const startTime = performance.now();
  console.log('📊 [TIMING] Starting group data fetch...');
  
  try {
    const response = await fetch(`${BASE_URL}?tab=group_data`);

    if (!response.ok) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] Group data fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
      throw new Error(`Failed to fetch group data: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const endTime = performance.now();
    
    console.log(`⏱️ [TIMING] Group data fetch took: ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Group data parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
    console.log('📊 [DATA] Fetched group data length:', Array.isArray(data) ? data.length : 'Not array');
    
    return data;
  } catch (error) {
    const errorTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Group data fetch error after ${errorTime.toFixed(2)}ms:`, error);
    throw error;
  }
};

export const fetchGroupMapping = async (): Promise<GroupMapping[]> => {
  const startTime = performance.now();
  console.log('🔗 [TIMING] Starting group mapping fetch...');
  
  try {
    const response = await fetch(`${BASE_URL}?tab=group_mapping`);

    if (!response.ok) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] Group mapping fetch failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
      throw new Error(`Failed to fetch group mapping: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const endTime = performance.now();
    
    console.log(`⏱️ [TIMING] Group mapping fetch took: ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Group mapping parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
    console.log('📊 [DATA] Fetched group mapping length:', Array.isArray(data) ? data.length : 'Not array');
    
    return data;
  } catch (error) {
    const errorTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Group mapping fetch error after ${errorTime.toFixed(2)}ms:`, error);
    throw error;
  }
};

export const fetchBrandData = async (brandName: string): Promise<BrandData[]> => {
  const startTime = performance.now();
  console.log(`🏪 [TIMING] Starting brand data fetch for: ${brandName}`);
  
  try {
    const response = await fetch(`${BASE_URL}?tab=${encodeURIComponent(brandName)}`);

    if (!response.ok) {
      const errorTime = performance.now() - startTime;
      console.error(`❌ [TIMING] Brand data fetch for "${brandName}" failed after ${errorTime.toFixed(2)}ms with status: ${response.status}`);
      throw new Error(`Failed to fetch brand data for ${brandName}: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const endTime = performance.now();
    
    console.log(`⏱️ [TIMING] Brand data fetch for "${brandName}" took: ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Brand data parsing for "${brandName}" took: ${(endTime - parseStartTime).toFixed(2)}ms`);
    console.log(`📊 [DATA] Fetched brand data for "${brandName}" length:`, Array.isArray(data) ? data.length : 'Not array');
    
    return data;
  } catch (error) {
    const errorTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Brand data fetch error for "${brandName}" after ${errorTime.toFixed(2)}ms:`, error);
    throw error;
  }
};

export const fetchTrendMessages = async (): Promise<TrendMessage[]> => {
  const startTime = performance.now();
  console.log('📈 [TIMING] Starting trend messages fetch...');
  
  try {
    const response = await fetch(`${BASE_URL}?tab=trend_messages`);

    if (!response.ok) {
      const errorTime = performance.now() - startTime;
      console.warn(`⚠️ [TIMING] Trend messages fetch failed after ${errorTime.toFixed(2)}ms, using fallback`);
      return getDefaultTrendMessages();
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const endTime = performance.now();
    
    console.log(`⏱️ [TIMING] Trend messages fetch took: ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Trend messages parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
    console.log('📊 [DATA] Fetched trend messages length:', Array.isArray(data) ? data.length : 'Not array');
    
    return data;
  } catch (error) {
    const errorTime = performance.now() - startTime;
    console.warn(`⚠️ [TIMING] Trend messages fetch error after ${errorTime.toFixed(2)}ms, using fallback:`, error);
    return getDefaultTrendMessages();
  }
};

export const fetchLastUpdated = async (linkId: string): Promise<string | null> => {
  const startTime = performance.now();
  console.log(`🕒 [TIMING] Starting last updated fetch for linkId: ${linkId}`);
  
  try {
    const response = await fetch(`${BASE_URL}?tab=merchant_links`);

    if (!response.ok) {
      const errorTime = performance.now() - startTime;
      console.warn(`⚠️ [TIMING] Last updated fetch failed after ${errorTime.toFixed(2)}ms, using fallback`);
      return null;
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const endTime = performance.now();
    
    console.log(`⏱️ [TIMING] Last updated fetch took: ${(endTime - startTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Last updated parsing took: ${(endTime - parseStartTime).toFixed(2)}ms`);
    
    // Look for the specific merchant link and get its LastUpdated field
    if (Array.isArray(data) && data.length > 0) {
      const merchantLink = data.find((row: any) => row['Link ID'] === linkId);
      
      if (merchantLink && merchantLink.LastUpdated) {
        console.log(`📅 [DATA] Found LastUpdated for linkId ${linkId}:`, merchantLink.LastUpdated);
        return merchantLink.LastUpdated;
      }
      
      // If no LastUpdated field found for this specific link, log available data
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
    console.warn(`⚠️ [TIMING] Last updated fetch error after ${errorTime.toFixed(2)}ms:`, error);
    return null;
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
