import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { BarChart, Bar, XAxis, YAxis } from 'recharts';

interface BrandSpecificEffectProps {
  brandName: string;
  data: {
    totalCustomers: number;
    totalSales: number;
    newCustomers: number;
    existingCustomers: number;
    beforeShuffle: {
      totalValue: number;
      frequency: number;
      transactionSize: number;
    };
    afterShuffle: {
      totalValue: number;
      frequency: number;
      transactionSize: number;
    };
  };
}

export const BrandSpecificEffect: React.FC<BrandSpecificEffectProps> = ({
  brandName,
  data
}) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const formatAxisValue = (value: number) => {
    if (value >= 1000) {
      return `£${(value / 1000).toFixed(0)}k`;
    }
    return `£${value.toFixed(0)}`;
  };

  // Donut chart data
  const donutData = [
    { 
      name: 'Existing Customers', 
      value: data.existingCustomers, 
      percentage: Math.round((data.existingCustomers / data.totalCustomers) * 100)
    },
    { 
      name: 'New Customers', 
      value: data.newCustomers, 
      percentage: Math.round((data.newCustomers / data.totalCustomers) * 100)
    }
  ];

  // Comparison chart data
  const comparisonData = [
    {
      category: 'Total Value',
      before: data.beforeShuffle.totalValue,
      after: data.afterShuffle.totalValue
    },
    {
      category: 'Frequency',
      before: data.beforeShuffle.frequency,
      after: data.afterShuffle.frequency
    },
    {
      category: 'Transaction Size',
      before: data.beforeShuffle.transactionSize,
      after: data.afterShuffle.transactionSize
    }
  ];

  const COLORS = {
    existing: '#D97706', // Dark gold/mustard
    new: '#FDE68A', // Light yellow
    before: '#FDE68A', // Light yellow
    after: '#D97706' // Dark gold/mustard
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
          <p className="text-black font-medium">{payload[0].name}</p>
          <p className="text-black">{`${payload[0].value} customers (${payload[0].payload.percentage}%)`}</p>
        </div>
      );
  };

  const ComparisonTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
          <p className="text-black font-medium mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-black">
              {`${entry.name}: ${formatCurrency(entry.value)}`}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Brand Name Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold text-gray-900">{brandName}</h2>
      </div>

      {/* Two Cards Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Card 1: Breakdown of Shuffle customers */}
        <Card className="h-full">
          <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
            <CardTitle className="text-lg font-bold text-gray-800 flex items-center justify-between">
              <span>Breakdown of Shuffle customers</span>
              <ResponsiveTooltip content={<p>Customer distribution between new and existing customers</p>}>
                <Info className="h-5 w-5 text-gray-500" />
              </ResponsiveTooltip>
            </CardTitle>
            <Separator className="mt-2" />
          </CardHeader>
          <CardContent className="p-4 flex-1 flex flex-col items-center justify-center">
            <div className="relative w-64 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={0}
                    dataKey="value"
                  >
                    {donutData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.name === 'Existing Customers' ? COLORS.existing : COLORS.new} 
                      />
                    ))}
                  </Pie>
                  <RechartsTooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              
              {/* Center text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-center">
                  <p className="text-sm text-gray-600 font-medium">TOTAL CUSTOMERS</p>
                  <p className="text-2xl font-bold text-gray-900">{data.totalCustomers}</p>
                  <p className="text-sm text-gray-600">With {formatCurrency(data.totalSales)} Sales</p>
                </div>
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center space-x-6 mt-4 text-sm">
              <div className="flex items-center space-x-2">
                <div 
                  className="w-4 h-4 rounded-full" 
                  style={{ backgroundColor: COLORS.existing }}
                ></div>
                <span className="text-gray-900">{donutData[0].percentage}% Existing Customers</span>
              </div>
              <div className="flex items-center space-x-2">
                <div 
                  className="w-4 h-4 rounded-full" 
                  style={{ backgroundColor: COLORS.new }}
                ></div>
                <span className="text-gray-900">{donutData[1].percentage}% New Customers</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Shuffle Customer Spend Comparison */}
        <Card className="h-full">
          <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
            <CardTitle className="text-lg font-bold text-gray-800 flex items-center justify-between">
              <span>Shuffle Customer Spend</span>
              <ResponsiveTooltip content={<p>Comparison of customer spending before and after Shuffle</p>}>
                <Info className="h-5 w-5 text-gray-500" />
              </ResponsiveTooltip>
            </CardTitle>
            <Separator className="mt-2" />
          </CardHeader>
          <CardContent className="p-4 flex-1">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <XAxis 
                    dataKey="category"
                    tick={{ fill: '#000000', fontSize: 12 }}
                    axisLine={false}
                    tickLine={true}
                  />
                  <YAxis 
                    tickFormatter={formatAxisValue}
                    tick={{ fill: '#000000', fontSize: 12 }}
                  />
                  <RechartsTooltip content={<ComparisonTooltip />} />
                  <Bar 
                    dataKey="before" 
                    fill={COLORS.before}
                    radius={[4, 4, 0, 0]}
                    name="Before Shuffle"
                  />
                  <Bar 
                    dataKey="after" 
                    fill={COLORS.after}
                    radius={[4, 4, 0, 0]}
                    name="After Shuffle"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center space-x-6 mt-4 text-sm">
              <div className="flex items-center space-x-2">
                <div 
                  className="w-4 h-4 rounded-full" 
                  style={{ backgroundColor: COLORS.before }}
                ></div>
                <span className="text-gray-900">Before Shuffle {formatCurrency(data.beforeShuffle.totalValue)}</span>
              </div>
              <div className="flex items-center space-x-2">
                <div 
                  className="w-4 h-4 rounded-full" 
                  style={{ backgroundColor: COLORS.after }}
                ></div>
                <span className="text-gray-900">After Shuffle {formatCurrency(data.afterShuffle.totalValue)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
