
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts';

interface ComparisonBarChartProps {
  data: any[];
  beforeValue?: number | null;
  afterValue?: number | null;
  useSingleValues?: boolean;
}

export const ComparisonBarChart: React.FC<ComparisonBarChartProps> = ({ 
  data, 
  beforeValue, 
  afterValue, 
  useSingleValues = false 
}) => {
  console.log('🔥 ComparisonBarChart rendered with:', { data, beforeValue, afterValue, useSingleValues });

  // Enhanced validation for single values
  const isValidValue = (value: any) => {
    return value !== null && value !== undefined && !isNaN(value) && isFinite(value);
  };

  // Use single values if provided, otherwise use the monthly data
  const chartData = useSingleValues && beforeValue !== undefined && afterValue !== undefined
    ? [
        { 
          name: 'Before', 
          value: isValidValue(beforeValue) ? beforeValue : null, 
          category: 'before' 
        },
        { 
          name: 'After', 
          value: isValidValue(afterValue) ? afterValue : null, 
          category: 'after' 
        }
      ]
    : data.map(item => ({
        month: item.month,
        before: item.before,
        after: item.after
      }));

  console.log('🔥 Chart data being used:', chartData);

  const formatValue = (value: number | null) => {
    if (!isValidValue(value)) {
      return "Insufficient data";
    }
    return `£${value!.toFixed(2)}`;
  };

  const formatAxisValue = (value: number) => {
    if (!isValidValue(value)) {
      return "";
    }
    // For values less than 1000, show the actual value with up to 2 decimal places
    if (value < 1000) {
      return `£${value.toFixed(value % 1 === 0 ? 0 : 2)}`;
    }
    // For larger values, use the k notation
    return `£${(value / 1000).toFixed(0)}k`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      if (useSingleValues) {
        const value = payload[0].value;
        return (
          <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
            <p className="text-black font-medium">{`${label}: ${formatValue(value)}`}</p>
          </div>
        );
      } else {
        return (
          <div className="bg-white border border-gray-200 rounded-lg p-3 shadow-lg">
            <p className="text-black font-medium mb-2">{`Month: ${label}`}</p>
            {payload.map((entry: any, index: number) => (
              <p key={index} className="text-black">
                {`${entry.name}: ${formatValue(entry.value)}`}
              </p>
            ))}
          </div>
        );
      }
    }
    return null;
  };

  // Check if we have any valid data to display
  const hasValidData = useSingleValues 
    ? isValidValue(beforeValue) || isValidValue(afterValue)
    : data.some(item => isValidValue(item.before) || isValidValue(item.after));

  if (!hasValidData) {
    return (
      <div className="w-full h-80">
        <h4 className="text-lg font-medium text-gray-700 mb-4">
          {useSingleValues ? "Average Meal Spend Comparison" : "Value Comparison"}
        </h4>
        <div className="flex items-center justify-center h-64 text-gray-500">
          Insufficient data available
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-80">
      <h4 className="text-lg font-medium text-gray-700 mb-4">
        {useSingleValues ? "Average Meal Spend Comparison" : "Value Comparison"}
      </h4>
      <ResponsiveContainer width="100%" height="75%">
        <BarChart 
          data={chartData} 
          margin={{ top: 5, right: 30, left: 20, bottom: useSingleValues ? 60 : 60 }}
        >
          <XAxis 
            dataKey={useSingleValues ? "name" : "month"}
            tick={{ fill: '#000000', fontSize: 12 }}
            axisLine={true}
            tickLine={true}
          />
          <YAxis 
            tickFormatter={formatAxisValue}
            tick={{ fill: '#000000', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} cursor={false} />
          {useSingleValues ? (
            <Bar dataKey="value" barSize={60} radius={[4, 4, 0, 0]}>
              {chartData.map((entry: any, index: number) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.category === 'before' ? '#C17FDD' : '#7FD5DD'} 
                  stroke={entry.category === 'before' ? '#AA4AC2' : '#4AAAC2'}
                  strokeWidth={2}
                />
              ))}
            </Bar>
          ) : (
            <>
              <Bar 
                dataKey="before" 
                fill="#C17FDD" 
                stroke="#AA4AC2" 
                strokeWidth={2}
                radius={[4, 4, 0, 0]}
              />
              <Bar 
                dataKey="after" 
                fill="#7FD5DD" 
                stroke="#4AAAC2" 
                strokeWidth={2}
                radius={[4, 4, 0, 0]}
              />
            </>
          )}
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-center space-x-4 mt-2 text-sm">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#C17FDD' }}></div>
          <span>{useSingleValues ? "Before" : "Value Before"}</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#7FD5DD' }}></div>
          <span>{useSingleValues ? "After" : "Value After"}</span>
        </div>
      </div>
    </div>
  );
};
