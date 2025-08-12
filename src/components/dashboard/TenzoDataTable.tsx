import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';

interface TenzoDataTableProps {
  merchantName: string;
  startDate: string;
  endDate: string;
}

interface TenzoTicket {
  closed_time: string;
  sales: number;
  guests: number;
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
  aovComparison: number;
}

export const TenzoDataTable: React.FC<TenzoDataTableProps> = ({
  merchantName,
  startDate,
  endDate,
}) => {
  const [data, setData] = useState<TenzoComparisonData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);
        // Fetch raw Tenzo tickets from backend proxy and calculate simple daily summary
        const API_BASE = (import.meta.env.VITE_API_BASE || 'https://shuffle-tenzo-api.vercel.app').replace(/\/$/, '');
        const params = new URLSearchParams({ start_date: startDate, end_date: endDate });
        const res = await fetch(`${API_BASE}/api/tenzo/tickets?${params.toString()}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `Failed with ${res.status}`);
        }
        const json = await res.json();
        const ticketsRaw = Array.isArray(json) ? json : json?.results || [];
        const tickets: TenzoTicket[] = ticketsRaw.map((t: any) => ({
          closed_time: t.closed_at || t.closed_time || t.date_of_business,
          sales: Number(t.paid_sales_with_tax ?? 0) + Number(t.included_service_charge_with_tax ?? 0) + Number(t.tips ?? 0),
          guests: Number(t.guest_count ?? 0),
        }));

        const daily: Record<string, { sales: number; guests: number; count: number }> = {};
        for (const t of tickets) {
          const date = (t.closed_time || '').split('T')[0];
          if (!date) continue;
          if (!daily[date]) daily[date] = { sales: 0, guests: 0, count: 0 };
          daily[date].sales += Number(t.sales) || 0;
          daily[date].guests += Number(t.guests) || 0;
          daily[date].count += 1;
        }

        const rows: TenzoComparisonData[] = Object.entries(daily)
          .map(([date, d]) => ({
            date,
            tenzoSales: d.sales,
            tenzoGuests: d.guests,
            tenzoAOV: d.guests > 0 ? d.sales / d.guests : 0,
            shuffleSales: undefined,
            shuffleGuests: undefined,
            shuffleAOV: undefined,
            shufflePercentage: 0,
            aovComparison: 0,
          }))
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        setData(rows);
      } catch (err) {
        console.error('Failed to fetch Tenzo data:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch Tenzo data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [merchantName, startDate, endDate]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const formatPercentage = (percentage: number) => {
    return `${percentage.toFixed(1)}%`;
  };

  const getAOVComparisonColor = (ratio: number) => {
    if (ratio >= 1.1) return 'bg-green-100 text-green-800';
    if (ratio >= 0.9) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const getAOVComparisonText = (ratio: number) => {
    if (ratio >= 1.1) return 'Higher';
    if (ratio >= 0.9) return 'Similar';
    return 'Lower';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tenzo POS Data</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tenzo POS Data</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-red-600">
            <p>Failed to load Tenzo data</p>
            <p className="text-sm text-gray-500">{error}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Tenzo POS Data</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-gray-500">
            <p>No Tenzo data available for this period</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tenzo POS Data</CardTitle>
        <p className="text-sm text-gray-500">
          Daily sales comparison between Tenzo and Shuffle customers
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Tenzo Sales</TableHead>
              <TableHead className="text-right">Tenzo Guests</TableHead>
              <TableHead className="text-right">Tenzo AOV</TableHead>
              <TableHead className="text-right">Shuffle Sales</TableHead>
              <TableHead className="text-right">Shuffle %</TableHead>
              <TableHead className="text-right">AOV Comparison</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row) => (
              <TableRow key={row.date}>
                <TableCell>
                  {format(new Date(row.date), 'MMM dd, yyyy')}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(row.tenzoSales)}
                </TableCell>
                <TableCell className="text-right">
                  {row.tenzoGuests}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(row.tenzoAOV)}
                </TableCell>
                <TableCell className="text-right">
                  {row.shuffleSales ? formatCurrency(row.shuffleSales) : '-'}
                </TableCell>
                <TableCell className="text-right">
                  {row.shuffleSales ? (
                    <Badge variant="secondary">
                      {formatPercentage(row.shufflePercentage)}
                    </Badge>
                  ) : (
                    '-'
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {row.shuffleSales ? (
                    <Badge className={getAOVComparisonColor(row.aovComparison)}>
                      {getAOVComparisonText(row.aovComparison)}
                    </Badge>
                  ) : (
                    '-'
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
