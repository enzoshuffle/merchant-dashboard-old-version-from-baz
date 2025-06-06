
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';

interface SimpleLoanImpactChartProps {
  data: Array<{
    name: string;
    value: number;
    type: 'investment' | 'cost';
  }>;
}

export const SimpleLoanImpactChart: React.FC<SimpleLoanImpactChartProps> = ({ data }) => {
  console.log('SimpleLoanImpactChart data:', data);

  if (!data || data.length === 0) {
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <p className="text-gray-500">No impact data available</p>
      </div>
    );
  }

  const getBarColor = (type: string) => {
    return type === 'investment' ? '#22c55e' : '#ef4444';
  };

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="horizontal"
          margin={{ top: 20, right: 40, left: 200, bottom: 20 }}
        >
          <XAxis 
            type="number"
            tickFormatter={(value) => `£${Math.round(value / 1000)}k`}
          />
          <YAxis 
            type="category"
            dataKey="name"
            width={180}
            tick={{ fontSize: 12 }}
          />
          <Bar dataKey="value" barSize={30}>
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={getBarColor(entry.type)} 
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
