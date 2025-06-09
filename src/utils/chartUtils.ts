
import { format, parseISO } from 'date-fns';

export const formatMonthYear = (dateString: string): string => {
  try {
    const date = parseISO(dateString);
    return format(date, 'MMM yyyy');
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
  // Calculate the average across all months since all values should be the same
  if (!data || data.length === 0) {
    return { before: 0, after: 0 };
  }
  
  // Sum all values and divide by length to get average (though they should all be the same)
  const totalBefore = data.reduce((sum, row) => sum + Number(row.AvgMealsBefore || 0), 0);
  const totalAfter = data.reduce((sum, row) => sum + Number(row.AvgMealsAfter || 0), 0);
  
  return {
    before: totalBefore / data.length,
    after: totalAfter / data.length
  };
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
