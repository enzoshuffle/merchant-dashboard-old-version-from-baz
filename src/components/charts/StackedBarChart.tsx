
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';

interface StackedBarChartProps {
  data: any[];
  title: string;
  showCurrency?: boolean;
}

export const StackedBarChart: React.FC<StackedBarChartProps> = ({ data, title, showCurrency = false }) => {
  const formatValue = (value: number) => {
    if (showCurrency) {
      return `£${value.toLocaleString()}`;
    }
    return value.toLocaleString();
  };

  const formatAxisValue = (value: number) => {
    if (showCurrency) {
      return `£${(value / 1000).toFixed(0)}k`;
    }
    return value.toString();
  };

  return (
    <div className="w-full h-64">
      <h4 className="text-sm font-medium text-gray-700 mb-2">{title}</h4>
      <div className="flex items-center space-x-4 mb-2 text-xs">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-blue-500 rounded"></div>
          <span>New</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-orange-500 rounded"></div>
          <span>Reactivated</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-green-500 rounded"></div>
          <span>Existing</span>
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
          <Bar dataKey="New" stackId="a" fill="#3b82f6" />
          <Bar dataKey="Reactivated" stackId="a" fill="#f97316" />
          <Bar dataKey="Existing" stackId="a" fill="#22c55e" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
