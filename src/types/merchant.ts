
export interface Transaction {
  id: string;
  accountId: string;
  name: string;
  amount: number;
  discount: number;
  transactionInformation: string;
  creditDebitIndicator: 'Debit' | 'Credit';
  createdAt: string;
  cityId: string;
  date: string;
  time: string;
  weekNumber: number;
  merchantId: string;
  location: string;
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
  BrandCount: number;
  BrandDetails: string;
}

export interface GroupMapping {
  Merchant: string;
  Brand: string;
}

// New types for GoCardless integration
export interface DirectDebitEntity {
  gocardlessEntity: string;
  entity: string;
}

export interface EntityMapping {
  displayName: string;
  dashboardMerchant: string;
  groupName?: string;
  directDebitEntities: DirectDebitEntity[];
}

export interface GoCardlessPayment {
  id: string;
  created_at: string;
  charge_date: string;
  amount: number;
  description: string;
  currency: string;
  status: 'submitted' | 'failed' | 'paid_out' | 'confirmed' | 'cancelled';
  amount_refunded: number;
  reference: string;
  transaction_fee: number;
  payout_date?: string;
  app_fee: number;
  funds_settlement: string;
  'links.mandate': string;
  'links.creditor': string;
  'links.customer': string;
  'links.payout'?: string;
  'links.subscription'?: string;
  'customers.id': string;
  'customers.created_at': string;
  'customers.email': string;
  'customers.given_name': string;
  'customers.family_name': string;
  'customers.company_name': string;
  'customers.address_line1': string;
  'customers.address_line2': string;
  'customers.address_line3': string;
  'customers.city': string;
  'customers.region': string;
  'customers.postal_code': string;
  'customers.country_code': string;
  'customers.language': string;
  'customers.swedish_identity_number': string;
  'customers.active_mandates': boolean;
  transaction_fee_tax: number;
  source: string;
}

export interface WeeklyPaymentData {
  weekStart: string;
  weekNumber: number;
  totalAmount: number;
  status: string;
  chargeDate: string;
  rewardMeals: number; // Amount from transactions for the previous week
  payments?: GoCardlessPayment[]; // Individual payment details for reconciliation
}

export interface GoCardlessStatusMapping {
  submitted: string;
  failed: string;
  paid_out: string;
  confirmed: string;
  cancelled: string;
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

export interface RewardMealMetrics {
  brandName: string;
  totalTransactions: number;
  totalAmount: number;
  totalDiscount: number;
  averageTransactionValue: number;
  uniqueCustomers: number;
  transactionsThisWeek: number;
  amountThisWeek: number;
  transactionsLastWeek: number;
  amountLastWeek: number;
  weekOverWeekChange: number;
}

export interface BrandRewardMeals {
  brandName: string;
  metrics: RewardMealMetrics;
  recentTransactions: Transaction[];
}
