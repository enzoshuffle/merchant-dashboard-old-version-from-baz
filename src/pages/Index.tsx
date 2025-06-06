
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MerchantDataTable } from '@/components/dashboard/MerchantDataTable';
import { PreapprovalSection } from '@/components/dashboard/PreapprovalSection';
import { BrandDataSection } from '@/components/dashboard/BrandDataSection';
import { useNewMerchantData } from '@/hooks/useNewMerchantData';

const Index = () => {
  const [searchParams] = useSearchParams();
  const linkID = searchParams.get('linkID');
  
  const { dashboardData, calculatedMetrics, loading, error } = useNewMerchantData(linkID);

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
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-20 w-full" />
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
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

  if (!dashboardData || !calculatedMetrics) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center font-onest">
        <Card className="w-full max-w-md mx-4 border-0 shadow-lg">
          <CardContent className="text-center p-6">
            <p className="text-gray-600">No data available for this merchant.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 font-onest">
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {/* Merchant Data Table */}
        <MerchantDataTable 
          merchantName={dashboardData.merchantName}
          groupData={dashboardData.groupData}
          calculatedMetrics={calculatedMetrics}
        />
        
        {/* Preapproval Section (conditional) */}
        <PreapprovalSection groupData={dashboardData.groupData} />
        
        {/* Brand Data Section */}
        <BrandDataSection brands={dashboardData.brands} />
      </div>
    </div>
  );
};

export default Index;
