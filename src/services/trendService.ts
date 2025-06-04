
import { fetchTrendMessages, TrendMessage } from '@/utils/googleSheetsApi';

// Define trend thresholds (hardcoded as requested)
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

export const getMessageForMetric = async (metricType: string, value: number): Promise<string> => {
  const trendCondition = getTrendCondition(metricType, value);
  
  try {
    const messages = await fetchTrendMessages();
    const message = messages.find(
      m => m.metric_type === metricType && m.trend_condition === trendCondition
    );
    
    return message?.message || `${value} ${metricType.replace('_', ' ')}`;
  } catch (error) {
    console.error('Error fetching trend message:', error);
    return `${value} ${metricType.replace('_', ' ')}`;
  }
};
