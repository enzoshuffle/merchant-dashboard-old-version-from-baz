
import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';
import { Transaction, MerchantInfo, ApiDataItem } from '@/types/merchant';
import { fetchMerchantData } from '@/utils/merchantDataFetcher';
import { findMerchantByLinkId, convertToTransactions, calculateMerchantInfo } from '@/utils/merchantDataProcessor';

export const useMerchantData = (linkID: string | null) => {
  const [merchantData, setMerchantData] = useState<ApiDataItem[] | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [merchantInfo, setMerchantInfo] = useState<MerchantInfo | null>(null);

  useEffect(() => {
    if (!linkID) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        console.log('Fetching data for linkID:', linkID);

        const data = await fetchMerchantData();
        setMerchantData(data);

        const merchantName = await findMerchantByLinkId(data, linkID);
        const convertedTransactions = convertToTransactions(data, merchantName);
        setTransactions(convertedTransactions);

        const merchantInfo = calculateMerchantInfo(merchantName, linkID, convertedTransactions, data);
        setMerchantInfo(merchantInfo);

        toast({
          title: "Dashboard Loaded",
          description: `Loaded ${convertedTransactions.length} analytics records for ${merchantName}`,
        });

      } catch (err) {
        console.error('Error fetching merchant data:', err);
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
    merchantData,
    transactions,
    loading,
    error,
    merchantInfo
  };
};
