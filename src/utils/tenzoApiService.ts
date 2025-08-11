// Tenzo API Service
// Documentation: https://developers.gotenzo.com/

interface TenzoCredentials {
  clientId: string;
  clientSecret: string;
  baseUrl?: string;
}

interface TenzoTicket {
  id: string;
  closed_time: string;
  location: string;
  customer_name: string;
  sales: number;
  tips: number;
  guests: number;
  ticket_id: string;
}

interface TenzoApiResponse<T> {
  data: T[];
  pagination?: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

interface TenzoAuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

class TenzoApiService {
  private clientId: string;
  private clientSecret: string;
  private baseUrl: string;
  private accessToken: string | null = null;
  private tokenExpiry: number | null = null;

  constructor(credentials: TenzoCredentials) {
    this.clientId = credentials.clientId;
    this.clientSecret = credentials.clientSecret;
    this.baseUrl = credentials.baseUrl || 'https://api.gotenzo.com/v1';
  }

  private async getAccessToken(): Promise<string> {
    // Check if we have a valid token
    if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    // Get new token
    // Tenzo's OAuth token endpoint is not versioned (no /v1)
    const response = await fetch(`https://api.gotenzo.com/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });

    if (!response.ok) {
      throw new Error(`Tenzo authentication failed: ${response.status} ${response.statusText}`);
    }

    const authData: TenzoAuthResponse = await response.json();
    this.accessToken = authData.access_token;
    this.tokenExpiry = Date.now() + (authData.expires_in * 1000) - 60000; // Expire 1 minute early

    return this.accessToken;
  }

  private async makeRequest<T>(endpoint: string, params?: Record<string, any>): Promise<T> {
    const accessToken = await this.getAccessToken();
    const url = new URL(`${this.baseUrl}${endpoint}`);
    
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.append(key, value.toString());
        }
      });
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Tenzo API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Fetch tickets/transactions from Tenzo API
   * @param startDate - Start date in YYYY-MM-DD format
   * @param endDate - End date in YYYY-MM-DD format
   * @param location - Optional location filter
   * @param page - Page number for pagination
   * @param perPage - Items per page (max 100)
   */
  async getTickets(
    startDate: string,
    endDate: string,
    location?: string,
    page: number = 1,
    perPage: number = 100
  ): Promise<TenzoApiResponse<TenzoTicket>> {
    const params: Record<string, any> = {
      start_date: startDate,
      end_date: endDate,
      page,
      per_page: Math.min(perPage, 100), // API limit
    };

    if (location) {
      params.location = location;
    }

    return this.makeRequest<TenzoApiResponse<TenzoTicket>>('/tickets', params);
  }

  /**
   * Fetch all tickets for a date range (handles pagination automatically)
   */
  async getAllTickets(
    startDate: string,
    endDate: string,
    location?: string
  ): Promise<TenzoTicket[]> {
    let allTickets: TenzoTicket[] = [];
    let page = 1;
    let hasMorePages = true;

    while (hasMorePages) {
      const response = await this.getTickets(startDate, endDate, location, page, 100);
      allTickets = allTickets.concat(response.data);

      if (response.pagination && page < response.pagination.total_pages) {
        page++;
      } else {
        hasMorePages = false;
      }
    }

    return allTickets;
  }

  /**
   * Get daily sales summary
   */
  async getDailySalesSummary(
    startDate: string,
    endDate: string,
    location?: string
  ): Promise<Record<string, { totalSales: number; totalTips: number; totalGuests: number; ticketCount: number }>> {
    const tickets = await this.getAllTickets(startDate, endDate, location);
    const dailySummary: Record<string, { totalSales: number; totalTips: number; totalGuests: number; ticketCount: number }> = {};

    tickets.forEach(ticket => {
      const date = ticket.closed_time.split('T')[0]; // Extract YYYY-MM-DD from ISO string
      
      if (!dailySummary[date]) {
        dailySummary[date] = {
          totalSales: 0,
          totalTips: 0,
          totalGuests: 0,
          ticketCount: 0,
        };
      }

      dailySummary[date].totalSales += ticket.sales;
      dailySummary[date].totalTips += ticket.tips;
      dailySummary[date].totalGuests += ticket.guests;
      dailySummary[date].ticketCount += 1;
    });

    return dailySummary;
  }

  /**
   * Get locations available for the account
   */
  async getLocations(): Promise<string[]> {
    const response = await this.makeRequest<{ data: { name: string }[] }>('/locations');
    return response.data.map(location => location.name);
  }
}

// Factory function to create Tenzo API service
export const createTenzoApiService = (): TenzoApiService => {
  // Handle both Vite and Node.js environments
  let clientId: string | undefined;
  let clientSecret: string | undefined;

  if (typeof import.meta !== 'undefined' && import.meta.env) {
    // Vite environment
    clientId = import.meta.env.VITE_TENZO_CLIENT_ID || import.meta.env.TENZO_CLIENT_ID;
    clientSecret = import.meta.env.VITE_TENZO_CLIENT_SECRET || import.meta.env.TENZO_CLIENT_SECRET;
  } else if (typeof process !== 'undefined' && process.env) {
    // Node.js environment
    clientId = process.env.TENZO_CLIENT_ID || process.env.VITE_TENZO_CLIENT_ID;
    clientSecret = process.env.TENZO_CLIENT_SECRET || process.env.VITE_TENZO_CLIENT_SECRET;
  }
  
  if (!clientId || !clientSecret) {
    throw new Error('Tenzo credentials not found. Please set TENZO_CLIENT_ID and TENZO_CLIENT_SECRET in your .env file.');
  }

  return new TenzoApiService({ clientId, clientSecret });
};

// Export types for use in other files
export type { TenzoTicket, TenzoApiResponse, TenzoCredentials };
