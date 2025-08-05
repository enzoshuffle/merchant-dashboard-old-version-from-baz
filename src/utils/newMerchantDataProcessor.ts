import { MerchantLink, GroupData, GroupMapping, BrandData, MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { fetchMerchantData, fetchGroupData, fetchBrandData, fetchBrandNamesFromGroupTotals } from './csvDataService';

// Feature flag to switch between CSV and Google Sheets
const USE_CSV = import.meta.env.VITE_USE_CSV_DATA === 'true' || true; // Default to CSV

// Google Sheets fallback URL (kept for feature flag fallback)
const BASE_URL = 'https://script.google.com/macros/s/AKfycbyY5a7dAiimnBP2-11oVzQ4Qk0awQZIDVDaDzxIhjKMBM5PbZL1XyVkV3Hwts-GElCA/exec';

export const findMerchantByLinkId = async (linkID: string): Promise<string> => {
  const startTime = performance.now();
  console.log('🔍 [TIMING] Starting merchant lookup for Link ID:', linkID);
  console.log('🚩 [FEATURE FLAG] Using CSV data:', USE_CSV);
  
  try {
    if (USE_CSV) {
      // Use CSV service
      console.log('📡 [CSV] Fetching merchant data from CSV...');
      const merchantData = await fetchMerchantData();
      
      // Robust merchant lookup that handles URL encoding variations
      let merchant = merchantData.find((item: any) => item['Link ID'] === linkID);
      
      // If exact match fails, try with URL decoding (in case the linkID was double-encoded)
      if (!merchant) {
        const decodedLinkID = decodeURIComponent(linkID);
        if (decodedLinkID !== linkID) {
          console.log(`🔍 [DEBUG] Trying decoded Link ID: "${decodedLinkID}"`);
          merchant = merchantData.find((item: any) => item['Link ID'] === decodedLinkID);
        }
      }
      
      // If still no match, try with URL encoding (in case the CSV has encoded values)
      if (!merchant) {
        const encodedLinkID = encodeURIComponent(linkID);
        if (encodedLinkID !== linkID) {
          console.log(`🔍 [DEBUG] Trying encoded Link ID: "${encodedLinkID}"`);
          merchant = merchantData.find((item: any) => item['Link ID'] === encodedLinkID);
        }
      }
      
      // If still no match, try trimming whitespace
      if (!merchant) {
        const trimmedLinkID = linkID.trim();
        if (trimmedLinkID !== linkID) {
          console.log(`🔍 [DEBUG] Trying trimmed Link ID: "${trimmedLinkID}"`);
          merchant = merchantData.find((item: any) => item['Link ID'] === trimmedLinkID);
        }
      }
      
      if (merchant && merchant.Merchant) {
        const totalTime = performance.now() - startTime;
        console.log(`✅ [CSV] Successfully found merchant: "${merchant.Merchant}"`);
        console.log(`✅ [TIMING] CSV merchant lookup took: ${totalTime.toFixed(2)}ms total`);
        return merchant.Merchant;
      } else {
        // Provide helpful debugging information when merchant is not found
        console.log(`❌ [DEBUG] Merchant not found for Link ID: "${linkID}"`);
        console.log(`❌ [DEBUG] Available Link IDs in CSV:`);
        merchantData.slice(0, 10).forEach((item, index) => {
          console.log(`  ${index}: "${item['Link ID']}"`);
        });
        if (merchantData.length > 10) {
          console.log(`  ... and ${merchantData.length - 10} more`);
        }
        throw new Error(`Merchant not found for Link ID: ${linkID}`);
      }
    } else {
      // Fallback to Google Sheets API
      console.log('🔗 [GOOGLE SHEETS] Using Google Sheets API fallback...');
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
      
      // Enhanced debugging for script response
      console.log('🔍 [DEBUG] Raw response:', data);
      console.log('🔍 [DEBUG] Response type:', typeof data);
      console.log('🔍 [DEBUG] Response keys:', Object.keys(data || {}));
      console.log('🔍 [DEBUG] Has error:', !!data.error);
      console.log('🔍 [DEBUG] Has merchant:', !!data.merchant);
      console.log('🔍 [DEBUG] Merchant value:', data.merchant);
      
      // NEW: More detailed debugging for script issues
      if (data.error) {
        console.log('🔍 [DEBUG] Script error details:', data.error);
        console.log('🔍 [DEBUG] Available sheets:', data.availableSheets);
        
        // Check if it's falling back to tab-based mode
        if (data.error.includes('Sheet "data" not found')) {
          console.log('🔍 [DEBUG] ⚠️ Script is falling back to tab-based mode!');
          console.log('🔍 [DEBUG] This means the filtering logic failed silently');
          console.log('🔍 [DEBUG] Let\'s test the script with debug info...');
          
          // Try to get debug information from the script
          try {
            console.log('🔍 [DEBUG] Attempting to get debug info from script...');
            const debugResponse = await fetch(`${BASE_URL}?debug=true&linkId=${encodeURIComponent(linkID)}`);
            const debugData = await debugResponse.json();
            console.log('🔍 [DEBUG] Debug response from script:', debugData);
          } catch (debugError) {
            console.log('🔍 [DEBUG] Could not get debug info:', debugError);
          }
          
          // Enhanced error message for debugging
          throw new Error(`Google Apps Script filtering failed for linkId: "${linkID}".

Possible issues in your Google Apps Script:
1. The linkId parameter "${linkID}" might not be reaching the script properly
2. The merchant lookup logic might have an error in the find() method
3. String comparison issue - check for extra spaces, case sensitivity, or encoding

Please check your Google Apps Script console logs for errors.

Also try manually testing your script by visiting:
${BASE_URL}?linkId=${encodeURIComponent(linkID)}

Expected response should be:
{
  "merchant": "MerchantA",
  "group_data": [...],
  "group_mapping": [...],
  "relevant_tabs": {...}
}`);
        }
      }
      
      // Check if we got an error from the script
      if (data.error) {
        console.error('❌ [DEBUG] Script returned error:', data.error);
        console.log('📋 [DEBUG] Available sheets:', data.availableSheets);
        
        // Provide specific guidance for column name issues
        if (data.error.includes("Merchant not found")) {
          throw new Error(`Column name mismatch detected! Your Google Apps Script expects:
- "merchant" (lowercase) column in merchant_links, group_data, and group_mapping sheets
- But your sheet has "Merchant" (uppercase)

Please update your script to use the correct column names:
- Change "merchant" to "Merchant" 
- Change "Brand" to "Brand" (check case)
- Verify "Link ID" matches exactly

Link ID searched: ${linkID}`);
        }
        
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
    }

  } catch (error) {
    const totalTime = performance.now() - startTime;
    console.error(`❌ [TIMING] Merchant lookup failed after ${totalTime.toFixed(2)}ms:`, error);
    throw error;
  }
};

export const fetchMerchantDashboardData = async (merchantName: string, linkId: string): Promise<MerchantDashboardData> => {
  const overallStartTime = performance.now();
  console.log(`🚀 [TIMING] Starting dashboard data fetch for merchant: ${merchantName}`);
  console.log('🚩 [FEATURE FLAG] Using CSV data:', USE_CSV);
  
  try {
    if (USE_CSV) {
      // Use CSV service
      console.log('📡 [CSV] Fetching dashboard data from CSV files...');
      
      // Fetch all required data in parallel
      const [merchantData, groupData] = await Promise.all([
        fetchMerchantData(),
        fetchGroupData()
      ]);
      
      // Find the specific merchant's data
      const merchant = merchantData.find((item: any) => item['Link ID'] === linkId);
      if (!merchant) {
        throw new Error(`Merchant not found for Link ID: ${linkId}`);
      }
      
      // Find group data for this merchant
      const merchantGroupData = groupData.find((item: any) => item.Merchant === merchant.Merchant);
      if (!merchantGroupData) {
        throw new Error(`Group data not found for merchant: ${merchant.Merchant}`);
      }
      
      // Get brand names from group totals (using normalized names)
      const brandNames = await fetchBrandNamesFromGroupTotals(merchant.Merchant);
      
      // Fetch brand data for each brand
      const brands = await Promise.all(
        brandNames.map(async (brandName: string) => {
          const brandData = await fetchBrandData(brandName);
          // Convert normalized name to display format (e.g., "affleck__brown" -> "Affleck Brown")
          const displayName = brandName
            .split('_')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
          return {
            brandName: displayName,
            data: brandData
          };
        })
      );
      
      const overallEndTime = performance.now();
      console.log(`🎉 [TIMING] CSV dashboard data fetch completed in: ${(overallEndTime - overallStartTime).toFixed(2)}ms total`);
      
      return {
        merchantName: merchant.Merchant,
        linkId,
        groupData: merchantGroupData,
        brands
      };
      
    } else {
      // Fallback to Google Sheets API
      console.log('🔗 [GOOGLE SHEETS] Using Google Sheets API fallback...');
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
      
      // Enhanced debugging for dashboard response
      console.log('🔍 [DEBUG] Dashboard response keys:', Object.keys(data || {}));
      console.log('🔍 [DEBUG] Group data length:', data.group_data?.length);
      console.log('🔍 [DEBUG] Group mapping length:', data.group_mapping?.length);
      console.log('🔍 [DEBUG] Relevant tabs keys:', Object.keys(data.relevant_tabs || {}));
      
      if (data.group_data?.length > 0) {
        console.log('🔍 [DEBUG] First group data item keys:', Object.keys(data.group_data[0] || {}));
        console.log('🔍 [DEBUG] First group data item:', data.group_data[0]);
      }
      
      if (data.group_mapping?.length > 0) {
        console.log('🔍 [DEBUG] First group mapping item keys:', Object.keys(data.group_mapping[0] || {}));
        console.log('🔍 [DEBUG] First group mapping item:', data.group_mapping[0]);
      }
      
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
    }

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
  
  // Use the pre-calculated NetCost from our CSV instead of recalculating incorrectly
  const netImpact = groupData.NetCost;
  
  // Use the pre-calculated GroupROI from our CSV (convert from decimal to percentage)
  const loanROI = groupData.GroupROI * 100;

  const endTime = performance.now();
  console.log(`⏱️ [TIMING] Metrics calculation took: ${(endTime - startTime).toFixed(2)}ms`);
  console.log(`📊 [DATA] Using pre-calculated values - NetCost: £${netImpact.toFixed(2)}, GroupROI: ${loanROI.toFixed(1)}%`);

  return {
    percentLoanCompleted,
    netImpact,
    loanROI
  };
};
