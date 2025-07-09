
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { HalfCircleProgressChart } from '@/components/charts/HalfCircleProgressChart';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';

interface LoanRemainingCardProps {
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
}

export const LoanRemainingCard: React.FC<LoanRemainingCardProps> = ({
  groupData,
  calculatedMetrics
}) => {
  const total = groupData.LoanCompleted + groupData.LoanRemaining;

  const tooltipContent = (
    <p>Track your loan completion progress</p>
  );

  return (
    <Card className="h-96 flex flex-col">
      <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
        <CardTitle className="text-4xl-custom font-bold text-gray-800 flex items-center justify-between">
          <span>Advance Remaining</span>
          <ResponsiveTooltip content={tooltipContent}>
            <Info className="h-6 w-6 text-gray-500" />
          </ResponsiveTooltip>
        </CardTitle>
        <Separator className="mt-2" />
      </CardHeader>
      <CardContent className="p-0 px-4 flex-1 flex flex-col">
        <div className="flex-1">
          <HalfCircleProgressChart
            percentage={calculatedMetrics.percentLoanCompleted}
            completed={groupData.LoanCompleted}
            total={total}
          />
        </div>
        <div className="flex-shrink-0 pb-4">
          <Separator className="mb-4" />
          <div className="text-xl text-gray-600 text-center">
            You've got £{Math.round(2 * groupData.LoanRemaining).toLocaleString()} reward meals remaining
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
