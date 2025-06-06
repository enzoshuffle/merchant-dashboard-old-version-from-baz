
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
    <div className="relative w-full h-full flex flex-col items-center justify-center">
      {/* Chart container - takes up most of the space */}
      <div className="relative w-full flex-1 flex items-center justify-center">
        <div className="w-full h-full">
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
                cy="80%"
                startAngle={180}
                endAngle={0}
                innerRadius="45%"
                outerRadius="75%"
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        {/* Percentage text centered in the dial */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-4xl font-bold text-gray-800 mt-4">
            {percentage.toFixed(1)}%
          </div>
        </div>
      </div>
      
      {/* Values below the chart */}
      <div className="flex space-x-4 text-lg text-gray-600 pb-4">
        <span>£{completed.toLocaleString()}</span>
        <span>£{total.toLocaleString()}</span>
      </div>
    </div>
  );
};
