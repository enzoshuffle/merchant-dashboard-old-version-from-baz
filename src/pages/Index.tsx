
import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { LoadingProgress } from '@/components/ui/loading-progress';
import { WelcomeHeader } from '@/components/dashboard/WelcomeHeader';
import { DashboardTabs } from '@/components/dashboard/DashboardTabs';
import { LastUpdatedPill } from '@/components/dashboard/LastUpdatedPill';
import { useNewMerchantData } from '@/hooks/useNewMerchantData';

const Index = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const linkID = searchParams.get('linkID');
  const tabParam = searchParams.get('tab');
  const contentRef = useRef<HTMLDivElement>(null);
  
  const { dashboardData, calculatedMetrics, loading, error, loadingState } = useNewMerchantData(linkID);
  
  // Default to 'overview' tab if no tab specified
  const [activeTab, setActiveTab] = useState(tabParam || 'overview');

  // Update URL when tab changes and scroll to top
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set('tab', tab);
    setSearchParams(newSearchParams);
    
    // Auto-scroll to top of content
    if (contentRef.current) {
      contentRef.current.scrollIntoView({ 
        behavior: 'smooth',
        block: 'start'
      });
    }
  };

  // Sync tab with URL param on mount
  useEffect(() => {
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  if (!linkID) {
    return (
      <div className="min-h-screen bg-gray-50 font-onest">
        <LastUpdatedPill linkId={linkID} variant="fixed" />
        <div className="flex items-center justify-center min-h-screen">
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
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 font-onest">
        <LastUpdatedPill linkId={linkID} variant="fixed" />
        <div className="flex items-center justify-center min-h-screen">
          <Card className="w-full max-w-lg mx-4 border-0 shadow-lg">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl font-bold text-gray-800">
                Loading Dashboard
              </CardTitle>
            </CardHeader>
            <CardContent className="p-8">
              <LoadingProgress 
                stage={loadingState.stage}
                progress={loadingState.progress}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 font-onest">
        <LastUpdatedPill linkId={linkID} variant="fixed" />
        <div className="flex items-center justify-center min-h-screen">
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
      </div>
    );
  }

  if (!dashboardData || !calculatedMetrics) {
    return (
      <div className="min-h-screen bg-gray-50 font-onest">
        <LastUpdatedPill linkId={linkID} variant="fixed" />
        <div className="flex items-center justify-center min-h-screen">
          <Card className="w-full max-w-md mx-4 border-0 shadow-lg">
            <CardContent className="text-center p-6">
              <p className="text-gray-600">No data available for this merchant.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 font-onest">
      {/* Sticky header section with tabs */}
      <div className="sticky top-0 z-20 bg-gray-50/95 backdrop-blur-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6">
          <WelcomeHeader merchantName={dashboardData.merchantName} />
          <div className="flex justify-end mb-2">
            <LastUpdatedPill linkId={linkID} variant="relative" />
          </div>
          
          {/* Tabs navigation */}
          <DashboardTabs
            groupData={dashboardData.groupData}
            calculatedMetrics={calculatedMetrics}
            brands={dashboardData.brands}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            isHeaderTabs={true}
            merchantName={dashboardData.merchantName}
          />
        </div>
      </div>
      
      {/* Content section */}
      <div className="max-w-7xl mx-auto px-6" ref={contentRef}>
        <DashboardTabs
          groupData={dashboardData.groupData}
          calculatedMetrics={calculatedMetrics}
          brands={dashboardData.brands}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          isHeaderTabs={false}
          merchantName={dashboardData.merchantName}
        />
      </div>
    </div>
  );
};

export default Index;
