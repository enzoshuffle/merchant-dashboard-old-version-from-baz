
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SimpleLoanImpactChart } from '@/components/charts/SimpleLoanImpactChart';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { prepareImpactData } from '@/utils/chartUtils';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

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

  return (
    <Card className="h-80 flex flex-col">
      <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
        <CardTitle className="text-2xl font-semibold flex items-center gap-2">
          Loan Impact
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-6 w-6 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>The net impact of your loan, calculated as the investment associated with rewards meals spent so far, minus the cost of serving new customers, and missed revenue from existing customers</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-4 min-h-0">
        <div className="flex items-center gap-4 h-full min-w-0">
          <div className="flex-shrink-0 text-center min-w-[140px]">
            <div className="text-base text-gray-600 mb-1">ROI</div>
            <div className="text-3xl font-bold text-blue-600">
              {calculatedMetrics.loanROI.toFixed(1)}%
            </div>
            <div className="text-lg font-semibold flex flex-col items-center gap-1 mt-2">
              <span>£{Math.abs(calculatedMetrics.netImpact).toLocaleString()}</span>
              <span className="text-sm text-gray-600">{isPositive ? 'Benefit' : 'Cost'}</span>
            </div>
          </div>
          <div className="flex-1 h-full min-w-0">
            <SimpleLoanImpactChart data={impactData} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
