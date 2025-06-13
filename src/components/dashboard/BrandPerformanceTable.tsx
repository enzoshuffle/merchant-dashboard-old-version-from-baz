
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { StackedBarChart } from '@/components/charts/StackedBarChart';
import { ComparisonBarChart } from '@/components/charts/ComparisonBarChart';
import { NewCustomerPercentage } from '@/components/charts/NewCustomerPercentage';
import { BrandData } from '@/types/merchant';
import { prepareStackedBarData, prepareSingleComparisonData, calculateNewCustomerPercentage } from '@/utils/chartUtils';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';

interface BrandPerformanceTableProps {
  brandName: string;
  data: BrandData[];
}

export const BrandPerformanceTable: React.FC<BrandPerformanceTableProps> = ({
  brandName,
  data
}) => {
  console.log('🎯 BrandPerformanceTable rendering for:', brandName, 'with data:', data);

  if (!data || data.length === 0) {
    return (
      <Card className="w-full">
        <CardContent className="p-6 text-center text-gray-500">
          No data available for {brandName}
        </CardContent>
      </Card>
    );
  }

  const customerNumberData = prepareStackedBarData(data, 'Number');
  const customerValueData = prepareStackedBarData(data, 'Value');
  const singleComparisonData = prepareSingleComparisonData(data);
  
  // Calculate percentages for new customers
  const newCustomerPercentageByNumbers = calculateNewCustomerPercentage(data, 'Number');
  const newCustomerPercentageBySpend = calculateNewCustomerPercentage(data, 'Value');

  console.log('🎯 BrandPerformanceTable singleComparisonData:', singleComparisonData);

  const tooltipContent = (
    <p>Monthly performance data for {brandName}</p>
  );

  // Validate comparison data
  const hasValidComparisonData = singleComparisonData.before !== null || singleComparisonData.after !== null;

  return (
    <Card className="w-full">
      <CardHeader className="px-6 py-4">
        <CardTitle className="text-4xl-custom font-bold text-gray-800 flex items-center justify-between">
          <span>{brandName} Performance</span>
          <ResponsiveTooltip content={tooltipContent}>
            <Info className="h-6 w-6 text-gray-500" />
          </ResponsiveTooltip>
        </CardTitle>
        <div className="mt-4">
          <Separator />
        </div>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <NewCustomerPercentage 
              percentage={newCustomerPercentageByNumbers} 
              type="numbers" 
            />
            <StackedBarChart 
              data={customerNumberData} 
              title="Customer Numbers"
              showCurrency={false}
            />
          </div>
          <div>
            <NewCustomerPercentage 
              percentage={newCustomerPercentageBySpend} 
              type="spend" 
            />
            <StackedBarChart 
              data={customerValueData} 
              title="Customer Spend"
              showCurrency={true}
            />
          </div>
          <ComparisonBarChart 
            data={[]} 
            beforeValue={singleComparisonData.before}
            afterValue={singleComparisonData.after}
            useSingleValues={true}
          />
        </div>
      </CardContent>
    </Card>
  );
};
