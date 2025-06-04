
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { MerchantDashboardData } from '@/types/admin';
import { ExternalLink } from 'lucide-react';

export const MerchantList = () => {
  const [merchants, setMerchants] = useState<MerchantDashboardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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
      } finally {
        setLoading(false);
      }
    };

    fetchMerchants();
  }, []);

  if (loading) {
    return <div className="text-center py-8">Loading merchants...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Merchant Dashboards</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Merchant Name</TableHead>
              <TableHead>Link ID</TableHead>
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
                <TableCell>£{merchant.total_revenue.toLocaleString()}</TableCell>
                <TableCell>{merchant.roi_percentage.toFixed(2)}%</TableCell>
                <TableCell>£{merchant.weekly_spend.toLocaleString()}</TableCell>
                <TableCell>{merchant.weekly_visits}</TableCell>
                <TableCell>{merchant.new_profiles}</TableCell>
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
            No merchant dashboards found.
          </div>
        )}
      </CardContent>
    </Card>
  );
};
