
import { MerchantLink, GroupData, GroupMapping, BrandData, MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { fetchMerchantData, fetchGroupData, fetchGroupMapping, fetchBrandData } from './googleSheetsApi';

const BASE_URL = 'https://script.google.com/macros/s/AKfycby0K6FPZ9dIdUUjRqKCvJWfRVw-QGGdpGVcETaRNv4_6fkFV3dhORPjHy42hLnB2i7d/exec';

export const findMerchantByLinkId = async (linkID: string): Promise<string> => {
  const startTime = performance.now();
  console.log('🔍 [TIMING] Starting merchant lookup for Link ID:', linkID);
  
  try {
    // Try the new filtered endpoint first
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
    
    // If the new filtered endpoint works
    if (data.merchant && !data.error) {
      const totalTime = performance.now() - startTime;
      console.log(`✅ [TIMING] Found merchant "${data.merchant}" in ${totalTime.toFixed(2)}ms total`);
      return data.merchant;
    }

    // If we get an error from the script, fall back to the old method
    if (data.error) {
      console.log('⚠️ [DEBUG] New endpoint failed, falling back to merchant_links sheet method');
      
      // Fetch merchant links data
      const fallbackStartTime = performance.now();
      const merchantLinksResponse = await fetch(`${BASE_URL}?tab=merchant_links`);
      
      if (!merchantLinksResponse.ok) {
        throw new Error(`Failed to fetch merchant links: ${merchantLinksResponse.status}`);
      }
      
      const merchantLinks = await merchantLinksResponse.json();
      const fallbackEndTime = performance.now();
      console.log(`⏱️ [TIMING] Fallback merchant_links fetch took: ${(fallbackEndTime - fallbackStartTime).toFixed(2)}ms`);
      
      // Find the merchant by link ID
      const merchantLink = merchantLinks.find((link: any) => 
        link['Link ID'] === linkID || link.linkId === linkID || link.link_id === linkID
      );
      
      if (merchantLink) {
        const merchantName = merchantLink.Merchant || merchantLink.merchant;
        const totalTime = performance.now() - startTime;
        console.log(`✅ [TIMING] Found merchant "${merchantName}" via fallback in ${totalTime.toFixed(2)}ms total`);
        return merchantName;
      }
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
  console.log(`🚀 [TIMING] Starting dashboard data fetch for merchant: ${merchantName}`);
  
  try {
    // Try the new filtered endpoint first
    const fetchStartTime = performance.now();
    console.log('⚡ [TIMING] Attempting optimized single call...');
    
    const response = await fetch(`${BASE_URL}?linkId=${encodeURIComponent(linkId)}`);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch merchant data: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const parseEndTime = performance.now();
    
    const fetchEndTime = performance.now();
    console.log(`⚡ [TIMING] Single call attempt completed in: ${(fetchEndTime - fetchStartTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Response parsing took: ${(parseEndTime - parseStartTime).toFixed(2)}ms`);
    
    // Check if we got the new filtered response format
    if (data.merchant && data.group_data && data.group_mapping && !data.error) {
      const groupData = data.group_data[0]; // Should be one item for the specific merchant
      const groupMapping = data.group_mapping || [];
      const relevantTabs = data.relevant_tabs || {};

      console.log(`📊 [DATA] Found ${groupMapping.length} brands for merchant:`, groupMapping.map((b: any) => b.Brand));
      
      if (!groupData) {
        throw new Error(`No group data found for merchant: ${merchantName}`);
      }

      // Process the brand data from relevant_tabs
      const processingStartTime = performance.now();
      console.log('🔄 [TIMING] Processing brand data from response...');
      
      const brands = groupMapping.map((brandMapping: any) => ({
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

    // Fall back to the old method if new format not available
    console.log('⚠️ [DEBUG] New endpoint not available, using fallback method...');
    
    const fallbackStartTime = performance.now();
    
    // Fetch group data
    console.log('📊 [TIMING] Fetching group data...');
    const groupDataArray = await fetchGroupData();
    const groupData = groupDataArray.find((item: GroupData) => item.Merchant === merchantName);
    
    if (!groupData) {
      throw new Error(`No group data found for merchant: ${merchantName}`);
    }

    // Fetch group mapping to get brands
    console.log('🔗 [TIMING] Fetching group mapping...');
    const groupMapping = await fetchGroupMapping();
    const merchantBrands = groupMapping.filter((mapping: GroupMapping) => mapping.Merchant === merchantName);
    
    console.log(`📊 [DATA] Found ${merchantBrands.length} brands for merchant:`, merchantBrands.map(b => b.Brand));

    // Fetch brand data for each brand
    console.log('🏪 [TIMING] Fetching brand data...');
    const brandDataPromises = merchantBrands.map(async (brandMapping: GroupMapping) => {
      const brandData = await fetchBrandData(brandMapping.Brand);
      return {
        brandName: brandMapping.Brand,
        data: brandData
      };
    });

    const brands = await Promise.all(brandDataPromises);
    
    const fallbackEndTime = performance.now();
    console.log(`⏱️ [TIMING] Fallback data fetch took: ${(fallbackEndTime - fallbackStartTime).toFixed(2)}ms`);

    const overallEndTime = performance.now();
    console.log(`🎉 [TIMING] Complete dashboard data fetch finished in: ${(overallEndTime - overallStartTime).toFixed(2)}ms total`);
    
    return {
      merchantName,
      linkId,
      groupData,
      brands
    };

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
