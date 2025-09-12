import { fetchMerchantData } from '@/utils/csvDataService';
import { loadEntityMappings } from '@/utils/gocardlessDataService';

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

export interface LoanEntity {
  merchantCode: string;
  linkId: string;
  airtableName: string;
  merchant: string;
  tabName: string;
  isActive: boolean;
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

/**
 * Get all loan entities for a company with tab names
 * Returns all merchants for a company, formatted for tab display
 */
export const getAllLoanEntitiesForCompany = async (
  companyName: string
): Promise<{ loanEntities: LoanEntity[]; error?: string }> => {
  const { matches, error } = await lookupMerchantByCompany(companyName);
  
  if (error) {
    return { loanEntities: [], error };
  }

  // Transform matches into loan entities with tab names
  const loanEntities = matches.map((match, index) => ({
    ...match,
    tabName: `${match.merchant} Loan`, // e.g., "Bigger Boat Leisure LTD Loan"
    isActive: index === 0 // First tab is active by default
  }));

  return { loanEntities };
};

/**
 * Convert merchant code to dashboard merchant name
 * This function bridges the gap between merchant codes (from URLs) and dashboard merchant names (for data lookup)
 */
export const convertMerchantCodeToDashboardName = async (
  merchantCode: string
): Promise<string | null> => {
  try {
    console.log('🔍 [MERCHANT-CONVERSION] ===== STARTING CONVERSION =====');
    console.log('🔍 [MERCHANT-CONVERSION] Input merchant code:', merchantCode);
    
    // Step 1: Get merchant data to find Airtable Name
    console.log('🔍 [MERCHANT-CONVERSION] Step 1: Fetching merchant data...');
    const merchantData = await fetchMerchantData();
    console.log('🔍 [MERCHANT-CONVERSION] Merchant data loaded:', merchantData?.length || 0, 'items');
    
    if (!merchantData || merchantData.length === 0) {
      console.error('❌ [MERCHANT-CONVERSION] No merchant data available');
      return null;
    }

    // Find merchant by code
    console.log('🔍 [MERCHANT-CONVERSION] Looking for merchant code:', merchantCode);
    const merchant = merchantData.find(item => item['Code'] === merchantCode);
    
    if (!merchant) {
      console.error('❌ [MERCHANT-CONVERSION] Merchant code not found:', merchantCode);
      console.log('🔍 [MERCHANT-CONVERSION] Available codes:', merchantData.map(m => m['Code']).slice(0, 10));
      return null;
    }

    const airtableName = merchant['Airtable Name'];
    console.log('🔍 [MERCHANT-CONVERSION] ✅ Found merchant:', {
      code: merchantCode,
      airtableName: airtableName,
      merchant: merchant['Merchant']
    });

    // Step 2: Get entity mappings to find dashboard merchant name
    console.log('🔍 [MERCHANT-CONVERSION] Step 2: Loading entity mappings...');
    const entityMappings = await loadEntityMappings();
    console.log('🔍 [MERCHANT-CONVERSION] Entity mappings loaded:', entityMappings?.length || 0, 'items');
    
    if (!entityMappings || entityMappings.length === 0) {
      console.error('❌ [MERCHANT-CONVERSION] No entity mappings available');
      return null;
    }

    // Find mapping by Airtable Name (case-insensitive)
    console.log('🔍 [MERCHANT-CONVERSION] Looking for mapping with displayName:', airtableName);
    const mapping = entityMappings.find(item => 
      item.displayName?.toLowerCase() === airtableName.toLowerCase()
    );

    if (!mapping) {
      console.error('❌ [MERCHANT-CONVERSION] No mapping found for Airtable Name:', airtableName);
      console.log('🔍 [MERCHANT-CONVERSION] Available displayNames:', entityMappings.map(m => m.displayName).slice(0, 10));
      return null;
    }

    const dashboardMerchantName = mapping.dashboardMerchant;
    console.log('🔍 [MERCHANT-CONVERSION] ✅ Found mapping:', {
      displayName: mapping.displayName,
      dashboardMerchant: dashboardMerchantName,
      directDebitEntitiesCount: mapping.directDebitEntities.length
    });

    console.log('🔍 [MERCHANT-CONVERSION] ===== CONVERSION COMPLETE =====');
    console.log('🔍 [MERCHANT-CONVERSION] Final result:', merchantCode, '->', dashboardMerchantName);
    return dashboardMerchantName;
  } catch (error) {
    console.error('❌ [MERCHANT-CONVERSION] Error converting merchant code:', error);
    return null;
  }
};
