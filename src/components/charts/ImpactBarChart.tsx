
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';

interface ImpactBarChartProps {
  data: any[];
}

export const ImpactBarChart: React.FC<ImpactBarChartProps> = ({ data }) => {
  const getColor = (type: string) => {
    return type === 'investment' ? '#22c55e' : '#ef4444';
  };

  console.log('Impact chart data:', data);
  console.log('Data length:', data?.length);
  console.log('First item:', data?.[0]);

  if (!data || data.length === 0) {
    console.log('No data available for chart');
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <p className="text-gray-500 text-lg">No data available</p>
      </div>
    );
  }

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="horizontal"
          margin={{ top: 20, right: 30, left: 150, bottom: 20 }}
        >
          <XAxis 
            type="number" 
            domain={[0, 'dataMax']}
            tickFormatter={(value) => `£${(value / 1000).toFixed(0)}k`}
          />
          <YAxis 
            type="category"
            dataKey="name" 
            width={140}
            tick={{ fontSize: 11 }}
          />
          <Bar 
            dataKey="value" 
            height={30}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={getColor(entry.type)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
