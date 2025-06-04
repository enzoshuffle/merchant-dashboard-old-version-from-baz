
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { MerchantInfo } from '@/types/merchant';

interface MerchantHeaderProps {
  merchantInfo: MerchantInfo | null;
  linkID: string;
}

export const MerchantHeader = ({ merchantInfo, linkID }: MerchantHeaderProps) => {
  console.log('MerchantHeader rendering with merchantInfo:', merchantInfo);
  
  return (
    <div className="bg-white rounded-lg border-0 shadow-sm p-6">
      <div className="mb-6">
        <h1 className="text-4xl font-bold text-gray-900 mb-2">
          Welcome back, {merchantInfo?.name || 'Merchant'}
        </h1>
        <p className="text-gray-600 text-lg">Merchant Success Dashboard</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="text-center">
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <div className="cursor-help hover:bg-gray-50 p-2 rounded transition-colors">
                <p className="text-4xl font-bold text-shuffle-teal mb-2">
                  £{merchantInfo?.fiveMonthShuffleSpend?.toFixed(2) || '0.00'}
                </p>
                <p className="text-gray-500 text-sm uppercase tracking-wide">5 month Shuffle Spend</p>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p>Value of Reward Meals in last 5 months</p>
            </TooltipContent>
          </Tooltip>
        </div>
        <div className="text-center">
          <Tooltip delayDuration={300}>
            <TooltipTrigger asChild>
              <div className="cursor-help hover:bg-gray-50 p-2 rounded transition-colors">
                <p className="text-4xl font-bold text-shuffle-teal mb-2">
                  £{merchantInfo?.totalCost?.toFixed(2) || '0.00'}
                </p>
                <p className="text-gray-500 text-sm uppercase tracking-wide">Total Cost</p>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-xs">
              <p>Net Cost of Shuffle. Positive = net benefit</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
};
