import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';
import { HalfCircleProgressChart } from '@/components/charts/HalfCircleProgressChart';
import { ShuffleImpactChart } from '@/components/charts/ShuffleImpactChart';
import { PreapprovedLoanCard } from '@/components/dashboard/PreapprovedLoanCard';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { useContainerDimensions } from '@/utils/iframeUtils';
import { getAllLoanEntitiesForCompany, LoanEntity, convertMerchantCodeToDashboardName } from '@/services/merchantLookup';
import { fetchGroupData } from '@/utils/csvDataService';
import { DirectDebitDashboard } from '@/components/dashboard/DirectDebitDashboard';
import { MerchantTabs } from '@/components/dashboard/MerchantTabs'; 

export const CleanDashboardIframe: React.FC = () => {
  console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Component mounted');
  console.log('🔍 [CLEAN-DASHBOARD-IFRAME] URL:', window.location.href);
  
  const { merchantCode } = useParams<{ merchantCode: string }>();
  console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Merchant Code from params:', merchantCode);
  
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [loanEntities, setLoanEntities] = useState<LoanEntity[]>([]);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [groupData, setGroupData] = useState<GroupData | null>(null);
  const [calculatedMetrics, setCalculatedMetrics] = useState<CalculatedMerchantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboardMerchantName, setDashboardMerchantName] = useState<string | null>(null);
  
  // Container dimension detection - always use iframe dimensions for clean dashboard
  const { width, height } = useContainerDimensions(800, 600);
  console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Container dimensions:', { width, height });

  // Get company name from Softr context
  useEffect(() => {
    console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Setting up message listener');
    
    const handleMessage = (event: MessageEvent) => {
      console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Message received:', event);
      console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Event origin:', event.origin);
      console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Window origin:', window.location.origin);
      
      // Accept messages from Softr domains or same origin
      const isSoftrOrigin = event.origin.includes('softr.app');
      const isSameOrigin = event.origin === window.location.origin;
      
      if (!isSoftrOrigin && !isSameOrigin) {
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Origin not trusted, ignoring message');
        return;
      }
      
      if (event.data.type === 'COMPANY_NAME') {
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Company name received:', event.data.companyName);
        setCompanyName(event.data.companyName);
      }
    };

    window.addEventListener('message', handleMessage);
    
    // Add a timeout to show loading state if no message received
    const timeout = setTimeout(() => {
      console.log('🔍 [CLEAN-DASHBOARD-IFRAME] No company name received after 5 seconds');
      if (!companyName) {
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Still no company name, showing waiting state');
      }
    }, 5000);
    
    // For testing: try to get company name from URL params or other sources
    const urlParams = new URLSearchParams(window.location.search);
    const testCompany = urlParams.get('company');
    if (testCompany) {
      console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Found test company in URL:', testCompany);
      setCompanyName(testCompany);
    }
    
    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(timeout);
    };
  }, [companyName]);

  // Load loan entities when company name changes
  useEffect(() => {
    if (!companyName) return;

    const loadLoanEntities = async () => {
      setLoading(true);
      setError(null);
      
      try {
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Loading loan entities for:', companyName);
        const result = await getAllLoanEntitiesForCompany(companyName);
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Found loan entities result:', result);
        
        if (result.error) {
          setError(result.error);
          setLoanEntities([]);
        } else {
          setLoanEntities(result.loanEntities);
          
          if (result.loanEntities.length > 0) {
            setActiveTabIndex(0);
            setDashboardMerchantName(result.loanEntities[0].merchant);
          }
        }
      } catch (err) {
        console.error('🔍 [CLEAN-DASHBOARD-IFRAME] Error loading loan entities:', err);
        setError('Failed to load loan data');
        setLoanEntities([]);
      } finally {
        setLoading(false);
      }
    };

    loadLoanEntities();
  }, [companyName]);

  // Load group data when dashboard merchant changes
  useEffect(() => {
    if (!dashboardMerchantName) return;

    const loadGroupData = async () => {
      try {
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Loading group data for:', dashboardMerchantName);
        const data = await fetchGroupData(dashboardMerchantName);
        console.log('🔍 [CLEAN-DASHBOARD-IFRAME] Group data loaded:', data);
        
        setGroupData(data);
        setCalculatedMetrics(data.calculatedMetrics);
      } catch (err) {
        console.error('🔍 [CLEAN-DASHBOARD-IFRAME] Error loading group data:', err);
        setError('Failed to load group data');
      }
    };

    loadGroupData();
  }, [dashboardMerchantName]);

  // Handle tab changes
  const handleTabChange = (index: number) => {
    setActiveTabIndex(index);
    if (loanEntities[index]) {
      setDashboardMerchantName(loanEntities[index].merchant);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="p-2" style={{ width, height }}>
        <Card className="h-full flex flex-col">
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-800 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading dashboard...</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="p-2" style={{ width, height }}>
        <Card className="h-full flex flex-col">
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-red-600 mb-2">Error</p>
              <p className="text-gray-600 text-sm">{error}</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // No company match
  if (!companyName) {
    return (
      <div className="p-2" style={{ width, height }}>
        <Card className="h-full flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-600">Waiting for company information...</p>
            <p className="text-gray-500 text-sm mt-2">This iframe requires company name from Softr context</p>
          </div>
        </Card>
      </div>
    );
  }

  // No loan entities found
  if (loanEntities.length === 0) {
    return (
      <div className="p-2" style={{ width, height }}>
        <Card className="h-full flex flex-col">
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-gray-600">No data available for your company</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Main dashboard content
  return (
    <div className="p-2" style={{ width, height }}>
      <Card className="h-full flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-4xl-custom font-bold text-gray-800 flex items-center justify-between">
            <span>Merchant Dashboard</span>
            <ResponsiveTooltip content="Clean dashboard view without development tools">
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>

        <CardContent className="flex-1 flex flex-col overflow-hidden px-4 pb-4">
          {/* Merchant Tabs */}
          <MerchantTabs
            loanEntities={loanEntities}
            activeTabIndex={activeTabIndex}
            onTabChange={handleTabChange}
          />

          {/* Dashboard Content */}
          <div className="flex-1 overflow-hidden">
            {activeTabIndex === 0 && groupData && calculatedMetrics && (
              <div className="h-full flex flex-col">
                {/* Loan Balance Chart */}
                <div className="flex-shrink-0 mb-4">
                  <HalfCircleProgressChart
                    data={calculatedMetrics}
                    width={width - 32}
                    height={120}
                  />
                </div>

                {/* Preapproved Loan Card */}
                <div className="flex-shrink-0 mb-4">
                  <PreapprovedLoanCard
                    merchantName={dashboardMerchantName || ''}
                    groupData={groupData}
                  />
                </div>

                {/* Shuffle Impact Chart */}
                <div className="flex-1 min-h-0">
                  <ShuffleImpactChart
                    data={groupData}
                    width={width - 32}
                    height={height - 300}
                  />
                </div>
              </div>
            )}

            {/* Direct Debit Tab */}
            {activeTabIndex === 1 && (
              <div className="h-full">
                <DirectDebitDashboard
                  merchantName={dashboardMerchantName || ''}
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
