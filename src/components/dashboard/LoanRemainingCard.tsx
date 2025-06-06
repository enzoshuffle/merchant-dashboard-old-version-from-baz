
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { HalfCircleProgressChart } from '@/components/charts/HalfCircleProgressChart';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface LoanRemainingCardProps {
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
}

export const LoanRemainingCard: React.FC<LoanRemainingCardProps> = ({
  groupData,
  calculatedMetrics
}) => {
  const total = groupData.LoanCompleted + groupData.LoanRemaining;

  return (
    <Card className="h-80">
      <CardHeader className="pb-2">
        <CardTitle className="text-2xl font-semibold flex items-center gap-2">
          Loan Remaining
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-6 w-6 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>Track your loan completion progress</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center justify-center pt-2 pb-6 flex-1">
        <HalfCircleProgressChart
          percentage={calculatedMetrics.percentLoanCompleted}
          completed={groupData.LoanCompleted}
          total={total}
        />
      </CardContent>
    </Card>
  );
};
