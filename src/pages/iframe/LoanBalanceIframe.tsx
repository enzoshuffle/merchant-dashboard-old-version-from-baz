import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { HalfCircleProgressChart } from '@/components/charts/HalfCircleProgressChart';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { getCompanyNameFromSoftr, useContainerDimensions } from '@/utils/iframeUtils';
import { lookupMerchantByCompany } from '@/services/merchantLookup';
import { fetchGroupData } from '@/utils/csvDataService';

interface MerchantMatch {
  merchantCode: string;
  linkId: string;
  airtableName: string;
  merchant: string;
}

export const LoanBalanceIframe: React.FC = () => {
  console.log('🔍 [LOAN-BALANCE] Component mounted');
  console.log('🔍 [LOAN-BALANCE] URL:', window.location.href);
  console.log('🔍 [LOAN-BALANCE] User Agent:', navigator.userAgent);
  console.log('🔍 [LOAN-BALANCE] Referrer:', document.referrer);
  
  const { merchantCode } = useParams<{ merchantCode: string }>();
  console.log('🔍 [LOAN-BALANCE] Merchant Code from params:', merchantCode);
  
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [merchantMatches, setMerchantMatches] = useState<MerchantMatch[]>([]);
  const [selectedMerchant, setSelectedMerchant] = useState<MerchantMatch | null>(null);
  const [groupData, setGroupData] = useState<GroupData | null>(null);
  const [calculatedMetrics, setCalculatedMetrics] = useState<CalculatedMerchantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Container dimension detection
  const { width, height } = useContainerDimensions(400, 400);
  console.log('🔍 [LOAN-BALANCE] Container dimensions:', { width, height });

  // Get company name from Softr context
  useEffect(() => {
    console.log('🔍 [LOAN-BALANCE] Attempting to detect company name...');
    console.log('🔍 [LOAN-BALANCE] window.logged_in_user:', window.logged_in_user);
    
    // Listen for postMessage from Softr
    const handleMessage = (event: MessageEvent) => {
      console.log('🔍 [LOAN-BALANCE] Received postMessage:', event);
      
      // Only accept messages from Softr origin
      if (event.origin !== 'https://benita9845.preview.softr.app') {
        console.log('🔍 [LOAN-BALANCE] Ignoring message from non-Softr origin:', event.origin);
        return;
      }
      
      if (event.data && event.data.type === 'COMPANY_NAME' && event.data.companyName) {
        console.log('🔍 [LOAN-BALANCE] Received company name via postMessage:', event.data.companyName);
        setCompanyName(event.data.companyName);
        setError(null); // Clear any previous errors
        setLoading(false); // Stop loading since we have the company name
      }
    };
    
    // Add postMessage listener
    window.addEventListener('message', handleMessage);
    
    // Try direct detection as fallback
    const name = getCompanyNameFromSoftr();
    console.log('🔍 [LOAN-BALANCE] Direct detection result:', name);
    
    if (name) {
      setCompanyName(name);
      setLoading(false);
    } else {
      console.log('🔍 [LOAN-BALANCE] No company name detected directly, waiting for postMessage...');
      // Don't set error yet - wait for postMessage
    }
    
    // Cleanup listener
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  // Lookup merchant data when company name is available
  useEffect(() => {
    if (!companyName) return;

    const lookupMerchant = async () => {
      console.log('🔍 [LOAN-BALANCE] Looking up merchant for company:', companyName);
      
      try {
        const { matches, error: lookupError } = await lookupMerchantByCompany(companyName);
        console.log('🔍 [LOAN-BALANCE] Merchant lookup result:', { matches, error: lookupError });
        
        if (lookupError) {
          console.error('❌ [LOAN-BALANCE] Merchant lookup error:', lookupError);
          setError(lookupError);
          setLoading(false);
          return;
        }

        if (matches.length === 0) {
          console.warn('⚠️ [LOAN-BALANCE] No merchants found for company:', companyName);
          setError(`No data available for company: ${companyName}`);
          setLoading(false);
          return;
        }

        console.log('🔍 [LOAN-BALANCE] Found merchants:', matches);
        setMerchantMatches(matches);
        
        // Auto-select first merchant if only one match
        if (matches.length === 1) {
          console.log('🔍 [LOAN-BALANCE] Auto-selecting single merchant:', matches[0]);
          setSelectedMerchant(matches[0]);
        } else if (merchantCode && merchantCode !== 'auto') {
          // Try to find merchant by code
          const match = matches.find(m => m.merchantCode === merchantCode);
          if (match) {
            console.log('🔍 [LOAN-BALANCE] Selected merchant by code:', match);
            setSelectedMerchant(match);
          } else {
            console.log('🔍 [LOAN-BALANCE] Merchant code not found, using first:', matches[0]);
            setSelectedMerchant(matches[0]); // Fallback to first
          }
        } else {
          console.log('🔍 [LOAN-BALANCE] Using first merchant as default:', matches[0]);
          setSelectedMerchant(matches[0]); // Default to first
        }
      } catch (error) {
        console.error('❌ [LOAN-BALANCE] Error looking up merchant:', error);
        setError('Failed to lookup merchant data');
        setLoading(false);
      }
    };

    lookupMerchant();
  }, [companyName, merchantCode]);

  // Fetch group data when merchant is selected
  useEffect(() => {
    if (!selectedMerchant) return;

    const fetchData = async () => {
      try {
        const allGroupData = await fetchGroupData();
        const merchantData = allGroupData.find(
          item => item.Merchant === selectedMerchant.merchant
        );

        if (!merchantData) {
          setError(`No group data found for merchant: ${selectedMerchant.merchant}`);
          setLoading(false);
          return;
        }

        setGroupData(merchantData);

        // Calculate metrics (simplified version)
        const total = merchantData.LoanCompleted + merchantData.LoanRemaining;
        const percentCompleted = total > 0 ? (merchantData.LoanCompleted / total) * 100 : 0;
        
        setCalculatedMetrics({
          percentLoanCompleted: percentCompleted,
          loanROI: merchantData.GroupROI || 0,
          netImpact: merchantData.NetCost || 0
        });

        setLoading(false);
      } catch (error) {
        console.error('Error fetching group data:', error);
        setError('Failed to fetch merchant data');
        setLoading(false);
      }
    };

    fetchData();
  }, [selectedMerchant]);

  // Show merchant selector if multiple matches
  if (merchantMatches.length > 1 && !selectedMerchant) {
    return (
      <div className="p-4 bg-white rounded-lg border">
        <h3 className="text-lg font-semibold mb-3">Select Merchant</h3>
        <p className="text-sm text-gray-600 mb-4">
          Multiple merchants found for {companyName}. Please select one:
        </p>
        <div className="space-y-2">
          {merchantMatches.map((match) => (
            <button
              key={match.merchantCode}
              onClick={() => setSelectedMerchant(match)}
              className="w-full p-3 text-left border rounded-lg hover:bg-gray-50 transition-colors"
            >
              <div className="font-medium">{match.merchant}</div>
              <div className="text-sm text-gray-500">{match.airtableName}</div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Show loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-2"></div>
          <p className="text-gray-600">Loading merchant data...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center p-4">
          <div className="text-red-500 text-4xl mb-2">⚠️</div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Unable to Load Data</h3>
          <p className="text-gray-600 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  // Show loan balance data
  if (groupData && calculatedMetrics) {
    const total = groupData.LoanCompleted + groupData.LoanRemaining;

    return (
      <div style={{ width, height }} className="p-2">
        <Card className="h-full flex flex-col">
          <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
            <CardTitle className="text-2xl font-bold text-gray-800">
              Reward Meals
            </CardTitle>
            <Separator className="mt-2" />
          </CardHeader>
          <CardContent className="p-0 px-4 flex-1 flex flex-col">
            <div className="flex-1">
              <HalfCircleProgressChart
                percentage={calculatedMetrics.percentLoanCompleted}
                completed={groupData.LoanCompleted}
                total={total}
              />
            </div>
            <div className="flex-shrink-0 pb-4">
              <Separator className="mb-4" />
              <div className="text-lg text-gray-600 text-center">
                You've got £{Math.round(groupData.LoanRemaining).toLocaleString()} reward meals remaining
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
};
