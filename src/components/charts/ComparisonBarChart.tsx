
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Cell } from 'recharts';

interface ComparisonBarChartProps {
  data: any[];
  beforeValue?: number;
  afterValue?: number;
  useSingleValues?: boolean;
}

export const ComparisonBarChart: React.FC<ComparisonBarChartProps> = ({ 
  data, 
  beforeValue, 
  afterValue, 
  useSingleValues = false 
}) => {
  console.log('🔥 ComparisonBarChart rendered with:', { data, beforeValue, afterValue, useSingleValues });

  // Use single values if provided, otherwise use the monthly data
  const chartData = useSingleValues && beforeValue !== undefined && afterValue !== undefined
    ? [
        { name: 'Before', value: beforeValue, category: 'before' },
        { name: 'After', value: afterValue, category: 'after' }
      ]
    : data.map(item => ({
        month: item.month,
        before: item.before,
        after: item.after
      }));

  console.log('🔥 Chart data being used:', chartData);

  const formatValue = (value: number) => {
    return `£${value.toFixed(2)}`;
  };

  const formatAxisValue = (value: number) => {
    // For values less than 1000, show the actual value with up to 2 decimal places
    if (value < 1000) {
      return `£${value.toFixed(value % 1 === 0 ? 0 : 2)}`;
    }
    // For larger values, use the k notation
    return `£${(value / 1000).toFixed(0)}k`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      if (useSingleValues) {
        return (
          <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
            <p className="text-black font-medium">{`${label}: ${formatValue(payload[0].value)}`}</p>
          </div>
        );
      } else {
        return (
          <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
            <p className="text-black font-medium mb-2">{`Month: ${label}`}</p>
            {payload.map((entry: any, index: number) => (
              <p key={index} className="text-black">
                {`${entry.name}: ${formatValue(entry.value)}`}
              </p>
            ))}
          </div>
        );
      }
    }
    return null;
  };

  return (
    <div className="w-full h-80">
      <h4 className="text-sm font-medium text-gray-700 mb-2">
        {useSingleValues ? "Average Meal Value Comparison" : "Value Comparison"}
      </h4>
      <div className="flex items-center space-x-4 mb-2 text-xs">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-neutral-warm rounded"></div>
          <span>{useSingleValues ? "Before" : "Value Before"}</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-gradient-teal rounded"></div>
          <span>{useSingleValues ? "After" : "Value After"}</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart 
          data={chartData} 
          margin={{ top: 5, right: 30, left: 20, bottom: useSingleValues ? 40 : 5 }}
        >
          <defs>
            <linearGradient id="gradient-after" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#07879E" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey={useSingleValues ? "name" : "month"}
            tick={{ fill: '#000000', fontSize: 12 }}
            axisLine={true}
            tickLine={true}
          />
          <YAxis 
            tickFormatter={formatAxisValue}
            tick={{ fill: '#000000', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} />
          {useSingleValues ? (
            <Bar dataKey="value" barSize={60}>
              {chartData.map((entry: any, index: number) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.category === 'before' ? '#D3CCC5' : 'url(#gradient-after)'} 
                />
              ))}
            </Bar>
          ) : (
            <>
              <Bar dataKey="before" fill="#D3CCC5" />
              <Bar dataKey="after" fill="url(#gradient-after)" />
            </>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
