
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';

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
      // Make the axis reactive to the actual data
      if (value >= 1000000) {
        return `£${(value / 1000000).toFixed(1)}M`;
      } else if (value >= 1000) {
        return `£${(value / 1000).toFixed(0)}k`;
      } else {
        return `£${value}`;
      }
    }
    return value.toString();
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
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
    return null;
  };

  return (
    <div className="w-full h-80">
      <h4 className="text-lg font-medium text-gray-700 mb-4">{title}</h4>
      <ResponsiveContainer width="100%" height="75%">
        <BarChart 
          data={data} 
          margin={{ top: 5, right: 30, left: 20, bottom: 40 }}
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
          <XAxis 
            dataKey="month"
            tick={{ fill: '#000000', fontSize: 12 }}
            axisLine={true}
            tickLine={true}
          />
          <YAxis 
            tickFormatter={formatAxisValue}
            tick={{ fill: '#000000', fontSize: 12 }}
            tickCount={6}
            domain={['dataMin', 'dataMax']}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="New" stackId="a" fill="url(#gradient-new)" />
          <Bar dataKey="Reactivated" stackId="a" fill="url(#gradient-reactivated)" />
          <Bar dataKey="Existing" stackId="a" fill="#D3CCC5" />
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-center space-x-4 mt-2 text-sm">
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
    </div>
  );
};
