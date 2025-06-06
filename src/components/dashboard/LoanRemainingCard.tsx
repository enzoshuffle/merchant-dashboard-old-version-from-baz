
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          Loan Remaining
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-4 w-4 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>Track your loan completion progress</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-center space-y-4">
        <HalfCircleProgressChart
          percentage={calculatedMetrics.percentLoanCompleted}
          completed={groupData.LoanCompleted}
          total={total}
        />
        <Button variant="outline" className="w-full">
          View Details
        </Button>
      </CardContent>
    </Card>
  );
};
