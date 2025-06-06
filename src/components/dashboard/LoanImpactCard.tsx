
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ImpactBarChart } from '@/components/charts/ImpactBarChart';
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

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          Loan Impact
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>View the financial impact of your loan</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-3xl font-bold text-blue-600">
              {calculatedMetrics.loanROI.toFixed(1)}%
            </div>
            <div className="text-lg font-semibold">
              £{Math.abs(calculatedMetrics.netImpact).toLocaleString()}
            </div>
            <div className="text-sm text-gray-600">
              {isPositive ? 'Benefit' : 'Cost'}
            </div>
          </div>
        </div>
        <ImpactBarChart data={impactData} />
        <Button variant="outline" className="w-full">
          View Analysis
        </Button>
      </CardContent>
    </Card>
  );
};
