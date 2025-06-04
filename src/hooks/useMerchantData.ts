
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
        console.log('Data keys:', Object.keys(data));

        setMerchantData(data);

        // Check what merchant_links data looks like
        console.log('Raw merchant_links data:', data.merchant_links);
        console.log('Type of merchant_links:', typeof data.merchant_links);
        console.log('Is merchant_links array?', Array.isArray(data.merchant_links));

        // Find merchant from merchant_links tab
        const merchantLinks: MerchantLink[] = data.merchant_links || [];
        console.log('Processed merchantLinks array:', merchantLinks);
        console.log('MerchantLinks length:', merchantLinks.length);
        
        if (merchantLinks.length > 0) {
          console.log('First merchant link object:', merchantLinks[0]);
          console.log('Keys in first merchant link:', Object.keys(merchantLinks[0]));
        }

        console.log('Looking for linkID:', linkID);
        console.log('Available Link IDs:', merchantLinks.map(link => link['Link ID']));

        // Try exact match first
        let merchantLink = merchantLinks.find(
          (link: MerchantLink) => link['Link ID'] === linkID
        );

        // If no exact match, try trimmed comparison
        if (!merchantLink) {
          console.log('No exact match found, trying trimmed comparison...');
          merchantLink = merchantLinks.find(
            (link: MerchantLink) => link['Link ID']?.toString().trim() === linkID.trim()
          );
        }

        // If still no match, try case-insensitive comparison
        if (!merchantLink) {
          console.log('No trimmed match found, trying case-insensitive comparison...');
          merchantLink = merchantLinks.find(
            (link: MerchantLink) => link['Link ID']?.toString().toLowerCase().trim() === linkID.toLowerCase().trim()
          );
        }

        if (!merchantLink) {
          console.log('All available Link IDs:', merchantLinks.map(link => `"${link['Link ID']}"`));
          throw new Error(`No merchant found for Link ID: "${linkID}". Available Link IDs: ${merchantLinks.map(link => `"${link['Link ID']}"`).join(', ')}`);
        }

        const merchantName = merchantLink.Merchant;
        console.log('Found merchant:', merchantName);

        // Filter transactions by merchant
        const allTransactions: Transaction[] = data.data || [];
        const filteredTransactions = allTransactions.filter(
          (transaction: Transaction) => transaction.Merchant === merchantName
        );

        console.log('Filtered transactions:', filteredTransactions);

        setTransactions(filteredTransactions);

        // Calculate merchant info
        const totalRevenue = filteredTransactions.reduce(
          (sum, transaction) => sum + parseFloat(transaction.Amount || '0'),
          0
        );

        setMerchantInfo({
          name: merchantName,
          linkId: linkID,
          totalTransactions: filteredTransactions.length,
          totalRevenue: totalRevenue
        });

        toast({
          title: "Dashboard Loaded",
          description: `Loaded ${filteredTransactions.length} transactions for ${merchantName}`,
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
