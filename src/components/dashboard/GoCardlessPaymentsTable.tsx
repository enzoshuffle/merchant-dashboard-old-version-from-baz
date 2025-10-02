import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Info } from 'lucide-react';
import { WeeklyPaymentData } from '@/types/merchant';
import { fetchGoCardlessData, getStatusDisplayText, getStatusBadgeColor } from '@/utils/gocardlessDataService';
import { ResponsiveTooltip } from '@/components/ui/tooltip';

interface GoCardlessPaymentsTableProps {
  merchantName: string;
}

export const GoCardlessPaymentsTable: React.FC<GoCardlessPaymentsTableProps> = ({
  merchantName
}) => {
  const [weeklyData, setWeeklyData] = useState<WeeklyPaymentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        console.log('🔍 [DEBUG] Loading GoCardless data for merchant:', merchantName);
        const data = await fetchGoCardlessData(merchantName);
        console.log('🔍 [DEBUG] GoCardless data loaded:', data);
        setWeeklyData(data);
      } catch (err) {
        setError('Failed to load GoCardless data');
        console.error('Error loading GoCardless data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [merchantName]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const tooltipContent = (
    <p>Weekly view of direct debit payments and their status</p>
  );

  if (loading) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
            <span>Direct Debit Payments</span>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32">
            <div className="text-gray-500">Loading payment data...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
            <span>Direct Debit Payments</span>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32">
            <div className="text-red-500">{error}</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (weeklyData.length === 0) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
            <span>Direct Debit Payments</span>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32">
            <div className="text-gray-500">No payment data available</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
        <CardTitle className="text-4xl-custom font-bold text-gray-800 flex items-center justify-between">
          <span>Direct Debit Payments</span>
          <ResponsiveTooltip content={tooltipContent}>
            <Info className="h-6 w-6 text-gray-500" />
          </ResponsiveTooltip>
        </CardTitle>
        <Separator className="mt-2" />
      </CardHeader>
      <CardContent className="p-0 px-4 flex-1">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-2 font-semibold text-gray-700">Week commencing</th>
                <th className="text-right py-3 px-2 font-semibold text-gray-700">Amount Charged</th>
                <th className="text-right py-3 px-2 font-semibold text-gray-700">Reward Meals</th>
                <th className="text-center py-3 px-2 font-semibold text-gray-700">Status</th>
                <th className="text-center py-3 px-2 font-semibold text-gray-700">Charge Date</th>
              </tr>
            </thead>
            <tbody>
              {weeklyData.map((week, index) => (
                <tr key={week.weekStart} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-2 text-gray-900">
                    {new Date(week.weekStart).toLocaleDateString('en-GB')}
                  </td>
                  <td className="py-3 px-2 text-right font-medium text-gray-900">
                    £{week.totalAmount.toFixed(2)}
                  </td>
                  <td className="py-3 px-2 text-right font-medium text-gray-900">
                    {week.rewardMeals > 0 ? `£${week.rewardMeals.toFixed(2)}` : '-'}
                  </td>
                  <td className="py-3 px-2 text-center">
                    <Badge variant={getStatusBadgeColor(week.status)}>
                      {getStatusDisplayText(week.status)}
                    </Badge>
                  </td>
                  <td className="py-3 px-2 text-center text-gray-600">
                    {week.chargeDate ? new Date(week.chargeDate).toLocaleDateString('en-GB') : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
};
