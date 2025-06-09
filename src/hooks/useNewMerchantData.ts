
import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import { MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { findMerchantByLinkId, fetchMerchantDashboardData, calculateMerchantMetrics } from '@/utils/newMerchantDataProcessor';
import { useLoadingProgress } from './useLoadingProgress';

export const useNewMerchantData = (linkID: string | null) => {
  const [dashboardData, setDashboardData] = useState<MerchantDashboardData | null>(null);
  const [calculatedMetrics, setCalculatedMetrics] = useState<CalculatedMerchantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { loadingState, updateProgress, resetProgress } = useLoadingProgress();

  useEffect(() => {
    if (!linkID) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      const overallStartTime = performance.now();
      console.log(`🎯 [TIMING] Starting complete dashboard load for linkID: ${linkID}`);
      
      try {
        setLoading(true);
        setError(null);
        resetProgress();

        // Stage 1: Finding merchant
        updateProgress('Looking up merchant...', 10);
        const merchantLookupStart = performance.now();
        const merchantName = await findMerchantByLinkId(linkID);
        const merchantLookupEnd = performance.now();
        console.log(`⏱️ [TIMING] Merchant lookup completed in: ${(merchantLookupEnd - merchantLookupStart).toFixed(2)}ms`);
        
        // Stage 2: Fetching dashboard data
        updateProgress('Fetching merchant data...', 40);
        const dashboardFetchStart = performance.now();
        const data = await fetchMerchantDashboardData(merchantName, linkID);
        const dashboardFetchEnd = performance.now();
        console.log(`⏱️ [TIMING] Dashboard data fetch completed in: ${(dashboardFetchEnd - dashboardFetchStart).toFixed(2)}ms`);
        
        // Stage 3: Processing data
        updateProgress('Processing data...', 80);
        setDashboardData(data);

        // Stage 4: Calculating metrics
        updateProgress('Calculating metrics...', 90);
        const metricsStart = performance.now();
        const metrics = calculateMerchantMetrics(data.groupData);
        const metricsEnd = performance.now();
        console.log(`⏱️ [TIMING] Metrics calculation completed in: ${(metricsEnd - metricsStart).toFixed(2)}ms`);
        
        setCalculatedMetrics(metrics);

        // Stage 5: Complete
        updateProgress('Complete!', 100);

        const overallEndTime = performance.now();
        const totalTime = overallEndTime - overallStartTime;
        console.log(`🎉 [TIMING] Complete dashboard load finished in: ${totalTime.toFixed(2)}ms`);
        
        toast({
          title: "Dashboard Loaded",
          description: `Loaded data for ${merchantName} with ${data.brands.length} brands in ${totalTime.toFixed(0)}ms`,
        });

        // Small delay to show 100% completion
        setTimeout(() => {
          setLoading(false);
        }, 500);

      } catch (err) {
        const overallEndTime = performance.now();
        const totalTime = overallEndTime - overallStartTime;
        console.error(`❌ [TIMING] Dashboard load failed after ${totalTime.toFixed(2)}ms:`, err);
        
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch data';
        setError(errorMessage);
        updateProgress('Error occurred', 0);
        
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
        
        setLoading(false);
      }
    };

    fetchData();
  }, [linkID, updateProgress, resetProgress]);

  return {
    dashboardData,
    calculatedMetrics,
    loading,
    error,
    loadingState
  };
};
