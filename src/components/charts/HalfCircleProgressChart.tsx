
import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

interface HalfCircleProgressChartProps {
  percentage: number;
  completed: number;
  total: number;
}

export const HalfCircleProgressChart: React.FC<HalfCircleProgressChartProps> = ({
  percentage,
  completed,
  total
}) => {
  const data = [
    { name: 'Completed', value: percentage, color: 'url(#gradient-pink-blue)' },
    { name: 'Remaining', value: 100 - percentage, color: '#f3f4f6' }
  ];

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Chart section */}
      <div className="relative flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <defs>
              <linearGradient id="gradient-pink-blue" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FF00C8" />
                <stop offset="100%" stopColor="#527FFF" />
              </linearGradient>
            </defs>
            <Pie
              data={data}
              cx="50%"
              cy="75%"
              startAngle={180}
              endAngle={0}
              innerRadius="50%"
              outerRadius="95%"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        
        {/* Percentage text centered in dial */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-4xl font-bold text-gray-800 mt-8">
            {percentage.toFixed(1)}%
          </div>
        </div>
      </div>
      
      {/* Monetary values section below chart */}
      <div className="flex justify-center space-x-4 text-lg text-gray-600 pb-4">
        <span>£{completed.toLocaleString()}</span>
        <span>£{total.toLocaleString()}</span>
      </div>
    </div>
  );
};
