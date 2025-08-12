import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Legend } from 'recharts';

interface DualBarChartProps {
  data: { label: string; seriesA: number; seriesB: number }[];
  seriesALabel: string;
  seriesBLabel: string;
  currency?: boolean;
}

export const DualBarChart: React.FC<DualBarChartProps> = ({ data, seriesALabel, seriesBLabel, currency = true }) => {
  const formatValue = (value: number) => {
    if (!currency) return value;
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value);
  };

  const axisFormatter = (value: number) => {
    if (!currency) return String(value);
    if (value >= 1000000) return `£${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1000) return `£${(value / 1000).toFixed(0)}k`;
    return `£${value.toFixed(0)}`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
          <p className="text-black font-medium mb-2">{label}</p>
          {payload.map((entry: any, idx: number) => (
            <p key={idx} className="text-black">
              {`${entry.name}: ${formatValue(entry.value)}`}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full h-[26rem]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 24, left: 8, bottom: 24 }}>
          <XAxis dataKey="label" tick={{ fill: '#000', fontSize: 12 }} axisLine={false} tickLine={true} />
          <YAxis tickFormatter={axisFormatter} tick={{ fill: '#000', fontSize: 12 }} />
          <Tooltip content={<CustomTooltip />} cursor={false} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="seriesA" name={seriesALabel} fill="#325976" stroke="#0F2A41" strokeWidth={2} radius={[4, 4, 0, 0]} />
          <Bar dataKey="seriesB" name={seriesBLabel} fill="#7FDD9D" stroke="#4AC270" strokeWidth={2} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};


