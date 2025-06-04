
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { MerchantDashboardData } from '@/types/admin';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { updateMerchantDashboards } from '@/services/merchantDataService';
import { toast } from '@/hooks/use-toast';

export const MerchantList = () => {
  const [merchants, setMerchants] = useState<MerchantDashboardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMerchants = async () => {
    try {
      const { data, error } = await supabase
        .from('merchant_dashboards')
        .select('*')
        .order('last_updated', { ascending: false });

      if (error) throw error;
      setMerchants(data || []);
    } catch (error) {
      console.error('Error fetching merchants:', error);
      toast({
        title: "Error",
        description: "Failed to fetch merchant data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshData = async () => {
    setRefreshing(true);
    try {
      await updateMerchantDashboards();
      await fetchMerchants();
      toast({
        title: "Success",
        description: "Merchant data refreshed from Google Sheets",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to refresh data from Google Sheets",
        variant: "destructive",
      });
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMerchants();
  }, []);

  if (loading) {
    return <div className="text-center py-8">Loading merchants...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Merchant Dashboards</CardTitle>
          <Button 
            onClick={handleRefreshData} 
            disabled={refreshing}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh Data'}
          </Button>
        </div>
        <p className="text-sm text-gray-600">
          Data synchronized from Google Sheets. Click refresh to get the latest data.
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Merchant Name</TableHead>
              <TableHead>Link ID</TableHead>
              <TableHead>Total Transactions</TableHead>
              <TableHead>Total Revenue</TableHead>
              <TableHead>ROI %</TableHead>
              <TableHead>Weekly Spend</TableHead>
              <TableHead>Weekly Visits</TableHead>
              <TableHead>New Profiles</TableHead>
              <TableHead>Last Updated</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {merchants.map((merchant) => (
              <TableRow key={merchant.id}>
                <TableCell className="font-medium">{merchant.merchant_name}</TableCell>
                <TableCell>{merchant.link_id}</TableCell>
                <TableCell>{merchant.total_transactions}</TableCell>
                <TableCell>£{merchant.total_revenue.toLocaleString()}</TableCell>
                <TableCell>
                  <span className={`font-medium ${
                    merchant.roi_percentage >= 15 ? 'text-green-600' : 
                    merchant.roi_percentage <= 5 ? 'text-red-600' : 
                    'text-yellow-600'
                  }`}>
                    {merchant.roi_percentage.toFixed(2)}%
                  </span>
                </TableCell>
                <TableCell>
                  <span className={`${
                    merchant.weekly_spend >= 2000 ? 'text-green-600' : 
                    merchant.weekly_spend <= 500 ? 'text-red-600' : 
                    'text-gray-900'
                  }`}>
                    £{merchant.weekly_spend.toLocaleString()}
                  </span>
                </TableCell>
                <TableCell>
                  <span className={`${
                    merchant.weekly_visits >= 100 ? 'text-green-600' : 
                    merchant.weekly_visits <= 30 ? 'text-red-600' : 
                    'text-gray-900'
                  }`}>
                    {merchant.weekly_visits}
                  </span>
                </TableCell>
                <TableCell>
                  <span className={`${
                    merchant.new_profiles >= 50 ? 'text-green-600' : 
                    merchant.new_profiles <= 10 ? 'text-red-600' : 
                    'text-gray-900'
                  }`}>
                    {merchant.new_profiles}
                  </span>
                </TableCell>
                <TableCell>
                  {new Date(merchant.last_updated).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(`/?linkID=${merchant.link_id}`, '_blank')}
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {merchants.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <p>No merchant dashboards found.</p>
            <Button 
              onClick={handleRefreshData} 
              disabled={refreshing}
              className="mt-4"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Load Data from Google Sheets
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
