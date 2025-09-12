import React from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from 'recharts';

interface ShuffleImpactChartProps {
  groupData: {
    LoanCompleted: number;
    CostGoods: number;
    MissedRevenue: number;
    NetCost: number;
  };
}

export const ShuffleImpactChart: React.FC<ShuffleImpactChartProps> = ({ groupData }) => {
  // Calculate the progressive values
  const shuffleInvestment = (groupData.LoanCompleted || 0) / 2;
  const mealCost = Math.abs(groupData.CostGoods) || 0;
  const missedRevenue = Math.abs(groupData.MissedRevenue) || 0;
  const netImpact = groupData.NetCost || 0;

  // Debug logging
  console.log('🔍 [SHUFFLE-IMPACT-CHART] Data:', {
    shuffleInvestment,
    mealCost,
    missedRevenue,
    netImpact
  });

  // Calculate remaining amounts after each subtraction
  const remainingAfterMealCost = Math.max(0, shuffleInvestment - mealCost);
  const remainingAfterMissedRevenue = Math.max(0, remainingAfterMealCost - missedRevenue);

  const chartData = [
    {
      name: 'Shuffle Investment',
      greenValue: Math.max(0, shuffleInvestment),
      pinkValue: 0,
      type: 'investment'
    },
    {
      name: 'Meal Cost',
      greenValue: Math.max(0, remainingAfterMealCost),
      pinkValue: mealCost,
      type: 'cost'
    },
    {
      name: 'Missed Revenue',
      greenValue: Math.max(0, remainingAfterMissedRevenue),
      pinkValue: missedRevenue,
      type: 'cost'
    },
    {
      name: netImpact >= 0 ? 'Net Impact' : 'Net Cost',
      greenValue: netImpact >= 0 ? netImpact : -Math.abs(netImpact),
      pinkValue: 0,
      type: netImpact >= 0 ? 'net' : 'cost'
    }
  ];

  // Calculate max and min values for Y-axis scaling (including negative values)
  const maxValue = Math.max(
    shuffleInvestment,
    remainingAfterMealCost + mealCost,
    remainingAfterMissedRevenue + missedRevenue,
    Math.abs(netImpact)
  );
  
  const minValue = Math.min(0, netImpact);

  // Debug logging
  console.log('🔍 [SHUFFLE-IMPACT-CHART] Chart data:', chartData);
  console.log('🔍 [SHUFFLE-IMPACT-CHART] Max value:', maxValue);
  console.log('🔍 [SHUFFLE-IMPACT-CHART] Chart values:', chartData.map(item => ({ name: item.name, greenValue: item.greenValue, pinkValue: item.pinkValue })));

  // Custom tooltip component
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const item = chartData.find(d => d.name === label);
      
      return (
        <div className="z-[9999] overflow-hidden rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 shadow-lg">
          <div className="font-medium">{item?.name}</div>
          <div className="text-gray-600">
            {item?.pinkValue > 0 ? (
              <>
                <div>Remaining: £{Math.round(item.greenValue).toLocaleString()}</div>
                <div>Cost: £{Math.round(item.pinkValue).toLocaleString()}</div>
              </>
            ) : (
              `£${Math.round(item?.greenValue || 0).toLocaleString()}`
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full h-full min-w-0" style={{ height: '300px' }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 35, right: 5, left: 5, bottom: 25 }}
        >
          <XAxis 
            dataKey="name"
            angle={-45}
            textAnchor="end"
            height={50}
            interval={0}
            tick={{ fontSize: 10 }}
            axisLine={false}
            tickLine={true}
          />
          <YAxis 
            tickFormatter={(value) => `£${(value / 1000).toFixed(0)}K`}
            domain={[minValue * 1.1, maxValue * 1.1]}
            tick={{ fontSize: 10 }}
            width={50}
            interval={0}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={false}
            wrapperStyle={{ zIndex: 9999 }}
          />
          
          {/* Green bars (base) */}
          <Bar 
            dataKey="greenValue"
            radius={[4, 4, 0, 0]}
            fill="#109317"
            stackId="stack"
          />
          
          {/* Pink dashed bars (stacked on top) */}
          <Bar 
            dataKey="pinkValue"
            radius={[4, 4, 0, 0]}
            fill="none"
            stroke="#FF69B4"
            strokeWidth={2}
            strokeDasharray="5,5"
            stackId="stack"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
