
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { DashboardStats } from '@/components/dashboard/DashboardStats';
import { TransactionChart } from '@/components/dashboard/TransactionChart';
import { MerchantHeader } from '@/components/dashboard/MerchantHeader';
import { useMerchantData } from '@/hooks/useMerchantData';

const Index = () => {
  const [searchParams] = useSearchParams();
  const linkID = searchParams.get('linkID');
  
  const { merchantData, transactions, loading, error, merchantInfo } = useMerchantData(linkID);

  if (!linkID) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center font-onest">
        <Card className="w-full max-w-md mx-4 border-0 shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-800">
              Merchant Dashboard
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-600 mb-4">
              Please provide a valid link ID in the URL to access your merchant dashboard.
            </p>
            <p className="text-sm text-gray-500">
              Format: /?linkID=your-link-id
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 font-onest">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-20 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center font-onest">
        <Card className="w-full max-w-md mx-4 border-0 shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-red-800">
              Error Loading Dashboard
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button 
              onClick={() => window.location.reload()} 
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 font-onest">
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        <MerchantHeader merchantInfo={merchantInfo} linkID={linkID} />
        
        <DashboardStats transactions={transactions} />
        
        <TransactionChart transactions={transactions} />
      </div>
    </div>
  );
};

export default Index;
