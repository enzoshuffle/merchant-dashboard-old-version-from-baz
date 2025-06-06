
import { ApiDataItem, Transaction, MerchantInfo, MerchantLink } from '@/types/merchant';

export const findMerchantByLinkId = async (data: ApiDataItem[], linkID: string): Promise<string> => {
  console.log('Looking for Link ID:', linkID);
  
  try {
    // Fetch merchant links data from Google Sheets
    console.log('Attempting to fetch merchant links from Google Sheets...');
    const response = await fetch(
      'https://script.googleusercontent.com/a/macros/shuffle.finance/echo?user_content_key=AehSKLhCvm5dH7EuoZxLs9WUtYljqlAMCi1DJxoECnnR66MjEmjhlmW9IA7HcOsxHvQZpK1ZYjMUvNcKlMzkJ8NwuuKJEXbqF8FaCE2Mo-dinnHxsyzV1FVvrYWOWtzS5tKGEQXyfED-uyCwW-hGICyk85R9wyyWNVFrn9J0GZfHLMav7xpNw6a2OtQvkH_E6_3NMf6wdXdVkX_I7jofF6Q5FezeruuzdckiFmbewMoFDk2-WFYCLo-2mVNlNeBK6qNvboLLfpPE-FCGCvL3es2CTWii0m-k2uR-JeoQf4rHMipbE_CqYc-WYOZaV3_ktA&lib=MR7Kc_td7vgARHklAwC7OQjcvJKTt5_5m&tab=merchant_links'
    );

    console.log('Merchant links response status:', response.status);
    console.log('Merchant links response ok:', response.ok);

    if (!response.ok) {
      throw new Error(`Failed to fetch merchant links: ${response.status}`);
    }

    const merchantLinksResponse = await response.json();
    console.log('Raw merchant links response:', merchantLinksResponse);

    // Check if we got an error response from the Google Apps Script
    if (merchantLinksResponse && typeof merchantLinksResponse === 'object' && 'error' in merchantLinksResponse) {
      console.error('Google Apps Script error:', merchantLinksResponse.error);
      throw new Error(`Google Sheets error: ${merchantLinksResponse.error}`);
    }

    // Check if this looks like the main data instead of merchant_links data
    if (Array.isArray(merchantLinksResponse) && merchantLinksResponse.length > 0) {
      const firstItem = merchantLinksResponse[0];
      const keys = Object.keys(firstItem);
      console.log('Keys in first object:', keys);
      
      // Check if this looks like main data (has Time, Impact, etc.) instead of merchant_links data
      if (keys.includes('Time') && keys.includes('Impact') && !keys.includes('Link ID')) {
        console.error('Received main data instead of merchant_links data. Available keys:', keys);
        throw new Error('Google Apps Script returned main data instead of merchant_links tab. Please check that the merchant_links tab exists and the script is properly deployed.');
      }

      // Now check if we have the expected merchant_links structure
      if (keys.includes('Link ID') && keys.includes('Merchant')) {
        const merchantLinks = merchantLinksResponse as MerchantLink[];
        console.log('Number of merchant links:', merchantLinks.length);
        console.log('First merchant link object:', merchantLinks[0]);

        // Look for the Link ID in the "Link ID" column
        const matchingLink = merchantLinks.find(link => link['Link ID'] === linkID);
        
        if (matchingLink && matchingLink.Merchant) {
          const merchantName = matchingLink.Merchant;
          console.log('Found merchant via Link ID mapping:', merchantName);
          return merchantName;
        } else {
          console.log('No matching Link ID found in merchant_links data');
          console.log('Available Link IDs:', merchantLinks.map(link => link['Link ID']).filter(Boolean));
          throw new Error(`No merchant found for Link ID: "${linkID}". Available Link IDs: ${merchantLinks.map(link => link['Link ID']).filter(Boolean).join(', ')}`);
        }
      } else {
        throw new Error(`merchant_links data missing expected columns. Found columns: ${keys.join(', ')}. Expected: Link ID, Merchant`);
      }
    }

    throw new Error('No merchant links data available or empty response');

  } catch (error) {
    console.error('Error fetching merchant links, falling back to direct matching:', error);
    
    // Fallback to the old behavior if merchant_links tab is not available
    const uniqueMerchants = [...new Set(data.map((item) => item.Merchant))];
    console.log('Available merchants in fallback:', uniqueMerchants);

    const merchantName = uniqueMerchants.find(
      (merchant) => merchant.toLowerCase() === linkID.toLowerCase()
    );

    if (!merchantName) {
      throw new Error(`No merchant found for Link ID: "${linkID}". Available merchants: ${uniqueMerchants.join(', ')}`);
    }

    console.log('Found merchant via fallback:', merchantName);
    return merchantName;
  }
};

export const convertToTransactions = (data: ApiDataItem[], merchantName: string): Transaction[] => {
  // Filter data by merchant and convert to transaction format
  const merchantData = data.filter((item) => item.Merchant === merchantName);
  
  // Convert analytics data to transaction format
  const convertedTransactions: Transaction[] = merchantData.map((item, index) => ({
    Date: item.Time,
    Amount: Math.abs(item.Impact).toString(), // Use Impact as transaction amount
    Description: `Analytics Record ${index + 1}`,
    Merchant: item.Merchant,
    // Keep original data for potential future use
    Impact: item.Impact,
    CostGoods: item.CostGoods,
    MissedRevenue: item.MissedRevenue,
    PercentExisting: item.PercentExisting,
    PercentNew: item.PercentNew,
    PercentReactive: item.PercentReactive,
    NumberVisiting: item.NumberVisiting,
    NumberNew: item.NumberNew,
    NumberReactive: item.NumberReactive,
    ValueVisiting: item.ValueVisiting,
    ValueNew: item.ValueNew,
    ValueReactive: item.ValueReactive
  }));

  console.log('Converted transactions:', convertedTransactions);
  return convertedTransactions;
};

export const calculateMerchantInfo = (
  merchantName: string,
  linkID: string,
  transactions: Transaction[],
  rawData: ApiDataItem[]
): MerchantInfo => {
  // Calculate 5-month shuffle spend (sum of ValueVisiting + ValueNew + ValueReactive across all data)
  const merchantRawData = rawData.filter(item => item.Merchant === merchantName);
  const fiveMonthShuffleSpend = merchantRawData.reduce(
    (sum, item) => sum + (item.ValueVisiting + item.ValueNew + item.ValueReactive),
    0
  );

  // Calculate total cost using Impact values
  const totalCost = merchantRawData.reduce(
    (sum, item) => sum + item.Impact,
    0
  );

  return {
    name: merchantName,
    linkId: linkID,
    totalTransactions: transactions.length,
    fiveMonthShuffleSpend: fiveMonthShuffleSpend,
    totalCost: totalCost
  };
};
