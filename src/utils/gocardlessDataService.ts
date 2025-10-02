import { GoCardlessPayment, EntityMapping, WeeklyPaymentData, GoCardlessStatusMapping } from '@/types/merchant';
import { fetchTransactionData, calculateWeeklyRewardMeals, WeeklyRewardMeals } from './rewardMealsService';
import { fetchBrandNamesFromGroupTotals } from './csvDataService';

// Opt-in debug flag shared with direct-debit service
function isDebugEnabled(): boolean {
  try {
    const hasWindow = typeof window !== 'undefined';
    if (!hasWindow) return false;
    const fromQuery = new URLSearchParams(window.location.search).get('dd_debug');
    if (fromQuery === '1' || fromQuery === 'true') return true;
    return window.localStorage.getItem('dd_debug') === '1';
  } catch {
    return false;
  }
}
const DD_DEBUG = isDebugEnabled();
const ddLog = (...args: any[]) => { if (DD_DEBUG) console.log(...args); };

// Status mappings as per DashboardV2_input.md
export const STATUS_MAPPINGS: GoCardlessStatusMapping = {
  submitted: 'Charged, not received by Shuffle',
  failed: 'Failed',
  paid_out: 'Received by Shuffle',
  confirmed: 'Charged, not received by Shuffle',
  cancelled: 'Cancelled',
  // Additional upstream status
  // Map 'pending_submission' to clearer copy per UX request
  // (appears in GoCardless exports before collection)
  // @see payments_index-export CSVs
  // Type is permissive at runtime; getStatusDisplayText guards unknowns
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ...( { pending_submission: 'Not Collected Yet' } as any )
};

// Load entity mappings from JSON file
let entityMappingsCache: EntityMapping[] | null = null;

export async function loadEntityMappings(): Promise<EntityMapping[]> {
  if (entityMappingsCache) {
    return entityMappingsCache;
  }

  try {
    const response = await fetch('/data/clean_entity_mappings.json');
    const data = await response.json();
    entityMappingsCache = data.entityMappings || [];
    return entityMappingsCache;
  } catch (error) {
    console.error('Error loading entity mappings:', error);
    // Return empty array as fallback
    return [];
  }
}

// Parse CSV content into GoCardlessPayment objects
export function parseGoCardlessCSV(csvContent: string): GoCardlessPayment[] {
  const lines = csvContent.split('\n').filter(line => line.trim());
  if (lines.length === 0) return [];
  
  const headers = lines[0].split(',').map(h => h.trim());
  
  return lines.slice(1).map(line => {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    const payment: any = {};
    headers.forEach((header, i) => {
      let value = values[i] || '';
      
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }
      
      // Convert numeric fields
      const numericFields = ['amount', 'amount_refunded', 'transaction_fee', 'app_fee', 'transaction_fee_tax'];
      if (numericFields.includes(header)) {
        payment[header] = parseFloat(value) || 0;
      } else if (header === 'customers.active_mandates') {
        payment[header] = value.toLowerCase() === 'true';
      } else {
        payment[header] = value;
      }
    });
    
    return payment as GoCardlessPayment;
  });
}

// Get entity mapping for a GoCardless entity
export async function getEntityMapping(gocardlessEntity: string): Promise<EntityMapping | null> {
  const mappings = await loadEntityMappings();
  const normalizedEntity = gocardlessEntity.trim();
  
  // Search through all mappings and their directDebitEntities
  for (const mapping of mappings) {
    const foundEntity = mapping.directDebitEntities.find(entity => 
      entity.gocardlessEntity === normalizedEntity
    );
    if (foundEntity) {
      return mapping;
    }
  }
  
  return null;
}

// Get dashboard merchant for a GoCardless entity
export async function getDashboardMerchant(gocardlessEntity: string): Promise<string | null> {
  const mapping = await getEntityMapping(gocardlessEntity);
  return mapping?.dashboardMerchant || null;
}

// Group payments by week
export function groupPaymentsByWeek(payments: GoCardlessPayment[]): WeeklyPaymentData[] {
  const weeklyData: { [key: string]: WeeklyPaymentData } = {};
  
  // Configuration for week offset - GoCardless transactions are charged 2 weeks after the transaction week
  const WEEKS_OFFSET = 1; // Adjusted based on alignment check (GC weeks ahead by ~7 days)
  
  payments.forEach(payment => {
    // Parse charge date consistently - ensure it's treated as local time
    let chargeDate: Date;
    if (payment.charge_date.includes('T')) {
      // ISO format - parse and convert to local time
      const isoDate = new Date(payment.charge_date);
      // Create a new date using local components to avoid timezone issues
      chargeDate = new Date(isoDate.getFullYear(), isoDate.getMonth(), isoDate.getDate());
    } else {
      // Assume YYYY-MM-DD format
      const [year, month, day] = payment.charge_date.split('-').map(Number);
      chargeDate = new Date(year, month - 1, day); // Month is 0-indexed
    }
    
    // First calculate the week start for the charge date
    const chargeWeekStart = getWeekStart(chargeDate);
    
    // Then subtract 2 weeks from the week start (not from the charge date)
    const adjustedWeekStart = new Date(chargeWeekStart);
    adjustedWeekStart.setDate(adjustedWeekStart.getDate() - (WEEKS_OFFSET * 7));
    
    const weekKey = adjustedWeekStart.toISOString().split('T')[0];
    const weekNumber = getWeekNumber(adjustedWeekStart);
    ddLog('🗓️ [GC] charge_date:', payment.charge_date, 'chargeWeekStart:', chargeWeekStart.toISOString().split('T')[0], 'adjustedWeekStart:', weekKey);
    
    if (!weeklyData[weekKey]) {
      weeklyData[weekKey] = {
        weekNumber,
        weekStart: weekKey,
        totalAmount: payment.amount,
        status: payment.status,
        chargeDate: payment.charge_date,
        rewardMeals: 0, // Will be populated later
        payments: [payment] // Include individual payment details
      };
    } else {
      weeklyData[weekKey].totalAmount += payment.amount;
      weeklyData[weekKey].payments!.push(payment); // Add payment to the list
      // Use the most recent status if multiple payments in same week
      if (new Date(payment.charge_date) > new Date(weeklyData[weekKey].chargeDate || '')) {
        weeklyData[weekKey].status = payment.status;
        weeklyData[weekKey].chargeDate = payment.charge_date;
      }
    }
  });
  
  return Object.values(weeklyData).sort((a, b) => 
    new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime()
  );
}

// Helper function to get week start (Monday)
function getWeekStart(date: Date): Date {
  const d = new Date(date.getTime());
  const day = d.getDay();
  // Calculate days to subtract to get to Monday (day 1)
  // Sunday = 0, Monday = 1, Tuesday = 2, ..., Saturday = 6
  // We want to get to Monday (1), so:
  // Sunday (0) -> subtract 6 days to get to previous Monday
  // Monday (1) -> subtract 0 days (already Monday)
  // Tuesday (2) -> subtract 1 day to get to Monday
  // Wednesday (3) -> subtract 2 days to get to Monday
  // etc.
  const daysToSubtract = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - daysToSubtract);
  return d;
}

// Helper function to get week end (Sunday)
function getWeekEnd(weekStart: Date): Date {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  return weekEnd;
}

// Helper function to get week number
function getWeekNumber(date: Date): number {
  const d = new Date(date.getTime());
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 4 - (d.getDay() || 7));
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return weekNo;
}

// Fetch GoCardless data for a specific merchant
export async function fetchGoCardlessData(merchantName: string): Promise<WeeklyPaymentData[]> {
  try {
    ddLog('🔍 [DEBUG] fetchGoCardlessData called with merchantName:', merchantName);
    const response = await fetch('/data/payments_index-export-EX00048HD2HG83.csv');
    const csvContent = await response.text();
    
    const payments = parseGoCardlessCSV(csvContent);
    ddLog('🔍 [DEBUG] Total payments found:', payments.length);
    
    // Filter payments for the specific merchant
    const merchantPayments: GoCardlessPayment[] = [];
    for (const payment of payments) {
      const mapping = await getEntityMapping(payment['customers.company_name'] || '');
      const normalizedMerchantName = merchantName.toLowerCase().replace(/\s+/g, '_');
      
      ddLog('🔍 [DEBUG] Payment company:', payment['customers.company_name'], 'Mapping:', mapping, 'Normalized merchant:', normalizedMerchantName);
      
      // Handle Falafale group mapping - check if the merchant name contains 'falafale' or if the mapping matches
      if (mapping?.dashboardMerchant === 'falafale' && normalizedMerchantName.includes('falafale')) {
        ddLog('🔍 [DEBUG] Found Falafale payment:', payment);
        merchantPayments.push(payment);
      } else if (mapping?.dashboardMerchant === normalizedMerchantName) {
        ddLog('🔍 [DEBUG] Found matching payment:', payment);
        merchantPayments.push(payment);
      }
    }
    
    ddLog('🔍 [DEBUG] Filtered payments for merchant:', merchantPayments.length);
    
    const weeklyData = groupPaymentsByWeek(merchantPayments);
    ddLog('🔍 [DEBUG] Weekly GoCardless data:', weeklyData.map(w => `${w.weekStart} (£${w.totalAmount.toFixed(2)})`));
    
    // Fetch and integrate reward meals data
    const rewardMealsData = await fetchRewardMealsData(merchantName);
    ddLog('🔍 [DEBUG] Reward meals data:', rewardMealsData.map(w => `${w.weekStart} (£${w.totalAmount.toFixed(2)})`));
    
    // Create a map of all weeks (both GoCardless and reward meals)
    const allWeeks: { [weekStart: string]: WeeklyPaymentData } = {};
    
    // Add GoCardless weeks
    weeklyData.forEach(week => {
      allWeeks[week.weekStart] = {
        ...week,
        rewardMeals: 0 // Will be populated below
      };
    });
    
    // Add reward meals weeks (including future payments with no GoCardless data)
    rewardMealsData.forEach(rewardWeek => {
      if (!allWeeks[rewardWeek.weekStart]) {
        // This is a future payment - no GoCardless data yet
        allWeeks[rewardWeek.weekStart] = {
          weekStart: rewardWeek.weekStart,
          weekNumber: rewardWeek.weekNumber,
          totalAmount: 0, // No GoCardless payment yet
          status: 'pending', // Future payment
          chargeDate: '', // No charge date yet
          rewardMeals: rewardWeek.totalAmount
        };
      } else {
        // This week has both GoCardless and reward meals data
        allWeeks[rewardWeek.weekStart].rewardMeals = rewardWeek.totalAmount;
      }
    });
    
    // Convert to array and sort by week start (most recent first)
    const result = Object.values(allWeeks).sort((a, b) => 
      new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime()
    );
    
    ddLog('🔍 [DEBUG] Final result with reward meals:', result.map(w => `${w.weekStart} (GoCardless: £${w.totalAmount.toFixed(2)}, Reward Meals: £${w.rewardMeals.toFixed(2)})`));
    return result;
  } catch (error) {
    console.error('Error fetching GoCardless data:', error);
    return [];
  }
}

// Fetch reward meals data for a merchant
async function fetchRewardMealsData(merchantName: string): Promise<WeeklyRewardMeals[]> {
  try {
    console.log('🔍 [DEBUG] fetchRewardMealsData called with merchantName:', merchantName);
    
    // Get brands for this merchant
    const brands = await getBrandsForMerchant(merchantName);
    console.log('🔍 [DEBUG] Found brands for merchant:', brands);
    
    const allRewardMeals: WeeklyRewardMeals[] = [];
    
    for (const brand of brands) {
      console.log('🔍 [DEBUG] Fetching transactions for brand:', brand);
      const transactions = await fetchTransactionData(brand);
      console.log('🔍 [DEBUG] Found transactions for brand:', brand, 'count:', transactions.length);
      
      if (transactions.length > 0) {
        console.log('🔍 [DEBUG] Sample transaction dates:', transactions.slice(0, 5).map(t => t.date));
      }
      
      const brandRewardMeals = calculateWeeklyRewardMeals(transactions);
      console.log('🔍 [DEBUG] Calculated reward meals for brand:', brand, 'weeks:', brandRewardMeals.length);
      
      allRewardMeals.push(...brandRewardMeals);
    }
    
    // Aggregate reward meals by week across all brands
    const aggregatedRewardMeals: { [weekStart: string]: WeeklyRewardMeals } = {};
    
    allRewardMeals.forEach(week => {
      if (!aggregatedRewardMeals[week.weekStart]) {
        aggregatedRewardMeals[week.weekStart] = {
          weekStart: week.weekStart,
          weekNumber: week.weekNumber,
          totalAmount: 0,
          transactionCount: 0,
          uniqueCustomers: 0
        };
      }
      
      aggregatedRewardMeals[week.weekStart].totalAmount += week.totalAmount;
      aggregatedRewardMeals[week.weekStart].transactionCount += week.transactionCount;
      aggregatedRewardMeals[week.weekStart].uniqueCustomers += week.uniqueCustomers;
    });
    
    const result = Object.values(aggregatedRewardMeals);
    console.log('🔍 [DEBUG] Final aggregated reward meals:', result.length, 'weeks');
    console.log('🔍 [DEBUG] Reward meals weeks:', result.map(w => `${w.weekStart} (£${w.totalAmount.toFixed(2)})`));
    return result;
  } catch (error) {
    console.error('Error fetching reward meals data:', error);
    return [];
  }
}

// Get brands for a merchant using existing mapping system
async function getBrandsForMerchant(merchantName: string): Promise<string[]> {
  try {
    console.log('🔍 [DEBUG] getBrandsForMerchant called with merchantName:', merchantName);
    
    // Use the existing brand mapping system
    const brands = await fetchBrandNamesFromGroupTotals(merchantName);
    console.log('🔍 [DEBUG] Found brands from group totals:', brands);
    
    return brands;
  } catch (error) {
    console.error('Error fetching brands for merchant:', error);
    // Fallback to hardcoded mapping if the existing system fails
    const normalizedName = merchantName.toLowerCase().replace(/\s+/g, '_');
    if (normalizedName === 'falafale' || normalizedName === 'falafale_ltd') {
      console.log('🔍 [DEBUG] Using fallback brands for Falafale');
      return ['maray', 'the_one_oclock_gun'];
    }
    return [];
  }
}

// Get reward meals for a specific week
function getRewardMealsForWeek(rewardMealsData: WeeklyRewardMeals[], weekStart: string): number {
  console.log('🔍 [DEBUG] Looking for reward meals for week:', weekStart);
  console.log('🔍 [DEBUG] Available reward meals weeks (first 10):', rewardMealsData.slice(0, 10).map(w => `${w.weekStart} (£${w.totalAmount.toFixed(2)})`));
  
  const weekData = rewardMealsData.find(week => week.weekStart === weekStart);
  const amount = weekData?.totalAmount || 0;
  console.log('🔍 [DEBUG] Found reward meals amount:', amount, 'for week:', weekStart);
  
  // If no exact match, let's check if there's a close match
  if (amount === 0) {
    console.log('🔍 [DEBUG] No exact match found, checking for close matches...');
    const closeMatch = rewardMealsData.find(week => {
      const weekDate = new Date(week.weekStart);
      const targetDate = new Date(weekStart);
      const diffInDays = Math.abs((weekDate.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24));
      return diffInDays <= 7; // Within 7 days
    });
    if (closeMatch) {
      console.log('🔍 [DEBUG] Found close match:', closeMatch.weekStart, 'amount:', closeMatch.totalAmount);
      return closeMatch.totalAmount;
    }
  }
  
  return amount;
}

// Get status display text
export function getStatusDisplayText(status: string): string {
  if (status === 'pending') {
    return 'Pending';
  }
  return STATUS_MAPPINGS[status as keyof GoCardlessStatusMapping] || status;
}

// Get status badge color
export function getStatusBadgeColor(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case 'paid_out':
      return 'default';
    case 'submitted':
    case 'confirmed':
      return 'secondary';
    case 'failed':
      return 'destructive';
    case 'cancelled':
      return 'outline';
    case 'pending':
      return 'secondary';
    default:
      return 'outline';
  }
}
