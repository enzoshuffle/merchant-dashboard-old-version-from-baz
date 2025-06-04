
export interface Transaction {
  Date: string;
  Amount: string;
  Description: string;
  Merchant: string;
  [key: string]: any;
}

export interface MerchantLink {
  'Link ID': string;
  Merchant: string;
  [key: string]: any;
}

export interface MerchantInfo {
  name: string;
  linkId: string;
  totalTransactions: number;
  fiveMonthShuffleSpend: number;
  totalCost: number;
}

export interface ApiDataItem {
  Merchant: string;
  Time: string;
  Impact: number;
  CostGoods: number;
  MissedRevenue: number;
  PercentExisting: number;
  PercentNew: number;
  PercentReactive: number;
  NumberVisiting: number;
  NumberNew: number;
  NumberReactive: number;
  ValueVisiting: number;
  ValueNew: number;
  ValueReactive: number;
}
