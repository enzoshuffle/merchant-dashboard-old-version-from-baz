
import { ApiDataItem, GroupData, GroupMapping, BrandData } from '@/types/merchant';

export interface TrendMessage {
  metric_type: string;
  trend_condition: string;
  message: string;
}

const BASE_URL = 'https://script.google.com/macros/s/AKfycby0K6FPZ9dIdUUjRqKCvJWfRVw-QGGdpGVcETaRNv4_6fkFV3dhORPjHy42hLnB2i7d/exec';

export const fetchMerchantData = async (): Promise<ApiDataItem[]> => {
  const response = await fetch(BASE_URL);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();
  console.log('Complete fetched merchant data:', data);
  return data;
};

export const fetchGroupData = async (): Promise<GroupData[]> => {
  try {
    const response = await fetch(`${BASE_URL}?tab=group_data`);

    if (!response.ok) {
      throw new Error(`Failed to fetch group data: ${response.status}`);
    }

    const data = await response.json();
    console.log('Fetched group data:', data);
    return data;
  } catch (error) {
    console.error('Error fetching group data:', error);
    throw error;
  }
};

export const fetchGroupMapping = async (): Promise<GroupMapping[]> => {
  try {
    const response = await fetch(`${BASE_URL}?tab=group_mapping`);

    if (!response.ok) {
      throw new Error(`Failed to fetch group mapping: ${response.status}`);
    }

    const data = await response.json();
    console.log('Fetched group mapping:', data);
    return data;
  } catch (error) {
    console.error('Error fetching group mapping:', error);
    throw error;
  }
};

export const fetchBrandData = async (brandName: string): Promise<BrandData[]> => {
  try {
    const response = await fetch(`${BASE_URL}?tab=${encodeURIComponent(brandName)}`);

    if (!response.ok) {
      throw new Error(`Failed to fetch brand data for ${brandName}: ${response.status}`);
    }

    const data = await response.json();
    console.log(`Fetched brand data for ${brandName}:`, data);
    return data;
  } catch (error) {
    console.error(`Error fetching brand data for ${brandName}:`, error);
    throw error;
  }
};

export const fetchTrendMessages = async (): Promise<TrendMessage[]> => {
  try {
    const response = await fetch(`${BASE_URL}?tab=trend_messages`);

    if (!response.ok) {
      console.warn('Could not fetch trend messages from Google Sheets, using fallback');
      return getDefaultTrendMessages();
    }

    const data = await response.json();
    console.log('Fetched trend messages:', data);
    return data;
  } catch (error) {
    console.warn('Error fetching trend messages, using fallback:', error);
    return getDefaultTrendMessages();
  }
};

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
