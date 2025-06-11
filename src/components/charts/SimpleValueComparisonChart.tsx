
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Cell } from 'recharts';

interface SimpleValueComparisonChartProps {
  beforeValue: number;
  afterValue: number;
  title?: string;
}

export const SimpleValueComparisonChart: React.FC<SimpleValueComparisonChartProps> = ({ 
  beforeValue, 
  afterValue, 
  title = "Value Comparison" 
}) => {
  const data = [
    { name: 'Average Meal Value Before', value: beforeValue },
    { name: 'Average Meal Value After', value: afterValue }
  ];

  const formatValue = (value: number) => {
    return `£${value.toLocaleString()}`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
          <p className="text-black font-medium">{`${label}: ${formatValue(payload[0].value)}`}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full h-64">
      <h4 className="text-sm font-medium text-gray-700 mb-2">{title}</h4>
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
          margin={{ top: 5, right: 30, left: 20, bottom: 80 }}
        >
          <defs>
            <linearGradient id="gradient-after-simple" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#07879E" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="name"
            tick={{ fill: '#000000', fontSize: 10 }}
            angle={-45}
            textAnchor="end"
            height={80}
            interval={0}
          />
          <YAxis 
            tickFormatter={(value) => `£${(value / 1000).toFixed(0)}k`}
            tick={{ fill: '#000000', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="value">
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={index === 0 ? '#D3CCC5' : 'url(#gradient-after-simple)'} 
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
