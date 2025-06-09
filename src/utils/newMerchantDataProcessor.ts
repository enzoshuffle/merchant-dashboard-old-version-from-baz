import { MerchantLink, GroupData, GroupMapping, BrandData, MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { fetchMerchantData, fetchGroupData, fetchGroupMapping, fetchBrandData } from './googleSheetsApi';

const BASE_URL = 'https://script.google.com/macros/s/AKfycby0K6FPZ9dIdUUjRqKCvJWfRVw-QGGdpGVcETaRNv4_6fkFV3dhORPjHy42hLnB2i7d/exec';

export const findMerchantByLinkId = async (linkID: string): Promise<string> => {
  const startTime = performance.now();
  console.log('🔍 [TIMING] Starting merchant lookup for Link ID:', linkID);
  
  try {
    // Use the new filtered endpoint
    const fetchStartTime = performance.now();
    console.log('🔗 [DEBUG] Calling filtered endpoint with URL:', `${BASE_URL}?linkId=${encodeURIComponent(linkID)}`);
    
    const response = await fetch(`${BASE_URL}?linkId=${encodeURIComponent(linkID)}`);
    const fetchEndTime = performance.now();
    console.log(`⏱️ [TIMING] Filtered merchant data fetch took: ${(fetchEndTime - fetchStartTime).toFixed(2)}ms`);

    if (!response.ok) {
      console.error('❌ [DEBUG] HTTP Error:', response.status, response.statusText);
      throw new Error(`Failed to fetch merchant data: ${response.status} ${response.statusText}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const parseEndTime = performance.now();
    console.log(`⏱️ [TIMING] Response parsing took: ${(parseEndTime - parseStartTime).toFixed(2)}ms`);
    
    // Debug: Log the complete response
    console.log('🔍 [DEBUG] Complete API response:', JSON.stringify(data, null, 2));
    
    // Check if we got an error from the script
    if (data.error) {
      console.error('❌ [DEBUG] Script returned error:', data.error);
      console.log('📋 [DEBUG] Available sheets:', data.availableSheets);
      throw new Error(`Google Apps Script Error: ${data.error}. Available sheets: ${data.availableSheets?.join(', ')}`);
    }

    // Check if we got the expected filtered response format
    if (data.merchant && !data.error) {
      const totalTime = performance.now() - startTime;
      console.log(`✅ [DEBUG] Successfully found merchant: "${data.merchant}"`);
      console.log(`✅ [TIMING] Found merchant "${data.merchant}" in ${totalTime.toFixed(2)}ms total`);
      return data.merchant;
    }

    // If we get here, the response format is unexpected
    console.error('❌ [DEBUG] Unexpected response format. Expected {merchant: string} but got:', data);
    throw new Error(`Unexpected response format from Google Apps Script. Expected merchant data but got: ${JSON.stringify(data)}`);

  } catch (error) {
    const totalTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Merchant lookup failed after ${totalTime.toFixed(2)}ms:`, error);
    
    // Provide more specific error message
    if (error instanceof Error) {
      if (error.message.includes('Sheet "data" not found')) {
        throw new Error(`Google Apps Script is trying to access a "data" sheet that doesn't exist. Please check your script configuration. Link ID: ${linkID}`);
      }
    }
    
    throw error;
  }
};

export const fetchMerchantDashboardData = async (merchantName: string, linkId: string): Promise<MerchantDashboardData> => {
  const overallStartTime = performance.now();
  console.log(`🚀 [TIMING] Starting dashboard data fetch for merchant: ${merchantName}`);
  
  try {
    // Use the new filtered endpoint
    const fetchStartTime = performance.now();
    console.log('⚡ [TIMING] Attempting optimized single call...');
    console.log('🔗 [DEBUG] Calling filtered endpoint with URL:', `${BASE_URL}?linkId=${encodeURIComponent(linkId)}`);
    
    const response = await fetch(`${BASE_URL}?linkId=${encodeURIComponent(linkId)}`);
    
    if (!response.ok) {
      console.error('❌ [DEBUG] HTTP Error:', response.status, response.statusText);
      throw new Error(`Failed to fetch merchant data: ${response.status} ${response.statusText}`);
    }

    const parseStartTime = performance.now();
    const data = await response.json();
    const parseEndTime = performance.now();
    
    const fetchEndTime = performance.now();
    console.log(`⚡ [TIMING] Single call attempt completed in: ${(fetchEndTime - fetchStartTime).toFixed(2)}ms`);
    console.log(`⏱️ [TIMING] Response parsing took: ${(parseEndTime - parseStartTime).toFixed(2)}ms`);
    
    // Debug: Log the complete response
    console.log('🔍 [DEBUG] Complete dashboard API response:', JSON.stringify(data, null, 2));
    
    // Check for errors first
    if (data.error) {
      console.error('❌ [DEBUG] Script returned error:', data.error);
      console.log('📋 [DEBUG] Available sheets:', data.availableSheets);
      throw new Error(`Google Apps Script Error: ${data.error}. Available sheets: ${data.availableSheets?.join(', ')}`);
    }
    
    // Check if we got the new filtered response format
    if (data.merchant && data.group_data && data.group_mapping) {
      console.log('✅ [DEBUG] Got expected filtered response format');
      
      const groupData = data.group_data[0]; // Should be one item for the specific merchant
      const groupMapping = data.group_mapping || [];
      const relevantTabs = data.relevant_tabs || {};

      console.log(`📊 [DATA] Found ${groupMapping.length} brands for merchant:`, groupMapping.map((b: any) => b.Brand));
      console.log('📊 [DATA] Group data:', groupData);
      console.log('📊 [DATA] Relevant tabs keys:', Object.keys(relevantTabs));
      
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

    // If we get here, the response format is unexpected
    console.error('❌ [DEBUG] Unexpected response format for dashboard data:', data);
    throw new Error(`Unexpected response format from Google Apps Script. Expected {merchant, group_data, group_mapping} but got: ${JSON.stringify(data)}`);

  } catch (error) {
    const overallEndTime = performance.now();
    console.error(`❌ [TIMING] Dashboard data fetch failed after ${(overallEndTime - overallStartTime).toFixed(2)}ms:`, error);
    
    // Provide more specific error message
    if (error instanceof Error) {
      if (error.message.includes('Sheet "data" not found')) {
        throw new Error(`Google Apps Script is trying to access a "data" sheet that doesn't exist. Please check your script configuration for linkId: ${linkId}`);
      }
    }
    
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
