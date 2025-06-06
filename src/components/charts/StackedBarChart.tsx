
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
          <div className="w-3 h-3 bg-gradient-teal rounded"></div>
          <span className="text-gray-900">New</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-gradient-blue-green rounded"></div>
          <span className="text-gray-900">Reactivated</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-neutral-warm rounded"></div>
          <span className="text-gray-900">Existing</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart 
          data={data} 
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          <defs>
            <linearGradient id="gradient-new" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#07879E" />
            </linearGradient>
            <linearGradient id="gradient-reactivated" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#527FFF" />
              <stop offset="100%" stopColor="#C7FAC9" />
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
          <Bar dataKey="New" stackId="a" fill="url(#gradient-new)" />
          <Bar dataKey="Reactivated" stackId="a" fill="url(#gradient-reactivated)" />
          <Bar dataKey="Existing" stackId="a" fill="#D3CCC5" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
