
export interface AdminUser {
  id: string;
  email: string;
  role: 'admin' | 'super_admin';
  created_at: string;
}

export interface MetricMessage {
  id: string;
  metric_type: 'weekly_spend' | 'weekly_visits' | 'profiles' | 'roi';
  trend_condition: 'positive' | 'negative' | 'neutral';
  message: string;
  created_at: string;
  updated_at: string;
}

export interface MerchantDashboardData {
  id: string;
  merchant_name: string;
  link_id: string;
  total_transactions: number;
  total_revenue: number;
  roi_percentage: number;
  weekly_spend: number;
  weekly_visits: number;
  new_profiles: number;
  last_updated: string;
}
