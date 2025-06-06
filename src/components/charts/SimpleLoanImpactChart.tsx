
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from 'recharts';

interface SimpleLoanImpactChartProps {
  data: Array<{
    name: string;
    value: number;
    type: 'investment' | 'cost';
  }>;
}

export const SimpleLoanImpactChart: React.FC<SimpleLoanImpactChartProps> = ({ data }) => {
  console.log('SimpleLoanImpactChart received data:', data);
  console.log('Data length:', data?.length);
  console.log('First item:', data?.[0]);

  if (!data || data.length === 0) {
    console.log('No data available for chart');
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <p className="text-gray-500">No impact data available</p>
      </div>
    );
  }

  // Filter out any items with zero or invalid values
  const validData = data.filter(item => item.value > 0);
  console.log('Valid data after filtering:', validData);

  if (validData.length === 0) {
    console.log('No valid data after filtering');
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <p className="text-gray-500">No valid impact data to display</p>
      </div>
    );
  }

  const getBarColor = (type: string) => {
    return type === 'investment' ? '#22c55e' : '#ef4444';
  };

  // Transform data to ensure proper structure for horizontal bar chart
  const chartData = validData.map((item, index) => ({
    ...item,
    id: `item-${index}`,
    displayName: item.name.length > 30 ? item.name.substring(0, 30) + '...' : item.name
  }));

  console.log('Chart data prepared:', chartData);

  // Calculate max value for better scaling
  const maxValue = Math.max(...chartData.map(item => item.value));
  console.log('Max value for chart:', maxValue);

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="horizontal"
          margin={{ top: 20, right: 40, left: 140, bottom: 20 }}
        >
          <XAxis 
            type="number"
            domain={[0, maxValue * 1.1]}
            tickFormatter={(value) => `£${(value / 1000).toFixed(0)}k`}
          />
          <YAxis 
            type="category"
            dataKey="displayName"
            width={130}
            tick={{ fontSize: 10 }}
          />
          <Tooltip
            formatter={(value: number) => [`£${value.toLocaleString()}`, 'Value']}
            labelStyle={{ color: '#374151' }}
          />
          <Bar 
            dataKey="value" 
            barSize={30}
          >
            {chartData.map((entry, index) => (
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
