
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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

  const stats = [
    {
      title: "WEEKLY SHUFFLE SPEND",
      value: `£${shuffleSpend.toLocaleString()}`,
      subtitle: "+2% increase",
      icon: "📈",
      color: "text-shuffle-teal"
    },
    {
      title: "WEEKLY SHUFFLE VISITS",
      value: `${shuffleVisits} Transactions`,
      subtitle: "+2.5% increase",
      icon: "👥",
      color: "text-blue-600"
    },
    {
      title: "SHUFFLE PROFILES",
      value: `${newCustomers} New Customers`,
      subtitle: "3.5% increase",
      icon: "🆕",
      color: "text-green-600"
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
          <div className="mb-2">
            <p className={`text-2xl font-bold ${stat.color}`}>
              {stat.value}
            </p>
          </div>
          <p className="text-sm text-gray-500">{stat.subtitle}</p>
        </div>
      ))}
    </div>
  );
};
