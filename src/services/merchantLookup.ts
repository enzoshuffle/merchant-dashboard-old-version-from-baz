import { fetchMerchantData } from '@/utils/csvDataService';

export interface MerchantLookupRequest {
  companyName: string;
  email: string;
}

export interface MerchantLookupResult {
  merchantCode: string;
  linkId: string;
  airtableName: string;
  success: boolean;
  error?: string;
}

export interface MerchantMatch {
  merchantCode: string;
  linkId: string;
  airtableName: string;
  merchant: string;
}

/**
 * Lookup merchant information by company name
 * Returns multiple matches if found, or error if none found
 */
export const lookupMerchantByCompany = async (
  companyName: string
): Promise<{ matches: MerchantMatch[]; error?: string }> => {
  try {
    const merchantData = await fetchMerchantData();
    
    if (!merchantData || merchantData.length === 0) {
      return { 
        matches: [], 
        error: 'No merchant data available' 
      };
    }

    // Find exact matches by Airtable Name
    const matches = merchantData
      .filter(item => {
        const airtableName = item['Airtable Name'] || '';
        return airtableName.toLowerCase() === companyName.toLowerCase();
      })
      .map(item => ({
        merchantCode: item['Code'] || '',
        linkId: item['Link ID'] || '',
        airtableName: item['Airtable Name'] || '',
        merchant: item['Merchant'] || ''
      }));

    if (matches.length === 0) {
      return { 
        matches: [], 
        error: `No data available for company: ${companyName}` 
      };
    }

    return { matches };
  } catch (error) {
    console.error('Error in merchant lookup:', error);
    return { 
      matches: [], 
      error: 'Failed to lookup merchant data' 
    };
  }
};

/**
 * Get the primary merchant for a company
 * If multiple merchants exist, returns the first one
 */
export const getPrimaryMerchant = async (
  companyName: string
): Promise<MerchantLookupResult> => {
  const { matches, error } = await lookupMerchantByCompany(companyName);
  
  if (error) {
    return {
      merchantCode: '',
      linkId: '',
      airtableName: '',
      success: false,
      error
    };
  }

  if (matches.length === 0) {
    return {
      merchantCode: '',
      linkId: '',
      airtableName: '',
      success: false,
      error: 'No merchants found for company'
    };
  }

  // Return the first match as primary
  const primary = matches[0];
  return {
    merchantCode: primary.merchantCode,
    linkId: primary.linkId,
    airtableName: primary.airtableName,
    success: true
  };
};
