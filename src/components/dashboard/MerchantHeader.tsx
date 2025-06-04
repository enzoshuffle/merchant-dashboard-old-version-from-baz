
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MerchantInfo } from '@/types/merchant';
import { MerchantSwitcher } from './MerchantSwitcher';

interface MerchantHeaderProps {
  merchantInfo: MerchantInfo | null;
  linkID: string;
}

export const MerchantHeader = ({ merchantInfo, linkID }: MerchantHeaderProps) => {
  return (
    <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-xl">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              {merchantInfo?.name || 'Merchant Dashboard'}
            </CardTitle>
            <p className="text-gray-600 mt-2">Analytics Dashboard</p>
          </div>
          <MerchantSwitcher currentMerchant={merchantInfo?.name} />
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <p className="text-2xl font-bold text-blue-600">
              {merchantInfo?.totalTransactions || 0}
            </p>
            <p className="text-sm text-gray-500">Total Records</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-green-600">
              ${merchantInfo?.totalRevenue?.toFixed(2) || '0.00'}
            </p>
            <p className="text-sm text-gray-500">Total Impact</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-purple-600">
              {linkID}
            </p>
            <p className="text-sm text-gray-500">Link ID</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
