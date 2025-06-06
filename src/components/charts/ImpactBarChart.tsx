
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell } from 'recharts';

interface ImpactBarChartProps {
  data: any[];
}

export const ImpactBarChart: React.FC<ImpactBarChartProps> = ({ data }) => {
  const getColor = (type: string) => {
    return type === 'investment' ? '#22c55e' : '#ef4444';
  };

  console.log('Impact chart data:', data); // Debug log to see what data we're receiving

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout="horizontal"
          data={data}
          margin={{ top: 5, right: 30, left: 140, bottom: 5 }}
        >
          <XAxis type="number" />
          <YAxis dataKey="name" type="category" width={120} fontSize={14} />
          <Bar dataKey="value">
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={getColor(entry.type)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
