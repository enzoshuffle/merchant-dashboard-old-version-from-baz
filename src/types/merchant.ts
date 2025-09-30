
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

// New type definitions for the restructured dashboard
export interface GroupData {
  Merchant: string;
  LoanCompleted: number;
  LoanRemaining: number;
  Preapproved: string;
  PreapprovedLoan: number;
  CostGoods: number;
  MissedRevenue: number;
  NetCost: number;
  GroupROI: number;
  TotalSpend: number;
  CappedSpend: number;
  BrandCount: number;
  BrandDetails: string;
}

export interface GroupMapping {
  Merchant: string;
  Brand: string;
}

export interface BrandData {
  [key: string]: any; // Raw monthly data with flexible structure
}

export interface MerchantDashboardData {
  merchantName: string;
  linkId: string;
  groupData: GroupData;
  brands: {
    brandName: string;
    data: BrandData[];
  }[];
}

export interface CalculatedMerchantMetrics {
  percentLoanCompleted: number;
  netImpact: number;
  loanROI: number;
}
