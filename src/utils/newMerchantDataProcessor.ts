
import { MerchantLink, GroupData, GroupMapping, BrandData, MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { fetchGroupData, fetchGroupMapping, fetchBrandData } from '@/utils/googleSheetsApi';

export const findMerchantByLinkId = async (linkID: string): Promise<string> => {
  console.log('Looking for Link ID:', linkID);
  
  try {
    const response = await fetch(
      'https://script.google.com/macros/s/AKfycby0K6FPZ9dIdUUjRqKCvJWfRVw-QGGdpGVcETaRNv4_6fkFV3dhORPjHy42hLnB2i7d/exec?tab=merchant_links'
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch merchant links: ${response.status}`);
    }

    const merchantLinksResponse = await response.json();
    console.log('Raw merchant links response:', merchantLinksResponse);

    if (Array.isArray(merchantLinksResponse) && merchantLinksResponse.length > 0) {
      const merchantLinks = merchantLinksResponse as MerchantLink[];
      const matchingLink = merchantLinks.find(link => link['Link ID'] === linkID);
      
      if (matchingLink && matchingLink.Merchant) {
        const merchantName = matchingLink.Merchant;
        console.log('Found merchant via Link ID mapping:', merchantName);
        return merchantName;
      } else {
        console.log('No matching Link ID found in merchant_links data');
        throw new Error(`No merchant found for Link ID: "${linkID}"`);
      }
    }

    throw new Error('No merchant links data available or empty response');
  } catch (error) {
    console.error('Error fetching merchant links:', error);
    throw error;
  }
};

export const fetchMerchantDashboardData = async (merchantName: string, linkId: string): Promise<MerchantDashboardData> => {
  try {
    console.log('Fetching dashboard data for merchant:', merchantName);

    // Fetch group data
    const groupDataArray = await fetchGroupData();
    const merchantGroupData = groupDataArray.find(item => item.Merchant === merchantName);
    
    if (!merchantGroupData) {
      throw new Error(`No group data found for merchant: ${merchantName}`);
    }

    // Fetch group mapping to get associated brands
    const groupMapping = await fetchGroupMapping();
    const merchantBrands = groupMapping.filter(mapping => mapping.Merchant === merchantName);
    
    console.log('Found brands for merchant:', merchantBrands);

    // Fetch data for each brand
    const brandsData = [];
    for (const brandMapping of merchantBrands) {
      try {
        const brandData = await fetchBrandData(brandMapping.Brand);
        brandsData.push({
          brandName: brandMapping.Brand,
          data: brandData
        });
      } catch (error) {
        console.warn(`Failed to fetch data for brand ${brandMapping.Brand}:`, error);
        // Continue with other brands even if one fails
        brandsData.push({
          brandName: brandMapping.Brand,
          data: []
        });
      }
    }

    return {
      merchantName,
      linkId,
      groupData: merchantGroupData,
      brands: brandsData
    };
  } catch (error) {
    console.error('Error fetching merchant dashboard data:', error);
    throw error;
  }
};

export const calculateMerchantMetrics = (groupData: GroupData): CalculatedMerchantMetrics => {
  const percentLoanCompleted = (groupData.LoanCompleted / (groupData.LoanCompleted + groupData.LoanRemaining)) * 100;
  const netImpact = groupData.LoanCompleted + groupData.CostGoods + groupData.MissedRevenue;
  const loanROI = (netImpact / groupData.LoanCompleted) * 100;

  return {
    percentLoanCompleted,
    netImpact,
    loanROI
  };
};
