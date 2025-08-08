import { Transaction } from '@/types/merchant';

export interface WeeklyRewardMeals {
  weekStart: string;
  weekNumber: number;
  totalAmount: number;
  transactionCount: number;
  uniqueCustomers: number;
}

// Parse transaction CSV data
export function parseTransactionCSV(csvContent: string): Transaction[] {
  const lines = csvContent.split('\n').filter(line => line.trim());
  if (lines.length === 0) return [];
  
  const headers = lines[0].split(',').map(h => h.trim());
  console.log('🔍 [DEBUG] CSV headers:', headers);
  
  const transactions = lines.slice(1).map((line, index) => {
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
    
    // Ensure we have enough values for all headers
    while (values.length < headers.length) {
      values.push('');
    }
    
    const transaction: any = {};
    headers.forEach((header, i) => {
      let value = values[i] || '';
      
      // Handle numeric fields
      if (header === 'Amount' || header === 'Discount') {
        value = parseFloat(value) || 0;
      } else if (header === 'Week Number') {
        value = parseInt(value) || 0;
      }
      
      // Map CSV headers to our interface
      const headerMap: { [key: string]: string } = {
        'ID': 'id',
        'Account ID': 'accountId',
        'Name': 'name',
        'Amount': 'amount',
        'Discount': 'discount',
        'Transaction information': 'transactionInformation',
        'Credit debit indicator': 'creditDebitIndicator',
        'Created at': 'createdAt',
        'City ID': 'cityId',
        'Date': 'date',
        'Time': 'time',
        'Week Number': 'weekNumber',
        'Merchant ID': 'merchantId',
        'Location': 'location'
      };
      
      const mappedHeader = headerMap[header] || header;
      // Trim whitespace and handle potential encoding issues
      if (typeof value === 'string') {
        value = value.trim();
      }
      transaction[mappedHeader] = value;
    });
    
    // Validate required fields before returning
    if (!transaction.date || transaction.date === '') {
      console.warn(`Skipping transaction on line ${index + 2} (after header) - missing date:`, transaction.id);
      return null;
    }
    
    if (!transaction.amount || isNaN(transaction.amount)) {
      console.warn(`Skipping transaction on line ${index + 2} (after header) - invalid amount:`, transaction.id, transaction.amount);
      return null;
    }
    
    return transaction as Transaction;
  }).filter(Boolean); // Remove null entries
  
  console.log('🔍 [DEBUG] Parsed', transactions.length, 'valid transactions');
  if (transactions.length > 0) {
    console.log('🔍 [DEBUG] Sample transaction:', {
      date: transactions[0].date,
      amount: transactions[0].amount,
      creditDebitIndicator: transactions[0].creditDebitIndicator
    });
  }
  
  return transactions;
}

// Calculate weekly reward meals from transaction data
export function calculateWeeklyRewardMeals(transactions: Transaction[]): WeeklyRewardMeals[] {
  const weeklyData: { [weekStart: string]: {
    weekStart: string;
    weekNumber: number;
    totalAmount: number;
    transactionCount: number;
    uniqueCustomers: Set<string>;
  } } = {};
  
  console.log('🔍 [DEBUG] Processing', transactions.length, 'transactions for reward meals (including both credit and debit)');
  
  let processedCount = 0;
  let skippedCount = 0;
  transactions.forEach(transaction => {
    // Include both credit and debit transactions, use absolute value
    const absoluteAmount = Math.abs(transaction.amount);
    
    // Check if date exists and is valid
    if (!transaction.date || typeof transaction.date !== 'string' || transaction.date.trim() === '') {
      console.warn('Skipping transaction with invalid date:', transaction.date, 'Transaction ID:', transaction.id);
      skippedCount++;
      return;
    }
    
    // Parse date from DD-MM-YYYY format
    const dateParts = transaction.date.split('-');
    if (dateParts.length !== 3) {
      console.warn('Invalid date format:', transaction.date, 'Transaction ID:', transaction.id);
      skippedCount++;
      return;
    }
    
    const day = parseInt(dateParts[0]);
    const month = parseInt(dateParts[1]) - 1; // Month is 0-indexed in JavaScript
    const year = parseInt(dateParts[2]);
    
    // Validate parsed date components
    if (isNaN(day) || isNaN(month) || isNaN(year)) {
      console.warn('Invalid date components:', { day, month, year }, 'Transaction ID:', transaction.id);
      skippedCount++;
      return;
    }
    
    const date = new Date(year, month, day);
    
    // Check if the date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date object created:', date, 'Transaction ID:', transaction.id);
      skippedCount++;
      return;
    }
    
    const weekStart = getWeekStart(date);
    const weekKey = weekStart.toISOString().split('T')[0];
    
    if (processedCount < 5) { // Only log first 5 for debugging
      console.log('🔍 [DEBUG] Transaction date:', transaction.date, 'Parsed date:', date.toISOString(), 'Week start:', weekKey, 'Amount:', absoluteAmount, 'Type:', transaction.creditDebitIndicator);
    }
    processedCount++;
    
    if (!weeklyData[weekKey]) {
      weeklyData[weekKey] = {
        weekStart: weekKey,
        weekNumber: transaction.weekNumber || 0,
        totalAmount: 0,
        transactionCount: 0,
        uniqueCustomers: new Set<string>()
      };
    }
    
    weeklyData[weekKey].totalAmount += absoluteAmount;
    weeklyData[weekKey].transactionCount += 1;
    weeklyData[weekKey].uniqueCustomers.add(transaction.accountId || 'unknown');
  });
  
  console.log('🔍 [DEBUG] Processed', processedCount, 'transactions, skipped', skippedCount, 'transactions');
  
  // Convert Sets to counts and return sorted array
  const result = Object.values(weeklyData)
    .map(week => ({
      weekStart: week.weekStart,
      weekNumber: week.weekNumber,
      totalAmount: week.totalAmount,
      transactionCount: week.transactionCount,
      uniqueCustomers: week.uniqueCustomers.size
    }))
    .sort((a, b) => new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime());
  
  console.log('🔍 [DEBUG] Calculated reward meals for weeks (first 10):', result.slice(0, 10).map(w => `${w.weekStart} (£${w.totalAmount.toFixed(2)} - ${w.transactionCount} transactions)`));
  return result;
}

// Get the start of the week (Monday) for a given date
function getWeekStart(date: Date): Date {
  // Create a new Date object to avoid mutating the original
  const newDate = new Date(date);
  const day = newDate.getDay();
  // Calculate days to subtract to get to Monday (day 1)
  // Sunday = 0, Monday = 1, Tuesday = 2, ..., Saturday = 6
  // We want to get to Monday (1), so:
  // Sunday (0) -> subtract 6 days to get to previous Monday
  // Monday (1) -> subtract 0 days (already Monday)
  // Tuesday (2) -> subtract 1 day to get to Monday
  // Wednesday (3) -> subtract 2 days to get to Monday
  // etc.
  const daysToSubtract = day === 0 ? 6 : day - 1;
  newDate.setDate(newDate.getDate() - daysToSubtract);
  return newDate;
}

// Fetch transaction data for a specific brand
export async function fetchTransactionData(brandName: string): Promise<Transaction[]> {
  try {
    const response = await fetch(`/data/transactions/${brandName}_transactions.csv`);
    if (!response.ok) {
      console.log(`No transaction data found for brand: ${brandName}`);
      return [];
    }
    
    const csvContent = await response.text();
    return parseTransactionCSV(csvContent);
  } catch (error) {
    console.error(`Error fetching transaction data for ${brandName}:`, error);
    return [];
  }
}

// Get reward meals amount for a specific week
export function getRewardMealsForWeek(weeklyRewardMeals: WeeklyRewardMeals[], weekStart: string): number {
  const weekData = weeklyRewardMeals.find(week => week.weekStart === weekStart);
  return weekData?.totalAmount || 0;
}
