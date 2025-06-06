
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

export const prepareImpactData = (groupData: any) => {
  return [
    {
      name: 'Investment for Shuffle Meals',
      value: groupData.LoanCompleted,
      type: 'investment'
    },
    {
      name: 'Cost of Goods for new customers',
      value: groupData.CostGoods,
      type: 'cost'
    },
    {
      name: 'Missed Revenue to existing customers',
      value: groupData.MissedRevenue,
      type: 'cost'
    }
  ];
};
