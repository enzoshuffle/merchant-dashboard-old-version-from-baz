import React, { useState, useEffect } from 'react';
import { MiniChart } from './MiniChart';
import { getTrendCondition, getMessageForMetric } from '@/services/trendService';
import { ApiDataItem } from '@/types/merchant';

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

export const DashboardStats: React.FC<DashboardStatsProps> = ({ transactions }) => {
  const [messages, setMessages] = useState<{[key: string]: string}>({});

  // Get the actual merchant data from transactions (which are converted ApiDataItems)
  const merchantData: ApiDataItem[] = transactions.map(t => ({
    Merchant: t.Merchant,
    Time: t.Date,
    Impact: t.Impact || 0,
    CostGoods: t.CostGoods || 0,
    MissedRevenue: t.MissedRevenue || 0,
    PercentExisting: t.PercentExisting || 0,
    PercentNew: t.PercentNew || 0,
    PercentReactive: t.PercentReactive || 0,
    NumberVisiting: t.NumberVisiting || 0,
    NumberNew: t.NumberNew || 0,
    NumberReactive: t.NumberReactive || 0,
    ValueVisiting: t.ValueVisiting || 0,
    ValueNew: t.ValueNew || 0,
    ValueReactive: t.ValueReactive || 0,
  }));

  // Sort by time to get most recent first
  const sortedData = merchantData.sort((a, b) => new Date(b.Time).getTime() - new Date(a.Time).getTime());
  const mostRecentData = sortedData[0];

  // Calculate Monthly Shuffle Spend from most recent data
  const monthlyShuffleSpend = mostRecentData ? 
    (mostRecentData.ValueVisiting + mostRecentData.ValueNew + mostRecentData.ValueReactive) : 0;

  // Calculate historical trend data for Monthly Shuffle Spend
  const spendTrendData = sortedData.reverse().map(item => ({
    value: item.ValueVisiting + item.ValueNew + item.ValueReactive
  }));

  // Keep existing calculations for other metrics (will update these in next iterations)
  const shuffleVisits = transactions.length;
  const newCustomers = Math.floor(transactions.length * 0.4);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const [spendMessage, visitsMessage, profilesMessage] = await Promise.all([
          getMessageForMetric('weekly_spend', monthlyShuffleSpend),
          getMessageForMetric('weekly_visits', shuffleVisits),
          getMessageForMetric('profiles', newCustomers),
        ]);

        setMessages({
          weekly_spend: spendMessage,
          weekly_visits: visitsMessage,
          profiles: profilesMessage,
        });
      } catch (error) {
        console.error('Error fetching trend messages:', error);
        setMessages({
          weekly_spend: '',
          weekly_visits: '',
          profiles: '',
        });
      }
    };

    if (monthlyShuffleSpend > 0) {
      fetchMessages();
    }
  }, [monthlyShuffleSpend, shuffleVisits, newCustomers]);

  // Mock trend data for other metrics (will update these in next iterations)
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
      title: "MONTHLY SHUFFLE SPEND",
      value: `£${monthlyShuffleSpend.toLocaleString()}`,
      icon: "📈",
      color: getTrendCondition('weekly_spend', monthlyShuffleSpend) === 'positive' ? "text-green-600" : 
             getTrendCondition('weekly_spend', monthlyShuffleSpend) === 'negative' ? "text-red-600" : "text-shuffle-teal",
      trendData: spendTrendData,
      trendColor: getTrendCondition('weekly_spend', monthlyShuffleSpend) === 'positive' ? "#16a34a" : 
                  getTrendCondition('weekly_spend', monthlyShuffleSpend) === 'negative' ? "#dc2626" : "#4ECDC4"
    },
    {
      title: "WEEKLY SHUFFLE VISITS",
      value: `${shuffleVisits} Transactions`,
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
        </div>
      ))}
    </div>
  );
};
