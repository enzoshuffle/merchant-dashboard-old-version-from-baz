
import { MerchantLink, GroupData, GroupMapping, BrandData, MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { fetchGroupData, fetchGroupMapping, fetchBrandData } from '@/utils/googleSheetsApi';

export const findMerchantByLinkId = async (linkID: string): Promise<string> => {
  const startTime = performance.now();
  console.log('🔍 [TIMING] Starting merchant lookup for Link ID:', linkID);
  
  try {
    const fetchStartTime = performance.now();
    const response = await fetch(
      'https://script.google.com/macros/s/AKfycby0K6FPZ9dIdUUjRqKCvJWfRVw-QGGdpGVcETaRNv4_6fkFV3dhORPjHy42hLnB2i7d/exec?tab=merchant_links'
    );
    const fetchEndTime = performance.now();
    console.log(`⏱️ [TIMING] Merchant links fetch took: ${(fetchEndTime - fetchStartTime).toFixed(2)}ms`);

    if (!response.ok) {
      throw new Error(`Failed to fetch merchant links: ${response.status}`);
    }

    const parseStartTime = performance.now();
    const merchantLinksResponse = await response.json();
    const parseEndTime = performance.now();
    console.log(`⏱️ [TIMING] Response parsing took: ${(parseEndTime - parseStartTime).toFixed(2)}ms`);
    
    console.log('📊 [DATA] Raw merchant links response length:', Array.isArray(merchantLinksResponse) ? merchantLinksResponse.length : 'Not array');

    if (Array.isArray(merchantLinksResponse) && merchantLinksResponse.length > 0) {
      const searchStartTime = performance.now();
      const merchantLinks = merchantLinksResponse as MerchantLink[];
      const matchingLink = merchantLinks.find(link => link['Link ID'] === linkID);
      const searchEndTime = performance.now();
      console.log(`⏱️ [TIMING] Link search took: ${(searchEndTime - searchStartTime).toFixed(2)}ms`);
      
      if (matchingLink && matchingLink.Merchant) {
        const merchantName = matchingLink.Merchant;
        const totalTime = performance.now() - startTime;
        console.log(`✅ [TIMING] Found merchant "${merchantName}" in ${totalTime.toFixed(2)}ms total`);
        return merchantName;
      } else {
        console.log('❌ [ERROR] No matching Link ID found in merchant_links data');
        throw new Error(`No merchant found for Link ID: "${linkID}"`);
      }
    }

    throw new Error('No merchant links data available or empty response');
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
    // Fetch group data
    const groupDataStartTime = performance.now();
    console.log('📊 [TIMING] Fetching group data...');
    const groupDataArray = await fetchGroupData();
    const groupDataEndTime = performance.now();
    console.log(`⏱️ [TIMING] Group data fetch took: ${(groupDataEndTime - groupDataStartTime).toFixed(2)}ms`);
    
    const groupSearchStartTime = performance.now();
    const merchantGroupData = groupDataArray.find(item => item.Merchant === merchantName);
    const groupSearchEndTime = performance.now();
    console.log(`⏱️ [TIMING] Group data search took: ${(groupSearchEndTime - groupSearchStartTime).toFixed(2)}ms`);
    
    if (!merchantGroupData) {
      throw new Error(`No group data found for merchant: ${merchantName}`);
    }

    // Fetch group mapping to get associated brands
    const mappingStartTime = performance.now();
    console.log('🔗 [TIMING] Fetching group mapping...');
    const groupMapping = await fetchGroupMapping();
    const mappingEndTime = performance.now();
    console.log(`⏱️ [TIMING] Group mapping fetch took: ${(mappingEndTime - mappingStartTime).toFixed(2)}ms`);
    
    const brandSearchStartTime = performance.now();
    const merchantBrands = groupMapping.filter(mapping => mapping.Merchant === merchantName);
    const brandSearchEndTime = performance.now();
    console.log(`⏱️ [TIMING] Brand search took: ${(brandSearchEndTime - brandSearchStartTime).toFixed(2)}ms`);
    console.log(`📊 [DATA] Found ${merchantBrands.length} brands for merchant:`, merchantBrands.map(b => b.Brand));

    // Fetch data for each brand in parallel for better performance
    const brandsDataStartTime = performance.now();
    console.log('🏪 [TIMING] Starting parallel brand data fetches...');
    
    const brandPromises = merchantBrands.map(async (brandMapping) => {
      const brandStartTime = performance.now();
      try {
        console.log(`🔄 [TIMING] Fetching data for brand: ${brandMapping.Brand}`);
        const brandData = await fetchBrandData(brandMapping.Brand);
        const brandEndTime = performance.now();
        console.log(`✅ [TIMING] Brand "${brandMapping.Brand}" fetch took: ${(brandEndTime - brandStartTime).toFixed(2)}ms`);
        return {
          brandName: brandMapping.Brand,
          data: brandData
        };
      } catch (error) {
        const brandEndTime = performance.now();
        console.warn(`❌ [TIMING] Brand "${brandMapping.Brand}" fetch failed after ${(brandEndTime - brandStartTime).toFixed(2)}ms:`, error);
        return {
          brandName: brandMapping.Brand,
          data: []
        };
      }
    });

    const brandsData = await Promise.all(brandPromises);
    const brandsDataEndTime = performance.now();
    console.log(`⏱️ [TIMING] All brand data fetches completed in: ${(brandsDataEndTime - brandsDataStartTime).toFixed(2)}ms`);

    const overallEndTime = performance.now();
    console.log(`🎉 [TIMING] Dashboard data fetch completed in: ${(overallEndTime - overallStartTime).toFixed(2)}ms total`);
    
    return {
      merchantName,
      linkId,
      groupData: merchantGroupData,
      brands: brandsData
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
