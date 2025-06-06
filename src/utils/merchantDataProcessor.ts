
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

    const merchantLinks: MerchantLink[] = await response.json();
    console.log('Raw merchant links response:', merchantLinks);
    console.log('Number of merchant links:', merchantLinks?.length || 0);

    // Log the actual structure of the first few items to understand the data format
    if (merchantLinks && Array.isArray(merchantLinks) && merchantLinks.length > 0) {
      console.log('First merchant link object:', merchantLinks[0]);
      console.log('Keys in first object:', Object.keys(merchantLinks[0]));
      
      // Check all possible key variations
      merchantLinks.slice(0, 3).forEach((link, index) => {
        console.log(`Link ${index}:`, {
          'Link ID': link['Link ID'],
          'Link_ID': link['Link_ID'],
          'linkId': link['linkId'],
          'linkID': link['linkID'],
          'Merchant': link['Merchant'],
          'merchant': link['merchant'],
          allKeys: Object.keys(link)
        });
      });
    }

    if (!merchantLinks || !Array.isArray(merchantLinks) || merchantLinks.length === 0) {
      console.warn('No merchant links data available, falling back to direct matching');
      throw new Error('No merchant links data available');
    }

    // Try different possible key names for Link ID
    const possibleLinkIdKeys = ['Link ID', 'Link_ID', 'linkId', 'linkID', 'link_id'];
    const possibleMerchantKeys = ['Merchant', 'merchant', 'name', 'Name'];

    let matchingLink = null;
    let usedLinkIdKey = '';
    let usedMerchantKey = '';

    // Try each possible key combination
    for (const linkIdKey of possibleLinkIdKeys) {
      for (const merchantKey of possibleMerchantKeys) {
        matchingLink = merchantLinks.find((link) => {
          const linkValue = link[linkIdKey];
          console.log(`Checking ${linkIdKey}: "${linkValue}" against target: "${linkID}"`);
          return linkValue === linkID;
        });
        
        if (matchingLink) {
          usedLinkIdKey = linkIdKey;
          usedMerchantKey = merchantKey;
          break;
        }
      }
      if (matchingLink) break;
    }

    console.log('Matching link found:', matchingLink);
    console.log('Used Link ID key:', usedLinkIdKey);
    console.log('Used Merchant key:', usedMerchantKey);

    if (!matchingLink) {
      // Log all available Link IDs for debugging with all possible key names
      const allAvailableIds = [];
      for (const linkIdKey of possibleLinkIdKeys) {
        const ids = merchantLinks.map(link => link[linkIdKey]).filter(Boolean);
        if (ids.length > 0) {
          allAvailableIds.push(`${linkIdKey}: [${ids.join(', ')}]`);
        }
      }
      console.log('All available Link IDs by key:', allAvailableIds);
      
      console.log('No matching link found in merchant_links tab, trying fallback...');
      // Fallback: try to match linkID directly with merchant names in the main data
      const uniqueMerchants = [...new Set(data.map((item) => item.Merchant))];
      console.log('Available merchants for fallback:', uniqueMerchants);

      const merchantName = uniqueMerchants.find(
        (merchant) => merchant.toLowerCase() === linkID.toLowerCase()
      );

      if (!merchantName) {
        throw new Error(`No merchant found for Link ID: "${linkID}". Available Link IDs: ${allAvailableIds.join('; ')}. Available merchants: ${uniqueMerchants.join(', ')}`);
      }

      console.log('Found merchant via fallback:', merchantName);
      return merchantName;
    }

    const merchantName = matchingLink[usedMerchantKey];
    console.log('Found merchant via Link ID mapping:', merchantName);
    return merchantName;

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
