
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { DashboardStats } from '@/components/dashboard/DashboardStats';
import { TransactionChart } from '@/components/dashboard/TransactionChart';
import { TransactionTable } from '@/components/dashboard/TransactionTable';
import { MerchantHeader } from '@/components/dashboard/MerchantHeader';
import { useMerchantData } from '@/hooks/useMerchantData';

const Index = () => {
  const [searchParams] = useSearchParams();
  const linkID = searchParams.get('linkID');
  
  const { merchantData, transactions, loading, error, merchantInfo } = useMerchantData(linkID);

  if (!linkID) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md mx-4">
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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <Skeleton className="h-20 w-full" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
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
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center">
        <Card className="w-full max-w-md mx-4">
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        <MerchantHeader merchantInfo={merchantInfo} linkID={linkID} />
        
        <DashboardStats transactions={transactions} />
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <TransactionChart transactions={transactions} />
          <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-xl font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {transactions.slice(0, 5).map((transaction, index) => (
                  <div key={index} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-800">{transaction.Description || 'Transaction'}</p>
                      <p className="text-sm text-gray-500">{transaction.Date}</p>
                    </div>
                    <span className="font-semibold text-green-600">
                      ${parseFloat(transaction.Amount || '0').toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <TransactionTable transactions={transactions} />
      </div>
    </div>
  );
};

export default Index;
