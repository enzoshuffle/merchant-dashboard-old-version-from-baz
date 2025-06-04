
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend } from 'recharts';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Info } from 'lucide-react';

interface Transaction {
  Date: string;
  Amount: string;
  Description: string;
  Merchant: string;
  [key: string]: any;
}

interface TransactionChartProps {
  transactions: Transaction[];
}

export const TransactionChart: React.FC<TransactionChartProps> = ({ transactions }) => {
  // Mock data for demonstration - in real implementation this would come from the API
  const chartData = [
    { month: 'Jan', Impact: 12000, CostGoods: -3000, MissedRevenue: -1500 },
    { month: 'Feb', Impact: 8000, CostGoods: -4000, MissedRevenue: -2000 },
    { month: 'Mar', Impact: 10000, CostGoods: -3500, MissedRevenue: -1800 },
    { month: 'Apr', Impact: 14000, CostGoods: -5000, MissedRevenue: -2200 },
    { month: 'May', Impact: 9000, CostGoods: -3200, MissedRevenue: -1600 },
    { month: 'Jun', Impact: 11000, CostGoods: -3800, MissedRevenue: -1900 },
    { month: 'Jul', Impact: 13000, CostGoods: -4200, MissedRevenue: -2100 },
    { month: 'Aug', Impact: 10500, CostGoods: -3600, MissedRevenue: -1750 },
    { month: 'Sep', Impact: 15000, CostGoods: -4800, MissedRevenue: -2400 },
    { month: 'Oct', Impact: 8500, CostGoods: -3100, MissedRevenue: -1550 },
    { month: 'Nov', Impact: 9500, CostGoods: -3400, MissedRevenue: -1700 },
    { month: 'Dec', Impact: 12500, CostGoods: -4100, MissedRevenue: -2050 }
  ];

  return (
    <div className="space-y-6">
      {/* ROI Summary Card */}
      <div className="bg-white rounded-lg border-0 shadow-sm p-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Shuffle has an 21.61% ROI on your business
            </h2>
            <p className="text-gray-600 mb-6 text-lg">
              Despite some overlap with existing customers, Shuffle drives net new growth for your business, with you being net positive £3,216
            </p>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-shuffle-teal rounded-full"></div>
                  <span className="font-medium text-gray-700">Shuffle Investment</span>
                </div>
                <span className="font-bold text-shuffle-teal text-lg">+ £14,884</span>
              </div>
              
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-shuffle-purple rounded-full"></div>
                  <span className="font-medium text-gray-700">Meal Cost</span>
                </div>
                <span className="font-bold text-shuffle-purple text-lg">- £8,067</span>
              </div>
              
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-purple-400 rounded-full"></div>
                  <span className="font-medium text-gray-700">Missed Revenue</span>
                </div>
                <span className="font-bold text-purple-400 text-lg">- £3,601</span>
              </div>
            </div>
          </div>
          
          <div className="flex justify-center">
            <div className="relative">
              <div className="w-64 h-64 rounded-full border-8 border-gray-200 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-4xl font-bold text-gray-900 mb-2">21.61%</div>
                  <div className="text-gray-600">ROI</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chart Section */}
      <div className="bg-white rounded-lg border-0 shadow-sm p-6">
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-bold text-gray-900">Net Reward Meals Impact</h3>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <Info className="h-4 w-4 text-gray-400" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>This chart shows the net impact of reward meals on your business, 
                  including the positive impact from new customers and the costs 
                  associated with providing rewards.</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <p className="text-gray-600">Based on Average Meal Gross Margin of 65%</p>
        </div>
        
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 40, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis 
              dataKey="month" 
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#6b7280', fontSize: 12 }}
            />
            <YAxis 
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#6b7280', fontSize: 12 }}
              tickFormatter={(value) => `£${Math.abs(value / 1000)}k`}
            />
            <Legend />
            <Bar 
              dataKey="Impact" 
              stackId="a" 
              fill="#4ECDC4" 
              name="Net Benefit"
              radius={[0, 0, 0, 0]}
            />
            <Bar 
              dataKey="CostGoods" 
              stackId="a" 
              fill="#E84393" 
              name="Investment"
              radius={[0, 0, 0, 0]}
            />
            <Bar 
              dataKey="MissedRevenue" 
              stackId="a" 
              fill="#A855F7" 
              name="Cost"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
