import { createTenzoApiService, type TenzoTicket } from './tenzoApiService';
import { fetchBrandNamesFromGroupTotals } from './csvDataService';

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
  private tenzoApi: ReturnType<typeof createTenzoApiService>;

  constructor() {
    this.tenzoApi = createTenzoApiService();
  }

  /**
   * Get Tenzo daily sales summary for a date range
   */
  async getDailySalesSummary(
    startDate: string,
    endDate: string,
    location?: string
  ): Promise<TenzoDailySummary[]> {
    const dailySummary = await this.tenzoApi.getDailySalesSummary(startDate, endDate, location);
    
    return Object.entries(dailySummary)
      .map(([date, data]) => ({
        date,
        totalSales: data.totalSales,
        totalTips: data.totalTips,
        totalGuests: data.totalGuests,
        ticketCount: data.ticketCount,
        averageOrderValue: data.totalGuests > 0 ? data.totalSales / data.totalGuests : 0,
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  /**
   * Get comparison data between Tenzo and Shuffle for a date range
   */
  async getComparisonData(
    startDate: string,
    endDate: string,
    merchantName: string,
    shuffleData?: { date: string; sales: number; guests: number }[]
  ): Promise<TenzoComparisonData[]> {
    // Get Tenzo data
    const tenzoSummary = await this.getDailySalesSummary(startDate, endDate);
    
    // Create a map of shuffle data by date
    const shuffleDataMap = new Map<string, { sales: number; guests: number }>();
    if (shuffleData) {
      shuffleData.forEach(item => {
        shuffleDataMap.set(item.date, { sales: item.sales, guests: item.guests });
      });
    }

    return tenzoSummary.map(tenzoDay => {
      const shuffleDay = shuffleDataMap.get(tenzoDay.date);
      const shuffleSales = shuffleDay?.sales || 0;
      const shuffleGuests = shuffleDay?.guests || 0;
      const shuffleAOV = shuffleGuests > 0 ? shuffleSales / shuffleGuests : 0;
      
      return {
        date: tenzoDay.date,
        tenzoSales: tenzoDay.totalSales,
        tenzoGuests: tenzoDay.totalGuests,
        tenzoAOV: tenzoDay.averageOrderValue,
        shuffleSales,
        shuffleGuests,
        shuffleAOV,
        shufflePercentage: tenzoDay.totalSales > 0 ? (shuffleSales / tenzoDay.totalSales) * 100 : 0,
        aovComparison: tenzoDay.averageOrderValue > 0 ? shuffleAOV / tenzoDay.averageOrderValue : 0,
      };
    });
  }

  /**
   * Get available locations for the Tenzo account
   */
  async getAvailableLocations(): Promise<string[]> {
    try {
      return await this.tenzoApi.getLocations();
    } catch (error) {
      console.error('Failed to fetch Tenzo locations:', error);
      return [];
    }
  }

  /**
   * Get location mapping for a merchant
   */
  async getLocationMapping(merchantName: string): Promise<TenzoLocationMapping[]> {
    // This would typically come from a configuration file or database
    // For now, we'll use a simple mapping based on common patterns
    const availableLocations = await this.getAvailableLocations();
    const mappings: TenzoLocationMapping[] = [];

    // Common location patterns
    const locationPatterns = [
      { pattern: /maray/i, merchant: 'falafale', display: 'Maray' },
      { pattern: /madre/i, merchant: 'madre', display: 'Madre' },
      { pattern: /belzan/i, merchant: 'belzan', display: 'Belzan' },
      { pattern: /bundobust/i, merchant: 'bundobust', display: 'Bundobust' },
      { pattern: /bold.*street/i, merchant: 'bold_street_coffee', display: 'Bold Street Coffee' },
      { pattern: /dockside/i, merchant: 'dockside', display: 'Dockside' },
      { pattern: /manchester/i, merchant: 'manchester', display: 'Manchester' },
    ];

    availableLocations.forEach(location => {
      const match = locationPatterns.find(pattern => pattern.pattern.test(location));
      if (match) {
        mappings.push({
          tenzoLocation: location,
          dashboardMerchant: match.merchant,
          displayName: match.display,
        });
      }
    });

    return mappings;
  }

  /**
   * Get Tenzo data for a specific merchant
   */
  async getMerchantTenzoData(
    merchantName: string,
    startDate: string,
    endDate: string
  ): Promise<TenzoComparisonData[]> {
    const locationMappings = await this.getLocationMapping(merchantName);
    const relevantLocations = locationMappings
      .filter(mapping => mapping.dashboardMerchant === merchantName)
      .map(mapping => mapping.tenzoLocation);

    if (relevantLocations.length === 0) {
      console.warn(`No Tenzo locations found for merchant: ${merchantName}`);
      return [];
    }

    // Get data for all relevant locations
    const allData: TenzoComparisonData[] = [];
    
    for (const location of relevantLocations) {
      try {
        const locationData = await this.getComparisonData(startDate, endDate, merchantName);
        allData.push(...locationData);
      } catch (error) {
        console.error(`Failed to fetch Tenzo data for location ${location}:`, error);
      }
    }

    // Aggregate data by date if multiple locations
    const aggregatedData = this.aggregateDataByDate(allData);
    
    return aggregatedData;
  }

  /**
   * Aggregate data by date when multiple locations are involved
   */
  private aggregateDataByDate(data: TenzoComparisonData[]): TenzoComparisonData[] {
    const dateMap = new Map<string, TenzoComparisonData>();

    data.forEach(item => {
      if (dateMap.has(item.date)) {
        const existing = dateMap.get(item.date)!;
        existing.tenzoSales += item.tenzoSales;
        existing.tenzoGuests += item.tenzoGuests;
        existing.shuffleSales = (existing.shuffleSales || 0) + (item.shuffleSales || 0);
        existing.shuffleGuests = (existing.shuffleGuests || 0) + (item.shuffleGuests || 0);
        
        // Recalculate AOVs
        existing.tenzoAOV = existing.tenzoGuests > 0 ? existing.tenzoSales / existing.tenzoGuests : 0;
        existing.shuffleAOV = existing.shuffleGuests! > 0 ? existing.shuffleSales! / existing.shuffleGuests! : 0;
        existing.shufflePercentage = existing.tenzoSales > 0 ? (existing.shuffleSales! / existing.tenzoSales) * 100 : 0;
        existing.aovComparison = existing.tenzoAOV > 0 ? existing.shuffleAOV! / existing.tenzoAOV : 0;
      } else {
        dateMap.set(item.date, { ...item });
      }
    });

    return Array.from(dateMap.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  /**
   * Test the Tenzo API connection
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.tenzoApi.getLocations();
      return true;
    } catch (error) {
      console.error('Tenzo API connection test failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const tenzoDataService = new TenzoDataService();

// Export types
export type { TenzoDailySummary, TenzoComparisonData, TenzoLocationMapping };
