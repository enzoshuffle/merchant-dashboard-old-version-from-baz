
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, DollarSign, CreditCard, Calendar } from 'lucide-react';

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

  const averageTransaction = transactions.length > 0 ? totalRevenue / transactions.length : 0;

  const thisMonth = new Date().getMonth();
  const thisYear = new Date().getFullYear();
  
  const thisMonthTransactions = transactions.filter(transaction => {
    const transactionDate = new Date(transaction.Date);
    return transactionDate.getMonth() === thisMonth && transactionDate.getFullYear() === thisYear;
  });

  const thisMonthRevenue = thisMonthTransactions.reduce(
    (sum, transaction) => sum + parseFloat(transaction.Amount || '0'),
    0
  );

  const stats = [
    {
      title: "Total Revenue",
      value: `$${totalRevenue.toFixed(2)}`,
      icon: DollarSign,
      gradient: "from-green-400 to-green-600",
      bgGradient: "from-green-50 to-green-100"
    },
    {
      title: "Total Transactions",
      value: transactions.length.toString(),
      icon: CreditCard,
      gradient: "from-blue-400 to-blue-600",
      bgGradient: "from-blue-50 to-blue-100"
    },
    {
      title: "Average Transaction",
      value: `$${averageTransaction.toFixed(2)}`,
      icon: TrendingUp,
      gradient: "from-purple-400 to-purple-600",
      bgGradient: "from-purple-50 to-purple-100"
    },
    {
      title: "This Month",
      value: `$${thisMonthRevenue.toFixed(2)}`,
      icon: Calendar,
      gradient: "from-orange-400 to-orange-600",
      bgGradient: "from-orange-50 to-orange-100"
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {stats.map((stat, index) => (
        <Card 
          key={index} 
          className={`bg-gradient-to-br ${stat.bgGradient} border-0 shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-105`}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">
              {stat.title}
            </CardTitle>
            <div className={`p-2 rounded-lg bg-gradient-to-r ${stat.gradient}`}>
              <stat.icon className="h-4 w-4 text-white" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-800">{stat.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
