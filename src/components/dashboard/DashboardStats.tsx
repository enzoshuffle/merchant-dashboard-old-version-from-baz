
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MiniChart } from './MiniChart';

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
  const totalRevenue = transactions.reduce(
    (sum, transaction) => sum + parseFloat(transaction.Amount || '0'),
    0
  );

  // Mock data for demonstration - in real implementation these would come from API
  const shuffleSpend = 4951.02;
  const shuffleVisits = 141;
  const newCustomers = 62;

  // Mock trend data for mini charts
  const spendTrend = [
    { value: 4200 }, { value: 4100 }, { value: 4350 }, { value: 4500 }, 
    { value: 4650 }, { value: 4800 }, { value: 4951 }
  ];
  
  const visitsTrend = [
    { value: 120 }, { value: 115 }, { value: 125 }, { value: 130 }, 
    { value: 135 }, { value: 138 }, { value: 141 }
  ];
  
  const profilesTrend = [
    { value: 45 }, { value: 48 }, { value: 52 }, { value: 55 }, 
    { value: 58 }, { value: 60 }, { value: 62 }
  ];

  const stats = [
    {
      title: "WEEKLY SHUFFLE SPEND",
      value: `£${shuffleSpend.toLocaleString()}`,
      subtitle: "+2% increase",
      icon: "📈",
      color: "text-shuffle-teal",
      trendData: spendTrend,
      trendColor: "#4ECDC4"
    },
    {
      title: "WEEKLY SHUFFLE VISITS",
      value: `${shuffleVisits} Transactions`,
      subtitle: "+2.5% increase",
      icon: "👥",
      color: "text-blue-600",
      trendData: visitsTrend,
      trendColor: "#2563eb"
    },
    {
      title: "SHUFFLE PROFILES",
      value: `${newCustomers} New Customers`,
      subtitle: "3.5% increase",
      icon: "🆕",
      color: "text-green-600",
      trendData: profilesTrend,
      trendColor: "#16a34a"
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
