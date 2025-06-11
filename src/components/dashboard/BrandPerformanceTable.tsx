
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StackedBarChart } from '@/components/charts/StackedBarChart';
import { ComparisonBarChart } from '@/components/charts/ComparisonBarChart';
import { BrandData } from '@/types/merchant';
import { prepareStackedBarData, prepareSingleComparisonData } from '@/utils/chartUtils';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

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

  console.log('🎯 BrandPerformanceTable singleComparisonData:', singleComparisonData);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          {brandName} Performance
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-6 w-6 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>Monthly performance data for {brandName}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <StackedBarChart 
            data={customerNumberData} 
            title="Customer Numbers"
            showCurrency={false}
          />
          <StackedBarChart 
            data={customerValueData} 
            title="Customer Values"
            showCurrency={true}
          />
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
