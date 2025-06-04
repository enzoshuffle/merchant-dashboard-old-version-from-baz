
import React from 'react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

interface MiniChartProps {
  data: { value: number }[];
  color: string;
}

export const MiniChart: React.FC<MiniChartProps> = ({ data, color }) => {
  return (
    <ResponsiveContainer width={80} height={30}>
      <LineChart data={data}>
        <Line 
          type="monotone" 
          dataKey="value" 
          stroke={color} 
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
};
