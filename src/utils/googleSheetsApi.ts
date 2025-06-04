
import { ApiDataItem } from '@/types/merchant';

export interface TrendMessage {
  metric_type: string;
  trend_condition: string;
  message: string;
}

export const fetchMerchantData = async (): Promise<ApiDataItem[]> => {
  const response = await fetch(
    'https://script.googleusercontent.com/a/macros/shuffle.finance/echo?user_content_key=AehSKLhCvm5dH7EuoZxLs9WUtYljqlAMCi1DJxoECnnR66MjEmjhlmW9IA7HcOsxHvQZpK1ZYjMUvNcKlMzkJ8NwuuKJEXbqF8FaCE2Mo-dinnHxsyzV1FVvrYWOWtzS5tKGEQXyfED-uyCwW-hGICyk85R9wyyWNVFrn9J0GZfHLMav7xpNw6a2OtQvkH_E6_3NMf6wdXdVkX_I7jofF6Q5FezeruuzdckiFmbewMoFDk2-WFYCLo-2mVNlNeBK6qNvboLLfpPE-FCGCvL3es2CTWii0m-k2uR-JeoQf4rHMipbE_CqYc-WYOZaV3_ktA&lib=MR7Kc_td7vgARHklAwC7OQjcvJKTt5_5m'
  );

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();
  console.log('Complete fetched merchant data:', data);
  return data;
};

export const fetchTrendMessages = async (): Promise<TrendMessage[]> => {
  // For now, using the same endpoint but in a real implementation,
  // you would modify the Google Apps Script to handle a parameter for different tabs
  // or create a separate endpoint for the trend_messages tab
  try {
    const response = await fetch(
      'https://script.googleusercontent.com/a/macros/shuffle.finance/echo?user_content_key=AehSKLhCvm5dH7EuoZxLs9WUtYljqlAMCi1DJxoECnnR66MjEmjhlmW9IA7HcOsxHvQZpK1ZYjMUvNcKlMzkJ8NwuuKJEXbqF8FaCE2Mo-dinnHxsyzV1FVvrYWOWtzS5tKGEQXyfED-uyCwW-hGICyk85R9wyyWNVFrn9J0GZfHLMav7xpNw6a2OtQvkH_E6_3NMf6wdXdVkX_I7jofF6Q5FezeruuzdckiFmbewMoFDk2-WFYCLo-2mVNlNeBK6qNvboLLfpPE-FCGCvL3es2CTWii0m-k2uR-JeoQf4rHMipbE_CqYc-WYOZaV3_ktA&lib=MR7Kc_td7vgARHklAwC7OQjcvJKTt5_5m&tab=trend_messages'
    );

    if (!response.ok) {
      console.warn('Could not fetch trend messages from Google Sheets, using fallback');
      return getDefaultTrendMessages();
    }

    const data = await response.json();
    console.log('Fetched trend messages:', data);
    
    // Assuming the Google Sheets returns an array of objects with the required structure
    return data;
  } catch (error) {
    console.warn('Error fetching trend messages, using fallback:', error);
    return getDefaultTrendMessages();
  }
};

// Fallback messages if Google Sheets is not available or doesn't have the trend_messages tab
const getDefaultTrendMessages = (): TrendMessage[] => [
  { metric_type: 'weekly_spend', trend_condition: 'positive', message: 'Excellent spending performance this week!' },
  { metric_type: 'weekly_spend', trend_condition: 'negative', message: 'Spending is below target this week.' },
  { metric_type: 'weekly_spend', trend_condition: 'neutral', message: 'Spending is within normal range.' },
  { metric_type: 'weekly_visits', trend_condition: 'positive', message: 'Great visitor traffic this week!' },
  { metric_type: 'weekly_visits', trend_condition: 'negative', message: 'Visitor numbers are lower than expected.' },
  { metric_type: 'weekly_visits', trend_condition: 'neutral', message: 'Visitor traffic is steady.' },
  { metric_type: 'profiles', trend_condition: 'positive', message: 'Strong new customer acquisition!' },
  { metric_type: 'profiles', trend_condition: 'negative', message: 'New customer numbers need improvement.' },
  { metric_type: 'profiles', trend_condition: 'neutral', message: 'Customer acquisition is on track.' },
  { metric_type: 'roi', trend_condition: 'positive', message: 'Outstanding return on investment!' },
  { metric_type: 'roi', trend_condition: 'negative', message: 'ROI is below target range.' },
  { metric_type: 'roi', trend_condition: 'neutral', message: 'ROI is performing adequately.' },
];
