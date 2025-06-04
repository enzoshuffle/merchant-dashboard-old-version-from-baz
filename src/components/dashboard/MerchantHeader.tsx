
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MerchantInfo } from '@/types/merchant';

interface MerchantHeaderProps {
  merchantInfo: MerchantInfo | null;
  linkID: string;
}

export const MerchantHeader = ({ merchantInfo, linkID }: MerchantHeaderProps) => {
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
          <p className="text-4xl font-bold text-shuffle-teal mb-2">
            {merchantInfo?.totalTransactions || 0}
          </p>
          <p className="text-gray-500 text-sm uppercase tracking-wide">Total Records</p>
        </div>
        <div className="text-center">
          <p className="text-4xl font-bold text-shuffle-teal mb-2">
            £{merchantInfo?.totalRevenue?.toFixed(2) || '0.00'}
          </p>
          <p className="text-gray-500 text-sm uppercase tracking-wide">Total Impact</p>
        </div>
      </div>
    </div>
  );
};
