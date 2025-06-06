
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
      {/* Chart container with increased height for larger dial */}
      <div className="relative h-56 w-full">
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
              cy="85%"
              startAngle={180}
              endAngle={0}
              innerRadius="75%"
              outerRadius="130%"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        
        {/* Percentage text positioned in center of the larger dial */}
        <div className="absolute inset-0 flex items-end justify-center pb-16">
          <div className="text-4xl font-bold text-gray-800">
            {percentage.toFixed(0)}%
          </div>
        </div>
      </div>
      
      {/* More prominent monetary values section moved closer to dial */}
      <div className="flex justify-center space-x-8 text-lg font-semibold text-gray-700 -mt-2 flex-shrink-0">
        <span>£{completed.toLocaleString()}</span>
        <span>£{total.toLocaleString()}</span>
      </div>
    </div>
  );
};
