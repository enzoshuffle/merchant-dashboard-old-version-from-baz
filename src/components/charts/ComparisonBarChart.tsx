
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';

interface ComparisonBarChartProps {
  data: any[];
}

export const ComparisonBarChart: React.FC<ComparisonBarChartProps> = ({ data }) => {
  const formatValue = (value: number) => {
    return `£${value.toLocaleString()}`;
  };

  const formatAxisValue = (value: number) => {
    return `£${(value / 1000).toFixed(0)}k`;
  };

  return (
    <div className="w-full h-64">
      <h4 className="text-sm font-medium text-gray-700 mb-2">Value Comparison</h4>
      <div className="flex items-center space-x-4 mb-2 text-xs">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-neutral-warm rounded"></div>
          <span>Value Before</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-gradient-teal rounded"></div>
          <span>Value After</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart 
          data={data} 
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          <defs>
            <linearGradient id="gradient-after" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#07879E" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="month"
          />
          <YAxis 
            tickFormatter={formatAxisValue}
          />
          <Tooltip
            formatter={(value: number, name: string) => [formatValue(value), name]}
            labelFormatter={(label) => `Month: ${label}`}
          />
          <Bar dataKey="before" fill="#D3CCC5" />
          <Bar dataKey="after" fill="url(#gradient-after)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
