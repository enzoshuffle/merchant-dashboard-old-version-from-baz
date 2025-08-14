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
        // Switch to overview metrics endpoint which consolidates daily totals
        const url = new URL(`${API_BASE}/api/overview/metrics`);
        url.searchParams.set('mode', 'both');
        const res = await fetch(url.toString());
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `Failed with ${res.status}`);
        }
        const json = await res.json() as any;
        // Adapt to overview metrics structure if available
        const breakdown = json?.breakdownWeek;
        const labels: string[] = breakdown?.labels || [];
        const lastWeek: number[] = breakdown?.lastWeek || [];
        // Fallback if not available: empty set
        const rows: TenzoComparisonData[] = labels.map((dateLabel, i) => ({
          date: dateLabel,
          tenzoSales: lastWeek[i] || 0,
          tenzoGuests: 0,
          tenzoAOV: 0,
          shuffleSales: undefined,
          shuffleGuests: undefined,
          shuffleAOV: undefined,
          shufflePercentage: 0,
          aovComparison: 0,
        }));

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
