// Deprecated client-side Tenzo service. We now use backend proxy endpoints under /api/tenzo/*
// Keeping the file for compatibility. Do not import this in new code.
export const tenzoDataService: never = undefined as never;


interface TenzoDailySummary {
  date: string;
  totalSales: number;
  totalTips: number;
  totalGuests: number;
  ticketCount: number;
  averageOrderValue: number;
}

interface TenzoComparisonData {
  date: string;
  tenzoSales: number;
  tenzoGuests: number;
  tenzoAOV: number;
  shuffleSales?: number;
  shuffleGuests?: number;
  shuffleAOV?: number;
  shufflePercentage: number;
  aovComparison: number; // Ratio of Shuffle AOV to Tenzo AOV
}

interface TenzoLocationMapping {
  tenzoLocation: string;
  dashboardMerchant: string;
  displayName: string;
}

class TenzoDataService {
  // Removed implementation

  /**
   * Get Tenzo daily sales summary for a date range
   */
  // Removed

  /**
   * Get comparison data between Tenzo and Shuffle for a date range
   */
  // Removed

  /**
   * Get available locations for the Tenzo account
   */
  // Removed

  /**
   * Get location mapping for a merchant
   */
  // Removed

  /**
   * Get Tenzo data for a specific merchant
   */
  // Removed

  /**
   * Aggregate data by date when multiple locations are involved
   */
  // Removed

  /**
   * Test the Tenzo API connection
   */
  // Removed
}

// Export singleton instance
export const tenzoDataService_legacy: never = undefined as never;

// Export types
export type { TenzoDailySummary, TenzoComparisonData, TenzoLocationMapping };
