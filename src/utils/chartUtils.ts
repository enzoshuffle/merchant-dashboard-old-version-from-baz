import { format, parseISO } from 'date-fns';

export const formatMonthYear = (dateString: string): string => {
  try {
    // Handle CSV date format like "January 2025"
    if (dateString.includes(' ')) {
      const [month, year] = dateString.split(' ');
      const date = new Date(`${month} 1, ${year}`);
      return format(date, 'MMM');
    } else {
      // Handle ISO format as fallback
      const date = parseISO(dateString);
      return format(date, 'MMM');
    }
  } catch (error) {
    console.warn('Failed to parse date:', dateString);
    return dateString;
  }
};

export const prepareStackedBarData = (data: any[], prefix: string) => {
  return data.map(row => ({
    month: formatMonthYear(row.MonthYear || ''),
    New: Number(row[`${prefix}New`] || 0),
    Reactivated: Number(row[`${prefix}Reactive`] || 0),
    Existing: Number(row[`${prefix}Existing`] || 0),
    total: Number(row[`${prefix}New`] || 0) + Number(row[`${prefix}Reactive`] || 0) + Number(row[`${prefix}Existing`] || 0)
  }));
};

export const prepareComparisonData = (data: any[]) => {
  return data.map(row => ({
    month: formatMonthYear(row.MonthYear || ''),
    before: Number(row.AvgMealsBefore || 0),
    after: Number(row.AvgMealsAfter || 0)
  }));
};

export const prepareSingleComparisonData = (data: any[]) => {
  console.log('🚀 prepareSingleComparisonData called with:', data);
  console.log('🚀 Data type:', typeof data);
  console.log('🚀 Is Array:', Array.isArray(data));
  console.log('🚀 Data length:', data?.length);
  
  // Just take the first row since all values should be the same
  if (!data || data.length === 0) {
    console.log('🚀 No data available, returning null values');
    return { before: null, after: null };
  }
  
  const firstRow = data[0];
  console.log('🚀 First row data:', firstRow);
  console.log('🚀 First row keys:', Object.keys(firstRow || {}));
  console.log('🚀 AvgMealsBefore value:', firstRow.AvgMealsBefore);
  console.log('🚀 AvgMealsAfter value:', firstRow.AvgMealsAfter);
  
  // Enhanced validation to check for valid numeric data
  const beforeValue = firstRow.AvgMealsBefore;
  const afterValue = firstRow.AvgMealsAfter;
  
  const isValidNumber = (value: any) => {
    return value !== null && value !== undefined && value !== '' && !isNaN(Number(value)) && isFinite(Number(value));
  };
  
  const result = {
    before: isValidNumber(beforeValue) ? Number(beforeValue) : null,
    after: isValidNumber(afterValue) ? Number(afterValue) : null
  };
  
  console.log('🚀 prepareSingleComparisonData final result:', result);
  return result;
};

export const prepareImpactData = (groupData: any) => {
  console.log('Preparing impact data from groupData:', groupData); // Debug log
  
  const impactData: Array<{
    name: string;
    value: number;
    type: 'investment' | 'cost';
  }> = [
    {
      name: 'Investment for Shuffle Meals',
      value: Number(groupData.LoanCompleted) || 0,
      type: 'investment' as const
    },
    {
      name: 'Cost of Goods for new customers',
      value: Math.abs(Number(groupData.CostGoods)) || 0,
      type: 'cost' as const
    },
    {
      name: 'Missed Revenue to existing customers',
      value: Math.abs(Number(groupData.MissedRevenue)) || 0,
      type: 'cost' as const
    }
  ];
  
  console.log('Prepared impact data:', impactData); // Debug log
  return impactData;
};

export const calculateNewCustomerPercentage = (data: any[], type: 'Number' | 'Value') => {
  if (!data || data.length === 0) return 0;
  
  const totals = data.reduce((acc, row) => {
    const newValue = Number(row[`${type}New`] || 0);
    const reactivatedValue = Number(row[`${type}Reactive`] || 0);
    const existingValue = Number(row[`${type}Existing`] || 0);
    
    return {
      new: acc.new + newValue,
      total: acc.total + newValue + reactivatedValue + existingValue
    };
  }, { new: 0, total: 0 });
  
  return totals.total > 0 ? (totals.new / totals.total) * 100 : 0;
};
