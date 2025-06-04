
import { ApiDataItem, Transaction, MerchantInfo } from '@/types/merchant';

export const findMerchantByLinkId = (data: ApiDataItem[], linkID: string): string => {
  // Extract unique merchant names from the data
  const uniqueMerchants = [...new Set(data.map((item) => item.Merchant))];
  console.log('Available merchants:', uniqueMerchants);

  // Try to match the linkID with merchant names (case-insensitive)
  const merchantName = uniqueMerchants.find(
    (merchant) => merchant.toLowerCase() === linkID.toLowerCase()
  );

  if (!merchantName) {
    throw new Error(`No merchant found for Link ID: "${linkID}". Available merchants: ${uniqueMerchants.join(', ')}`);
  }

  console.log('Found merchant:', merchantName);
  return merchantName;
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
