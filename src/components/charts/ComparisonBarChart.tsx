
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
          <div className="w-3 h-3 bg-gray-400 rounded"></div>
          <span>Value Before</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-blue-600 rounded"></div>
          <span>Value After</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart 
          layout="horizontal"
          data={data} 
          margin={{ top: 5, right: 30, left: 60, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            type="number"
            tickFormatter={formatAxisValue}
          />
          <YAxis 
            type="category"
            dataKey="month"
            width={50}
          />
          <Tooltip
            formatter={(value: number, name: string) => [formatValue(value), name]}
            labelFormatter={(label) => `Month: ${label}`}
          />
          <Bar dataKey="before" fill="#9ca3af" />
          <Bar dataKey="after" fill="#2563eb" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
