
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GroupData } from '@/types/merchant';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface BorrowMoreCardProps {
  groupData: GroupData;
}

export const BorrowMoreCard: React.FC<BorrowMoreCardProps> = ({ groupData }) => {
  const isPreapproved = groupData.Preapproved === 'Yes';

  return (
    <Card className="h-80 flex flex-col">
      <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
        <CardTitle className="text-2xl font-semibold flex items-center gap-2">
          Borrow More
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-6 w-6 text-gray-500" />
              </TooltipTrigger>
              <TooltipContent>
                <p>Check your borrowing eligibility</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col justify-between flex-1 p-4">
        {isPreapproved ? (
          <>
            <div className="text-center flex-grow flex flex-col justify-center">
              <div className="text-lg font-medium text-gray-700 mb-2">
                You are pre-approved for
              </div>
              <div className="text-2xl font-bold text-green-600">
                £{groupData.PreapprovedLoan.toLocaleString()}
              </div>
            </div>
            <Button className="w-full bg-green-600 hover:bg-green-700">
              Apply Now
            </Button>
          </>
        ) : (
          <>
            <div className="text-center flex-grow flex flex-col justify-center">
              <div className="text-lg font-medium text-gray-700">
                You are not pre-approved to borrow more
              </div>
            </div>
            <Button variant="outline" className="w-full">
              Learn More
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
};
