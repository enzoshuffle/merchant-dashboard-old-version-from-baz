
import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import { MerchantDashboardData, CalculatedMerchantMetrics } from '@/types/merchant';
import { findMerchantByLinkId, fetchMerchantDashboardData, calculateMerchantMetrics } from '@/utils/newMerchantDataProcessor';

export const useNewMerchantData = (linkID: string | null) => {
  const [dashboardData, setDashboardData] = useState<MerchantDashboardData | null>(null);
  const [calculatedMetrics, setCalculatedMetrics] = useState<CalculatedMerchantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

        // Find merchant name by link ID
        const merchantLookupStart = performance.now();
        const merchantName = await findMerchantByLinkId(linkID);
        const merchantLookupEnd = performance.now();
        console.log(`⏱️ [TIMING] Merchant lookup completed in: ${(merchantLookupEnd - merchantLookupStart).toFixed(2)}ms`);
        
        // Fetch all dashboard data
        const dashboardFetchStart = performance.now();
        const data = await fetchMerchantDashboardData(merchantName, linkID);
        const dashboardFetchEnd = performance.now();
        console.log(`⏱️ [TIMING] Dashboard data fetch completed in: ${(dashboardFetchEnd - dashboardFetchStart).toFixed(2)}ms`);
        
        setDashboardData(data);

        // Calculate metrics
        const metricsStart = performance.now();
        const metrics = calculateMerchantMetrics(data.groupData);
        const metricsEnd = performance.now();
        console.log(`⏱️ [TIMING] Metrics calculation completed in: ${(metricsEnd - metricsStart).toFixed(2)}ms`);
        
        setCalculatedMetrics(metrics);

        const overallEndTime = performance.now();
        const totalTime = overallEndTime - overallStartTime;
        console.log(`🎉 [TIMING] Complete dashboard load finished in: ${totalTime.toFixed(2)}ms`);
        
        toast({
          title: "Dashboard Loaded",
          description: `Loaded data for ${merchantName} with ${data.brands.length} brands in ${totalTime.toFixed(0)}ms`,
        });

      } catch (err) {
        const overallEndTime = performance.now();
        const totalTime = overallEndTime - overallStartTime;
        console.error(`❌ [TIMING] Dashboard load failed after ${totalTime.toFixed(2)}ms:`, err);
        
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch data';
        setError(errorMessage);
        
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [linkID]);

  return {
    dashboardData,
    calculatedMetrics,
    loading,
    error
  };
};
