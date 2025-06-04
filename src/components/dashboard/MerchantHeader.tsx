
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface MerchantInfo {
  name: string;
  linkId: string;
  totalTransactions: number;
  totalRevenue: number;
}

interface MerchantHeaderProps {
  merchantInfo: MerchantInfo | null;
  linkID: string | null;
}

export const MerchantHeader: React.FC<MerchantHeaderProps> = ({ merchantInfo, linkID }) => {
  if (!merchantInfo) return null;

  return (
    <Card className="bg-gradient-to-r from-blue-600 to-purple-600 text-white border-0 shadow-2xl">
      <CardContent className="p-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0">
          <div>
            <h1 className="text-4xl font-bold mb-2">{merchantInfo.name}</h1>
            <p className="text-blue-100 text-lg">Merchant Dashboard</p>
            <Badge variant="secondary" className="mt-2 bg-white/20 text-white border-0">
              Link ID: {linkID}
            </Badge>
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold">
              ${merchantInfo.totalRevenue.toFixed(2)}
            </div>
            <p className="text-blue-100">Total Revenue</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
