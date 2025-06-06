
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
      try {
        setLoading(true);
        setError(null);

        console.log('Fetching new dashboard data for linkID:', linkID);

        // Find merchant name by link ID
        const merchantName = await findMerchantByLinkId(linkID);
        
        // Fetch all dashboard data
        const data = await fetchMerchantDashboardData(merchantName, linkID);
        setDashboardData(data);

        // Calculate metrics
        const metrics = calculateMerchantMetrics(data.groupData);
        setCalculatedMetrics(metrics);

        toast({
          title: "Dashboard Loaded",
          description: `Loaded data for ${merchantName} with ${data.brands.length} brands`,
        });

      } catch (err) {
        console.error('Error fetching new merchant data:', err);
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
