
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
      <div className="w-full h-full flex items-center justify-center">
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
      <div className="w-full h-full flex items-center justify-center">
        <p className="text-gray-500">No valid impact data to display</p>
      </div>
    );
  }

  const getBarColor = (type: string) => {
    return type === 'investment' ? '#7FDD9D' : '#FEF0FB';
  };

  const getBarStroke = (type: string) => {
    return type === 'investment' ? '#4AC270' : 'none';
  };

  // Custom label rendering function for vertical bars
  const renderCustomLabel = (props: any) => {
    const { x, y, width, height, value, payload } = props;
    const labelY = y - 10; // Position label above the bar
    const labelX = x + width / 2; // Center the label horizontally
    
    // Debug log to see the actual payload structure
    console.log('Label payload:', payload);
    console.log('Payload keys:', payload ? Object.keys(payload) : 'no payload');
    
    // Check if this is a cost item (Cost of Goods or Missed Revenue)
    // Try different ways to access the type field
    const isCostItem = payload && (
      payload.type === 'cost' || 
      payload.payload?.type === 'cost' ||
      (payload.name && (
        payload.name.includes('Cost of Goods') || 
        payload.name.includes('Missed Revenue')
      ))
    );
    
    const prefix = isCostItem ? '-' : '';
    const labelValue = `${prefix}£${(value / 1000).toFixed(1)}k`; // Add negative symbol for cost items
    
    return (
      <text
        x={labelX}
        y={labelY}
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-gray-700 text-sm font-medium"
        fontSize="11"
      >
        {labelValue}
      </text>
    );
  };

  // Transform data with shorter names for vertical chart
  const chartData = validData.map((item, index) => ({
    ...item,
    id: `item-${index}`,
    shortName: item.name.includes('Investment') ? 'Investment' : 
               item.name.includes('Cost of Goods') ? 'Cost of Goods' : 
               'Missed Revenue'
  }));

  console.log('Chart data prepared:', chartData);

  // Calculate max value for better scaling
  const maxValue = Math.max(...chartData.map(item => item.value));
  console.log('Max value for chart:', maxValue);

  // Custom tooltip component with proper styling
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const item = chartData.find(d => d.shortName === label);
      
      return (
        <div className="z-[9999] overflow-hidden rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 shadow-lg">
          <div className="font-medium">{item ? item.name : label}</div>
          <div className="text-gray-600">£{Math.round(data.value).toLocaleString()}</div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full h-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 35, right: 5, left: 5, bottom: 25 }}
        >
          <XAxis 
            dataKey="shortName"
            angle={-45}
            textAnchor="end"
            height={50}
            interval={0}
            tick={{ fontSize: 10 }}
            axisLine={false}
            tickLine={true}
          />
          <YAxis 
            tickFormatter={(value) => `£${(value / 1000).toFixed(0)}k`}
            domain={[0, maxValue * 1.1]}
            tick={{ fontSize: 10 }}
            width={50}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={false}
            wrapperStyle={{ zIndex: 9999 }}
          />
          <Bar 
            dataKey="value"
            radius={[4, 4, 0, 0]}
            label={renderCustomLabel}
          >
            {chartData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={getBarColor(entry.type)}
                stroke={getBarStroke(entry.type)}
                strokeWidth={entry.type === 'investment' ? 2 : 0}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
