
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
    { name: 'Completed', value: percentage, color: '#7FDD9D' },
    { name: 'Remaining', value: 100 - percentage, color: '#f3f4f6' }
  ];

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Chart container with increased height for larger dial */}
      <div className="relative h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="85%"
              startAngle={180}
              endAngle={0}
              innerRadius="80%"
              outerRadius="125%"
              dataKey="value"
              cornerRadius={6}
            >
              {data.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.color}
                  stroke={index === 0 ? '#4AC270' : 'none'}
                  strokeWidth={index === 0 ? 2 : 0}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        
        {/* Percentage text positioned lower in center of the dial */}
        <div className="absolute inset-0 flex items-end justify-center pb-6">
          <div className="text-5xl font-bold text-gray-800">
            {percentage.toFixed(0)}%
          </div>
        </div>
      </div>
      
      {/* Single line monetary values without bold and in lighter gray */}
      <div className="flex justify-center text-xl text-gray-500 -mt-2 flex-shrink-0">
        <span>£{Math.round(completed).toLocaleString()} out of £{Math.round(total).toLocaleString()}</span>
      </div>
    </div>
  );
};
