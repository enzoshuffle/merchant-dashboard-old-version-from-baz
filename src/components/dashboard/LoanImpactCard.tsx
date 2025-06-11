
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { SimpleLoanImpactChart } from '@/components/charts/SimpleLoanImpactChart';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { prepareImpactData } from '@/utils/chartUtils';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';

interface LoanImpactCardProps {
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
}

export const LoanImpactCard: React.FC<LoanImpactCardProps> = ({
  groupData,
  calculatedMetrics
}) => {
  const impactData = prepareImpactData(groupData);
  const isPositive = calculatedMetrics.netImpact >= 0;

  console.log('LoanImpactCard - impactData:', impactData);
  console.log('LoanImpactCard - calculatedMetrics:', calculatedMetrics);

  const tooltipContent = (
    <p>
      The net impact of your loan, calculated as the investment associated with rewards meals spent so far, 
      minus the cost of serving new customers, and missed revenue from existing customers
    </p>
  );

  return (
    <Card className="h-96 flex flex-col">
      <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
        <CardTitle className="text-xl font-semibold flex items-center justify-between">
          <span>Loan Impact</span>
          <ResponsiveTooltip content={tooltipContent}>
            <Info className="h-6 w-6 text-gray-500" />
          </ResponsiveTooltip>
        </CardTitle>
        <Separator className="mt-2" />
      </CardHeader>
      <CardContent className="flex-1 p-4 min-h-0 flex flex-col">
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <div className="flex-shrink-0 text-center min-w-[140px]">
            <div className="text-xl text-gray-600 mb-1">ROI</div>
            <div className="text-5xl font-bold text-blue-600">
              {calculatedMetrics.loanROI.toFixed(1)}%
            </div>
            <div className="text-xl font-semibold flex flex-col items-center gap-1 mt-2">
              <span>£{Math.abs(calculatedMetrics.netImpact).toLocaleString()}</span>
              <span className="text-xl text-gray-600">{isPositive ? 'Benefit' : 'Cost'}</span>
            </div>
          </div>
          <div className="flex-1 h-full min-w-0">
            <SimpleLoanImpactChart data={impactData} />
          </div>
        </div>
        <div className="flex-shrink-0 mt-4">
          <Separator className="mb-4" />
          <div className="text-xl text-gray-600 text-center">
            Shuffle's {isPositive ? 'benefit' : 'cost'} is £{Math.abs(calculatedMetrics.netImpact).toLocaleString()}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
