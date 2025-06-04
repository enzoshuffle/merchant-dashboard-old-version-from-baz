
import { supabase } from '@/integrations/supabase/client';
import { fetchMerchantData } from '@/utils/merchantDataFetcher';
import { ApiDataItem } from '@/types/merchant';

interface ProcessedMerchantData {
  merchant_name: string;
  link_id: string;
  total_transactions: number;
  total_revenue: number;
  roi_percentage: number;
  weekly_spend: number;
  weekly_visits: number;
  new_profiles: number;
}

export const processMerchantDataForAdmin = async (): Promise<ProcessedMerchantData[]> => {
  const data = await fetchMerchantData();
  
  // Group data by merchant
  const merchantGroups = data.reduce((acc, item) => {
    if (!acc[item.Merchant]) {
      acc[item.Merchant] = [];
    }
    acc[item.Merchant].push(item);
    return acc;
  }, {} as Record<string, ApiDataItem[]>);

  // Process each merchant's data
  const processedData = Object.entries(merchantGroups).map(([merchantName, merchantData]) => {
    // Calculate totals
    const totalRevenue = merchantData.reduce((sum, item) => sum + Math.abs(item.Impact), 0);
    const totalTransactions = merchantData.length;
    
    // Calculate weekly metrics (assuming recent data represents weekly trends)
    const recentData = merchantData.slice(-7); // Last 7 records as "weekly" data
    const weeklySpend = recentData.reduce((sum, item) => sum + item.CostGoods, 0);
    const weeklyVisits = recentData.reduce((sum, item) => sum + item.NumberVisiting, 0);
    const newProfiles = recentData.reduce((sum, item) => sum + item.NumberNew, 0);
    
    // Calculate ROI percentage (revenue vs cost)
    const totalCost = merchantData.reduce((sum, item) => sum + item.CostGoods, 0);
    const roiPercentage = totalCost > 0 ? ((totalRevenue - totalCost) / totalCost) * 100 : 0;

    return {
      merchant_name: merchantName,
      link_id: merchantName.toLowerCase(), // Using merchant name as link ID
      total_transactions: totalTransactions,
      total_revenue: Math.round(totalRevenue * 100) / 100,
      roi_percentage: Math.round(roiPercentage * 100) / 100,
      weekly_spend: Math.round(weeklySpend * 100) / 100,
      weekly_visits: Math.round(weeklyVisits),
      new_profiles: Math.round(newProfiles),
    };
  });

  return processedData;
};

export const updateMerchantDashboards = async () => {
  console.log('Updating merchant dashboards with real data...');
  
  try {
    const processedData = await processMerchantDataForAdmin();
    
    // Clear existing data
    await supabase.from('merchant_dashboards').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    
    // Insert new data
    const { error } = await supabase
      .from('merchant_dashboards')
      .insert(processedData);
    
    if (error) {
      console.error('Error updating merchant dashboards:', error);
      throw error;
    }
    
    console.log('Successfully updated merchant dashboards');
    return processedData;
  } catch (error) {
    console.error('Failed to update merchant dashboards:', error);
    throw error;
  }
};

// Define trend thresholds
export const TREND_THRESHOLDS = {
  roi: {
    positive: 15, // ROI > 15% is positive
    negative: 5,  // ROI < 5% is negative
  },
  weekly_spend: {
    positive: 2000, // Weekly spend > £2000 is positive
    negative: 500,  // Weekly spend < £500 is negative
  },
  weekly_visits: {
    positive: 100, // > 100 visits is positive
    negative: 30,  // < 30 visits is negative
  },
  profiles: {
    positive: 50, // > 50 new profiles is positive
    negative: 10, // < 10 new profiles is negative
  },
};

export const getTrendCondition = (metricType: string, value: number): 'positive' | 'negative' | 'neutral' => {
  const thresholds = TREND_THRESHOLDS[metricType as keyof typeof TREND_THRESHOLDS];
  
  if (!thresholds) return 'neutral';
  
  if (value >= thresholds.positive) return 'positive';
  if (value <= thresholds.negative) return 'negative';
  return 'neutral';
};
