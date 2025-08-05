
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { NewCustomerPercentage } from './NewCustomerPercentage';
import { calculateNewCustomerPercentage } from '@/utils/chartUtils';

interface StackedBarChartProps {
  data: any[];
  title: string;
  showCurrency?: boolean;
  rawData?: any[];
  type?: 'numbers' | 'spend';
}

export const StackedBarChart: React.FC<StackedBarChartProps> = ({ 
  data, 
  title, 
  showCurrency = false, 
  rawData = [],
  type = 'numbers'
}) => {
  const formatValue = (value: number) => {
    if (showCurrency) {
      return `£${value.toLocaleString()}`;
    }
    return value.toLocaleString();
  };

  const formatAxisValue = (value: number) => {
    if (showCurrency) {
      // Make the axis reactive to the actual data
      if (value >= 1000000) {
        return `£${(value / 1000000).toFixed(1)}M`;
      } else if (value >= 1000) {
        return `£${(value / 1000).toFixed(0)}k`;
      } else {
        return `£${value}`;
      }
    }
    return value.toString();
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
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
    return null;
  };

  // Calculate new customer percentage if rawData is provided
  const newCustomerPercentage = rawData.length > 0 
    ? calculateNewCustomerPercentage(rawData, type === 'numbers' ? 'Number' : 'Value')
    : 0;

  return (
    <div className="w-full h-80">
      <h4 className="text-lg font-medium text-gray-700 mb-4">{title}</h4>
      {rawData.length > 0 && (
        <NewCustomerPercentage 
          percentage={newCustomerPercentage} 
          type={type} 
        />
      )}
      <ResponsiveContainer width="100%" height="75%">
        <BarChart 
          data={data} 
          margin={{ top: 5, right: 30, left: 20, bottom: 20 }}
        >
          <XAxis 
            dataKey="month"
            tick={{ fill: '#000000', fontSize: 12 }}
            axisLine={false}
            tickLine={true}
          />
          <YAxis 
            tickFormatter={formatAxisValue}
            tick={{ fill: '#000000', fontSize: 12 }}
          />
          <Tooltip content={<CustomTooltip />} cursor={false} />
          <Bar 
            dataKey="Existing" 
            stackId="a" 
            fill="#DEE7E4" 
            stroke="#CAD8D4" 
            strokeWidth={2}
            radius={[0, 0, 0, 0]}
          />
          <Bar 
            dataKey="Reactivated" 
            stackId="a" 
            fill="#325976" 
            stroke="#0F2A41" 
            strokeWidth={2}
            radius={[0, 0, 0, 0]}
          />
          <Bar 
            dataKey="New" 
            stackId="a" 
            fill="#7FDD9D" 
            stroke="#4AC270" 
            strokeWidth={2}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
      <div className="flex items-center justify-center space-x-4 mt-2 text-sm">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#7FDD9D' }}></div>
          <span className="text-gray-900">New</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#325976' }}></div>
          <span className="text-gray-900">Reactivated</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#DEE7E4' }}></div>
          <span className="text-gray-900">Existing</span>
        </div>
      </div>
    </div>
  );
};
