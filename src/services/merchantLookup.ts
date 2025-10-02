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
    console.log('🔍 [MERCHANT-LOOKUP] Looking up company via clean_entity_mappings:', companyName);
    const mappings = await loadEntityMappings();
    const mapping = mappings.find(m => m.displayName?.toLowerCase() === companyName.toLowerCase());
    if (!mapping) {
      return {
        matches: [],
        error: `No data available for company: ${companyName}`
      };
    }
    // Build one match per loan entity (tabs). Fallback to single groupName if loanEntities missing.
    let matches: MerchantMatch[] = [];
    const loanEntities = (mapping as any).loanEntities as { groupName: string; tabName?: string }[] | undefined;
    if (Array.isArray(loanEntities) && loanEntities.length > 0) {
      matches = loanEntities.map((le) => ({
        merchantCode: mapping.dashboardMerchant || '',
        linkId: '',
        airtableName: mapping.displayName || '',
        merchant: le.groupName || mapping.displayName || ''
      }));
    } else {
      matches = [
        {
          merchantCode: mapping.dashboardMerchant || '',
          linkId: '',
          airtableName: mapping.displayName || '',
          merchant: (mapping as any).groupName || mapping.displayName || ''
        }
      ];
    }
    console.log('🔍 [MERCHANT-LOOKUP] Match (clean mappings):', matches[0]);

    if (matches.length === 0) {
      return { 
        matches: [], 
        error: `No data available for company: ${companyName}` 
      };
    }

    return { matches };
  } catch (error) {
    console.error('❌ [MERCHANT-LOOKUP] Error in merchant lookup:', error);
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
    tabName: `${match.merchant} Loan`,
    isActive: index === 0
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
    console.log('🔍 [MERCHANT-CONVERSION] Using clean_entity_mappings to resolve merchant code:', merchantCode);
    const entityMappings = await loadEntityMappings();
    const mapping = entityMappings.find(item => item.dashboardMerchant === merchantCode);
    if (!mapping) {
      console.error('❌ [MERCHANT-CONVERSION] No mapping found for code:', merchantCode);
      return null;
    }
    return mapping.dashboardMerchant || null;
  } catch (error) {
    console.error('❌ [MERCHANT-CONVERSION] Error converting merchant code:', error);
    return null;
  }
};
