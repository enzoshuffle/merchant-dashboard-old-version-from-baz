import { useState, useEffect } from 'react';
import { toast } from '@/hooks/use-toast';

interface Transaction {
  Date: string;
  Amount: string;
  Description: string;
  Merchant: string;
  [key: string]: any;
}

interface MerchantLink {
  'Link ID': string;
  Merchant: string;
  [key: string]: any;
}

interface MerchantInfo {
  name: string;
  linkId: string;
  totalTransactions: number;
  totalRevenue: number;
}

export const useMerchantData = (linkID: string | null) => {
  const [merchantData, setMerchantData] = useState<any>(null);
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

        const response = await fetch(
          'https://script.googleusercontent.com/a/macros/shuffle.finance/echo?user_content_key=AehSKLhCvm5dH7EuoZxLs9WUtYljqlAMCi1DJxoECnnR66MjEmjhlmW9IA7HcOsxHvQZpK1ZYjMUvNcKlMzkJ8NwuuKJEXbqF8FaCE2Mo-dinnHxsyzV1FVvrYWOWtzS5tKGEQXyfED-uyCwW-hGICyk85R9wyyWNVFrn9J0GZfHLMav7xpNw6a2OtQvkH_E6_3NMf6wdXdVkX_I7jofF6Q5FezeruuzdckiFmbewMoFDk2-WFYCLo-2mVNlNeBK6qNvboLLfpPE-FCGCvL3es2CTWii0m-k2uR-JeoQf4rHMipbE_CqYc-WYOZaV3_ktA&lib=MR7Kc_td7vgARHklAwC7OQjcvJKTt5_5m'
        );

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log('Complete fetched data structure:', data);
        console.log('Data type:', typeof data);
        console.log('Is data array?', Array.isArray(data));
        console.log('Data length:', data.length);

        setMerchantData(data);

        // Extract unique merchant names from the data
        const uniqueMerchants = [...new Set(data.map((item: any) => item.Merchant))];
        console.log('Available merchants:', uniqueMerchants);

        // Try to match the linkID with merchant names (case-insensitive)
        const merchantName = uniqueMerchants.find(
          (merchant: string) => merchant.toLowerCase() === linkID.toLowerCase()
        );

        if (!merchantName) {
          throw new Error(`No merchant found for Link ID: "${linkID}". Available merchants: ${uniqueMerchants.join(', ')}`);
        }

        console.log('Found merchant:', merchantName);

        // Filter data by merchant and convert to transaction format
        const merchantData = data.filter((item: any) => item.Merchant === merchantName);
        
        // Convert analytics data to transaction format
        const convertedTransactions: Transaction[] = merchantData.map((item: any, index: number) => ({
          Date: item.Time,
          Amount: Math.abs(item.Impact).toString(), // Use Impact as transaction amount
          Description: `Analytics Record ${index + 1}`,
          Merchant: item.Merchant,
          // Keep original data for potential future use
          Impact: item.Impact,
          CostGoods: item.CostGoods,
          MissedRevenue: item.MissedRevenue,
          PercentExisting: item.PercentExisting,
          PercentNew: item.PercentNew,
          PercentReactive: item.PercentReactive,
          NumberVisiting: item.NumberVisiting,
          NumberNew: item.NumberNew,
          NumberReactive: item.NumberReactive,
          ValueVisiting: item.ValueVisiting,
          ValueNew: item.ValueNew,
          ValueReactive: item.ValueReactive
        }));

        console.log('Converted transactions:', convertedTransactions);

        setTransactions(convertedTransactions);

        // Calculate merchant info
        const totalRevenue = convertedTransactions.reduce(
          (sum, transaction) => sum + parseFloat(transaction.Amount || '0'),
          0
        );

        setMerchantInfo({
          name: merchantName,
          linkId: linkID,
          totalTransactions: convertedTransactions.length,
          totalRevenue: totalRevenue
        });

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
