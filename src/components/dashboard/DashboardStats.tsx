
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MiniChart } from './MiniChart';
import { supabase } from '@/integrations/supabase/client';
import { getTrendCondition } from '@/services/merchantDataService';

interface Transaction {
  Date: string;
  Amount: string;
  Description: string;
  Merchant: string;
  [key: string]: any;
}

interface DashboardStatsProps {
  transactions: Transaction[];
}

interface MetricMessage {
  metric_type: string;
  trend_condition: string;
  message: string;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({ transactions }) => {
  const [messages, setMessages] = useState<MetricMessage[]>([]);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const { data, error } = await supabase
          .from('metric_messages')
          .select('*');
        
        if (error) {
          console.error('Error fetching messages:', error);
          return;
        }
        
        setMessages(data || []);
      } catch (error) {
        console.error('Error fetching messages:', error);
      }
    };

    fetchMessages();
  }, []);

  const getMessageForMetric = (metricType: string, value: number): string => {
    const trendCondition = getTrendCondition(metricType, value);
    const message = messages.find(
      m => m.metric_type === metricType && m.trend_condition === trendCondition
    );
    
    return message?.message || `${value} ${metricType.replace('_', ' ')}`;
  };

  const totalRevenue = transactions.reduce(
    (sum, transaction) => sum + parseFloat(transaction.Amount || '0'),
    0
  );

  // Calculate real metrics from transactions
  const shuffleSpend = 4951.02; // This would come from actual spend data
  const shuffleVisits = transactions.length; // Using transaction count as visits
  const newCustomers = Math.floor(transactions.length * 0.4); // Approximate new customers

  // Mock trend data for mini charts
  const spendTrend = [
    { value: 4200 }, { value: 4100 }, { value: 4350 }, { value: 4500 }, 
    { value: 4650 }, { value: 4800 }, { value: shuffleSpend }
  ];
  
  const visitsTrend = [
    { value: Math.max(shuffleVisits - 20, 0) }, 
    { value: Math.max(shuffleVisits - 15, 0) }, 
    { value: Math.max(shuffleVisits - 10, 0) }, 
    { value: Math.max(shuffleVisits - 5, 0) }, 
    { value: Math.max(shuffleVisits - 2, 0) }, 
    { value: Math.max(shuffleVisits - 1, 0) }, 
    { value: shuffleVisits }
  ];
  
  const profilesTrend = [
    { value: Math.max(newCustomers - 15, 0) }, 
    { value: Math.max(newCustomers - 12, 0) }, 
    { value: Math.max(newCustomers - 8, 0) }, 
    { value: Math.max(newCustomers - 5, 0) }, 
    { value: Math.max(newCustomers - 3, 0) }, 
    { value: Math.max(newCustomers - 1, 0) }, 
    { value: newCustomers }
  ];

  const stats = [
    {
      title: "WEEKLY SHUFFLE SPEND",
      value: `£${shuffleSpend.toLocaleString()}`,
      subtitle: getMessageForMetric('weekly_spend', shuffleSpend),
      icon: "📈",
      color: getTrendCondition('weekly_spend', shuffleSpend) === 'positive' ? "text-green-600" : 
             getTrendCondition('weekly_spend', shuffleSpend) === 'negative' ? "text-red-600" : "text-shuffle-teal",
      trendData: spendTrend,
      trendColor: getTrendCondition('weekly_spend', shuffleSpend) === 'positive' ? "#16a34a" : 
                  getTrendCondition('weekly_spend', shuffleSpend) === 'negative' ? "#dc2626" : "#4ECDC4"
    },
    {
      title: "WEEKLY SHUFFLE VISITS",
      value: `${shuffleVisits} Transactions`,
      subtitle: getMessageForMetric('weekly_visits', shuffleVisits),
      icon: "👥",
      color: getTrendCondition('weekly_visits', shuffleVisits) === 'positive' ? "text-green-600" : 
             getTrendCondition('weekly_visits', shuffleVisits) === 'negative' ? "text-red-600" : "text-blue-600",
      trendData: visitsTrend,
      trendColor: getTrendCondition('weekly_visits', shuffleVisits) === 'positive' ? "#16a34a" : 
                  getTrendCondition('weekly_visits', shuffleVisits) === 'negative' ? "#dc2626" : "#2563eb"
    },
    {
      title: "SHUFFLE PROFILES",
      value: `${newCustomers} New Customers`,
      subtitle: getMessageForMetric('profiles', newCustomers),
      icon: "🆕",
      color: getTrendCondition('profiles', newCustomers) === 'positive' ? "text-green-600" : 
             getTrendCondition('profiles', newCustomers) === 'negative' ? "text-red-600" : "text-green-600",
      trendData: profilesTrend,
      trendColor: getTrendCondition('profiles', newCustomers) === 'positive' ? "#16a34a" : 
                  getTrendCondition('profiles', newCustomers) === 'negative' ? "#dc2626" : "#16a34a"
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {stats.map((stat, index) => (
        <div 
          key={index} 
          className="bg-white rounded-lg border-0 shadow-sm p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              {stat.title}
            </p>
            <span className="text-xl">{stat.icon}</span>
          </div>
          <div className="mb-2 flex items-center justify-between">
            <p className={`text-2xl font-bold ${stat.color}`}>
              {stat.value}
            </p>
            <MiniChart data={stat.trendData} color={stat.trendColor} />
          </div>
          <p className="text-sm text-gray-500">{stat.subtitle}</p>
        </div>
      ))}
    </div>
  );
};
