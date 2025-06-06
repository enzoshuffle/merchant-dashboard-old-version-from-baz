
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
    { name: 'Completed', value: percentage, color: '#22c55e' },
    { name: 'Remaining', value: 100 - percentage, color: '#f3f4f6' }
  ];

  return (
    <div className="relative w-full max-w-xs h-48">
      <div className="w-full h-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <PieChart width={240} height={192}>
            <Pie
              data={data}
              cx="50%"
              cy="90%"
              startAngle={180}
              endAngle={0}
              innerRadius={80}
              outerRadius={120}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-4xl font-bold text-gray-800 mb-2">{percentage.toFixed(1)}%</div>
        <div className="flex space-x-4 text-lg text-gray-600">
          <span>£{completed.toLocaleString()}</span>
          <span>£{total.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
};
