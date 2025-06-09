import { MerchantLink, GroupData, GroupMapping, BrandData, MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';

const BASE_URL = 'https://script.google.com/macros/s/AKfycby0K6FPZ9dIdUUjRqKCvJWfRVw-QGGdpGVcETaRNv4_6fkFV3dhORPjHy42hLnB2i7d/exec';

export const findMerchantByLinkId = async (linkID: string): Promise<string> => {
  const startTime = performance.now();
  console.log('🔍 [TIMING] Starting merchant lookup for Link ID:', linkID);
  
  try {
    const fetchStartTime = performance.now();
    const response = await fetch(`${BASE_URL}?linkId=${encodeURIComponent(linkID)}`);
    const fetchEndTime = performance.now();
    console.log(`⏱️ [TIMING] Filtered merchant data fetch took: ${(fetchEndTime - fetchStartTime).toFixed(2)}ms`);

    if (!response.ok) {
      throw new Error(`Failed to fetch merchant data: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const parseEndTime = performance.now();
    console.log(`⏱️ [TIMING] Response parsing took: ${(parseEndTime - parseStartTime).toFixed(2)}ms`);
    
    // Debug: Log the actual response structure
    console.log('🔍 [DEBUG] Response structure:', {
      hasError: !!data.error,
      hasMerchant: !!data.merchant,
      isArray: Array.isArray(data),
      keys: Object.keys(data),
      firstItem: Array.isArray(data) ? data[0] : null
    });
    
    if (data.error) {
      console.error('❌ [DEBUG] Script returned error:', data.error);
      throw new Error(data.error);
    }

    // Check if we got the new filtered response format
    if (data.merchant) {
      const totalTime = performance.now() - startTime;
      console.log(`✅ [TIMING] Found merchant "${data.merchant}" in ${totalTime.toFixed(2)}ms total`);
      return data.merchant;
    }

    // Fallback: If we got the old format (array), try to find merchant in the data
    if (Array.isArray(data) && data.length > 0) {
      // Log available merchants to help debug
      const merchants = [...new Set(data.map(item => item.Merchant))];
      console.log('🔍 [DEBUG] Available merchants in response:', merchants);
      
      // For now, return the first merchant as a fallback
      const merchant = data[0].Merchant;
      console.log(`⚠️ [DEBUG] Using fallback merchant: ${merchant}`);
      return merchant;
    }

    throw new Error(`No merchant found for Link ID: "${linkID}"`);
  } catch (error) {
    const totalTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Merchant lookup failed after ${totalTime.toFixed(2)}ms:`, error);
    throw error;
  }
};

export const fetchMerchantDashboardData = async (merchantName: string, linkId: string): Promise<MerchantDashboardData> => {
  const overallStartTime = performance.now();
  console.log(`🚀 [TIMING] Starting optimized dashboard data fetch for merchant: ${merchantName}`);
  
  try {
    // Use the new filtered endpoint to get all data in one call
    const fetchStartTime = performance.now();
    console.log('⚡ [TIMING] Fetching all merchant data with single optimized call...');
    
    const response = await fetch(`${BASE_URL}?linkId=${encodeURIComponent(linkId)}`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch merchant data: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const parseEndTime = performance.now();
    
    const fetchEndTime = performance.now();
    console.log(`⚡ [TIMING] Single optimized fetch completed in: ${(fetchEndTime - fetchStartTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Response parsing took: ${(parseEndTime - parseStartTime).toFixed(2)}ms`);
    
    // Debug: Log the response structure
    console.log('🔍 [DEBUG] Dashboard data response structure:', {
      hasError: !!data.error,
      hasMerchant: !!data.merchant,
      hasGroupData: !!data.group_data,
      hasGroupMapping: !!data.group_mapping,
      hasRelevantTabs: !!data.relevant_tabs,
      isArray: Array.isArray(data)
    });
    
    if (data.error) {
      throw new Error(data.error);
    }

    // Check if we got the new filtered response format
    if (data.merchant && data.group_data && data.group_mapping) {
      const groupData = data.group_data[0]; // Should be one item for the specific merchant
      const groupMapping = data.group_mapping || [];
      const relevantTabs = data.relevant_tabs || {};

      console.log(`📊 [DATA] Found ${groupMapping.length} brands for merchant:`, groupMapping.map(b => b.Brand));
      
      if (!groupData) {
        throw new Error(`No group data found for merchant: ${merchantName}`);
      }

      // Process the brand data from relevant_tabs
      const processingStartTime = performance.now();
      console.log('🔄 [TIMING] Processing brand data from response...');
      
      const brands = groupMapping.map(brandMapping => ({
        brandName: brandMapping.Brand,
        data: relevantTabs[brandMapping.Brand] || []
      }));
      
      const processingEndTime = performance.now();
      console.log(`⏱️ [TIMING] Brand data processing took: ${(processingEndTime - processingStartTime).toFixed(2)}ms`);

      const overallEndTime = performance.now();
      console.log(`🎉 [TIMING] Optimized dashboard data fetch completed in: ${(overallEndTime - overallStartTime).toFixed(2)}ms total`);
      
      return {
        merchantName: data.merchant,
        linkId,
        groupData,
        brands
      };
    }

    // Fallback to old method if new format not available
    console.log('⚠️ [DEBUG] Falling back to old data fetching method...');
    throw new Error('New filtered endpoint not working, need to implement fallback');

  } catch (error) {
    const overallEndTime = performance.now();
    console.error(`❌ [TIMING] Dashboard data fetch failed after ${(overallEndTime - overallStartTime).toFixed(2)}ms:`, error);
    throw error;
  }
};

export const calculateMerchantMetrics = (groupData: GroupData): CalculatedMerchantMetrics => {
  const startTime = performance.now();
  console.log('🧮 [TIMING] Starting metrics calculation...');
  
  const percentLoanCompleted = (groupData.LoanCompleted / (groupData.LoanCompleted + groupData.LoanRemaining)) * 100;
  const netImpact = groupData.LoanCompleted + groupData.CostGoods + groupData.MissedRevenue;
  const loanROI = (netImpact / groupData.LoanCompleted) * 100;

  const endTime = performance.now();
  console.log(`⏱️ [TIMING] Metrics calculation took: ${(endTime - startTime).toFixed(2)}ms`);

  return {
    percentLoanCompleted,
    netImpact,
    loanROI
  };
};
