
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
    <div className="w-full h-96 p-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout="horizontal"
          data={data}
          margin={{ top: 20, right: 60, left: 10, bottom: 20 }}
        >
          <XAxis 
            type="number" 
            axisLine={true}
            tickLine={true}
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => `£${(value / 1000).toFixed(0)}k`}
            domain={[0, 'dataMax']}
          />
          <YAxis 
            dataKey="name" 
            type="category" 
            width={300}
            axisLine={true}
            tickLine={true}
            tick={{ fontSize: 11, textAnchor: 'end' }}
            interval={0}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={40}>
            {data.map((entry, index) => {
              console.log(`Bar ${index}:`, entry.name, entry.value, entry.type);
              return (
                <Cell key={`cell-${index}`} fill={getColor(entry.type)} />
              );
            })}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
