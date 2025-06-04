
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

        // Log each element to understand the structure
        data.forEach((item: any, index: number) => {
          console.log(`Data[${index}]:`, item);
          if (typeof item === 'object' && item !== null) {
            console.log(`Data[${index}] keys:`, Object.keys(item));
            console.log(`Data[${index}] type:`, typeof item);
          }
        });

        setMerchantData(data);

        // Try to find merchant_links and transaction data in the array
        let merchantLinks: MerchantLink[] = [];
        let allTransactions: Transaction[] = [];

        // Look for merchant_links data - it might be in one of the array elements
        for (let i = 0; i < data.length; i++) {
          const item = data[i];
          console.log(`Checking item ${i}:`, item);
          
          // Check if this item has merchant links data
          if (item && typeof item === 'object') {
            if (item.merchant_links && Array.isArray(item.merchant_links)) {
              merchantLinks = item.merchant_links;
              console.log('Found merchant_links in item', i, ':', merchantLinks);
              break;
            }
            // Also check if the item itself is an array of merchant links
            if (Array.isArray(item) && item.length > 0 && item[0]['Link ID']) {
              merchantLinks = item;
              console.log('Found merchant_links as array in item', i, ':', merchantLinks);
              break;
            }
            // Check if this item directly contains Link ID (single merchant link)
            if (item['Link ID']) {
              merchantLinks = [item];
              console.log('Found single merchant link in item', i, ':', merchantLinks);
              break;
            }
          }
        }

        // Look for transaction data
        for (let i = 0; i < data.length; i++) {
          const item = data[i];
          
          if (item && typeof item === 'object') {
            if (item.data && Array.isArray(item.data)) {
              allTransactions = item.data;
              console.log('Found transaction data in item', i, ':', allTransactions);
              break;
            }
            // Also check if the item itself is an array of transactions
            if (Array.isArray(item) && item.length > 0 && item[0].Merchant) {
              allTransactions = item;
              console.log('Found transaction data as array in item', i, ':', allTransactions);
              break;
            }
          }
        }

        console.log('Final merchantLinks:', merchantLinks);
        console.log('Final allTransactions:', allTransactions);

        if (merchantLinks.length === 0) {
          throw new Error('No merchant links data found in the response. Please check the data source structure.');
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
