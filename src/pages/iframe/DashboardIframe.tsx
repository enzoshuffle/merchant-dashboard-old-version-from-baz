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

export const DashboardIframe: React.FC = () => {
  console.log('🔍 [DASHBOARD-IFRAME] Component mounted');
  console.log('🔍 [DASHBOARD-IFRAME] URL:', window.location.href);
  
  const { merchantCode } = useParams<{ merchantCode: string }>();
  console.log('🔍 [DASHBOARD-IFRAME] Merchant Code from params:', merchantCode);
  
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [loanEntities, setLoanEntities] = useState<LoanEntity[]>([]);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [groupData, setGroupData] = useState<GroupData | null>(null);
  const [calculatedMetrics, setCalculatedMetrics] = useState<CalculatedMerchantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDevMode, setIsDevMode] = useState(false);
  const [dashboardMerchantName, setDashboardMerchantName] = useState<string | null>(null);
  
  // Container dimension detection - use full screen for dev mode
  const { width, height } = useContainerDimensions(800, 600);
  const isFullScreen = isDevMode;
  console.log('🔍 [DASHBOARD-IFRAME] Container dimensions:', { width, height, isFullScreen });

  // Get company name from Softr context
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Accept messages from Softr domains or same origin
      const isSoftrOrigin = event.origin.includes('softr.app');
      const isSameOrigin = event.origin === window.location.origin;
      
      if (!isSoftrOrigin && !isSameOrigin) return;
      
      if (event.data.type === 'COMPANY_NAME') {
        console.log('🔍 [DASHBOARD-IFRAME] Company name received:', event.data.companyName);
        setCompanyName(event.data.companyName);
      }
    };

    window.addEventListener('message', handleMessage);
    
    // Also try to get company name from URL if available
    if (merchantCode && merchantCode !== 'auto') {
      setCompanyName(merchantCode);
    }

    // DEV MODE: If no company name after 3 seconds, enable dev mode
    const devModeTimer = setTimeout(() => {
      if (!companyName) {
        console.log('🔍 [DASHBOARD-IFRAME] No company name received, enabling dev mode');
        setIsDevMode(true);
      }
    }, 3000);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(devModeTimer);
    };
  }, [merchantCode, companyName]);

  // Load loan entities when company name is available
  useEffect(() => {
    if (!companyName && !isDevMode) return;

    const loadLoanEntities = async () => {
      try {
        setLoading(true);
        const testCompanyName = companyName || 'Bigger Boat Leisure'; // Default test company
        console.log('🔍 [DASHBOARD-IFRAME] Loading loan entities for company:', testCompanyName);
        
        const { loanEntities: entities, error } = await getAllLoanEntitiesForCompany(testCompanyName);
        
        if (error) {
          setError(error);
          setLoading(false);
          return;
        }

        console.log('🔍 [DASHBOARD-IFRAME] Loan entities loaded:', entities);
        setLoanEntities(entities);
        
        // Load data for the first (active) loan entity
        if (entities.length > 0) {
          await loadLoanEntityData(entities[0]);
        }
        
        setLoading(false);
      } catch (err) {
        console.error('Error loading loan entities:', err);
        setError('Failed to load loan entities');
        setLoading(false);
      }
    };

    loadLoanEntities();
  }, [companyName, isDevMode]);

  // Convert merchant code to dashboard merchant name when loan entities change
  useEffect(() => {
    const convertMerchantCode = async () => {
      if (loanEntities.length > 0 && activeTabIndex < loanEntities.length) {
        const currentLoanEntity = loanEntities[activeTabIndex];
        console.log('🔍 [DASHBOARD-IFRAME] Converting merchant code for:', currentLoanEntity.merchantCode);
        
        const dashboardName = await convertMerchantCodeToDashboardName(currentLoanEntity.merchantCode);
        console.log('🔍 [DASHBOARD-IFRAME] Converted to dashboard name:', dashboardName);
        setDashboardMerchantName(dashboardName);
      }
    };

    convertMerchantCode();
  }, [loanEntities, activeTabIndex]);

  // Load data for a specific loan entity
  const loadLoanEntityData = async (loanEntity: LoanEntity) => {
    try {
      console.log('🔍 [DASHBOARD-IFRAME] Loading data for loan entity:', loanEntity.merchant);
      
      const allGroupData = await fetchGroupData();
      const merchantData = allGroupData.find(
        item => item.Merchant === loanEntity.merchant
      );

      if (!merchantData) {
        console.error('🔍 [DASHBOARD-IFRAME] No group data found for merchant:', loanEntity.merchant);
        setError(`No group data found for merchant: ${loanEntity.merchant}`);
        return;
      }

      console.log('🔍 [DASHBOARD-IFRAME] Found merchant data:', merchantData);
      setGroupData(merchantData);
      
      // Calculate metrics
      const total = merchantData.LoanCompleted + merchantData.LoanRemaining;
      const percentLoanCompleted = total > 0 ? (merchantData.LoanCompleted / total) * 100 : 0;
      const loanROI = merchantData.GroupROI || 0;
      const netImpact = merchantData.NetCost || 0;
      
      console.log('🔍 [DASHBOARD-IFRAME] ROI calculation:', {
        GroupROI: merchantData.GroupROI,
        loanROI,
        netImpact
      });
      
      setCalculatedMetrics({
        percentLoanCompleted,
        loanROI,
        netImpact
      });
    } catch (err) {
      console.error('Error loading loan entity data:', err);
      setError('Failed to load loan entity data');
    }
  };

  // Handle tab change
  const handleTabChange = async (index: number) => {
    console.log('🔍 [DASHBOARD-IFRAME] Tab changed to index:', index);
    setActiveTabIndex(index);
    
    if (loanEntities[index]) {
      await loadLoanEntityData(loanEntities[index]);
    }
  };

  // Dev mode company selector
  const DevCompanySelector = () => {
    const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);
    const [loadingCompanies, setLoadingCompanies] = useState(true);

    // Load all available companies from clean_entity_mappings.json
    useEffect(() => {
      const loadCompanies = async () => {
        try {
          const response = await fetch('/data/clean_entity_mappings.json');
          const data = await response.json();
          const companies = data.entityMappings.map((mapping: any) => mapping.displayName);
          setAvailableCompanies(companies.sort());
        } catch (error) {
          console.error('Error loading companies:', error);
          // Fallback to hardcoded list
          setAvailableCompanies([
            'Bigger Boat Leisure',
            'DGB Bars Liverpool Limited', 
            'Pot Kettle Black',
            'Falafale'
          ]);
        } finally {
          setLoadingCompanies(false);
        }
      };

      loadCompanies();
    }, []);

    const handleCompanyChange = (company: string) => {
      setCompanyName(company);
      setLoading(true);
      setError(null);
    };


    return (
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
        <p className="text-sm text-blue-800 mb-2">🧪 Dev Mode - Select Test Company:</p>
        {loadingCompanies ? (
          <div className="text-sm text-blue-600">Loading companies...</div>
        ) : (
          <select
            value={companyName || ''}
            onChange={(e) => handleCompanyChange(e.target.value)}
            className="w-full p-2 border border-blue-300 rounded text-sm bg-white"
          >
            <option value="">Select a company...</option>
            {availableCompanies.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>
        )}
        <div className="mt-3 text-xs text-blue-600">
          {availableCompanies.length} companies available
        </div>
      </div>
    );
  };

  // Loading state
  if (loading) {
    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {isDevMode && <DevCompanySelector />}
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
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {isDevMode && <DevCompanySelector />}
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
  if (!companyName && !isDevMode) {
    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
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
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {isDevMode && <DevCompanySelector />}
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-gray-600">No data available for your company</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Show dashboard with data
  if (groupData && calculatedMetrics) {
    const total = groupData.LoanCompleted + groupData.LoanRemaining;

    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {/* Dev Mode Banner */}
          {isDevMode && <DevCompanySelector />}
          
          {/* Tabs */}
          <MerchantTabs
            loanEntities={loanEntities}
            activeTabIndex={activeTabIndex}
            onTabChange={handleTabChange}
          />
          
          {/* Dashboard Content */}
          <div className="flex-1 p-4 overflow-auto">
            {/* Top Row - Reward Meals and Pre-approved Loan */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              {/* Reward Meals Card */}
              <Card className="flex-1">
                <CardContent className="p-4 flex flex-col h-full font-onest">
                  {/* Title */}
                  <div className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] mb-3">
                    Reward Meals
                  </div>
                  
                  {/* Amounts */}
                  <div className="flex items-end gap-2 mb-3">
                    <div className="text-[#3f3d3b] text-[32px] font-semibold leading-10 tracking-[-1.28px]">
                      £{Math.round(groupData.LoanCompleted).toLocaleString()}
                    </div>
                    <div className="text-[#7f7871] text-base font-semibold leading-6 tracking-[-0.32px] pb-1">
                      /£{Math.round(total).toLocaleString()}
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="w-full h-2 bg-[#f0edeb] rounded-lg overflow-hidden">
                    <div 
                      className="h-full bg-[#109317] rounded-lg transition-all duration-300"
                      style={{ 
                        width: `${calculatedMetrics.percentLoanCompleted}%`,
                        minWidth: '0%',
                        maxWidth: '100%'
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Pre-approved Loan Card */}
              <PreapprovedLoanCard groupData={groupData} />
            </div>

            {/* Second Row - Shuffle's Impact */}
            <div className="mb-6">
              <Card className="flex-1">
                <CardHeader className="pb-2 pt-3 px-4">
                  <CardTitle className="text-xl font-bold text-gray-800 flex items-center justify-between">
                    <span>Shuffle's Impact</span>
                    <ResponsiveTooltip content="The net impact of your loan, calculated as the investment associated with rewards meals spent so far, minus the cost of serving new customers, and missed revenue from existing customers">
                      <Info className="h-5 w-5 text-gray-500" />
                    </ResponsiveTooltip>
                  </CardTitle>
                  <Separator className="mt-2" />
                </CardHeader>
                <CardContent className="flex-1 p-4 min-h-0 flex flex-col">
                  <div className="flex-1 h-full min-w-0 mb-4">
                    <ShuffleImpactChart groupData={groupData} />
                  </div>
                  <div className="flex-shrink-0">
                    <div className="text-lg text-gray-600 text-center mb-2">
                      {calculatedMetrics.netImpact >= 0 ? (
                        `Shuffle drives net new growth for your business, with you being net positive £${Math.round(calculatedMetrics.netImpact).toLocaleString()}`
                      ) : (
                        `Shuffle has a net cost of £${Math.round(Math.abs(calculatedMetrics.netImpact)).toLocaleString()}`
                      )}
                    </div>
                    <div className="text-lg text-gray-600 text-center">
                      {calculatedMetrics.netImpact >= 0 ? (
                        `Shuffle has an ${Math.round(calculatedMetrics.loanROI * 100)}% ROI on your business`
                      ) : (
                        `This means a net loan cost of ${Math.round(Math.abs(calculatedMetrics.loanROI * 100))}%`
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Third Row - Direct Debit Dashboard */}
            <div className="mb-6">
              <DirectDebitDashboard merchantName={dashboardMerchantName || ''} />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return null;
};
