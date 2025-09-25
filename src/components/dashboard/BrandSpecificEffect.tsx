import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { Info, TrendingUp, Users, PoundSterling, Clock, TicketCheck } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';

interface BrandSpecificEffectProps {
  brandName: string;
  data: {
    totalUsers: number;
    newUsersCount: number;
    existingUsersCount: number;
    reactivatedUsersCount: number;
    newSpend: number;
    existingSpend: number;
    reactivatedSpend: number;
    totalSpend: number;
    avgAmountBefore: number;
    avgAmountAfter: number;
    medianAmountBefore: number;
    medianAmountAfter: number;
    avgFreqBeforePerWeek: number;
    avgFreqAfterPerWeek: number;
    avgFreqChangeRatio: number;
    medianFreqBeforePerWeek: number;
    medianFreqAfterPerWeek: number;
    medianFreqChangeRatio: number;
    totalValueBeforePerMonth: number;
    totalValueAfterPerMonth: number;
    changeInTotalValue: number;
  };
  isCompact?: boolean;
}

const COLORS = {
  // Blue shades
  new: '#1440B8',         // darkest blue
  existing: '#527FFF',    // mid blue
  reactivated: '#D1DDFF', // lightest blue
  // Impact chart colors
  before: '#D1DDFF',      // lightest blue
  after: '#1440B8',       // darkest blue
  text: {
    primary: '#0b0a0a',
    secondary: '#7f7871',
    muted: '#a8a199'
  }
};

export const GROWTH_THRESHOLDS = {
  newCustomerPct: 70,
  valueMultiplier: 1.1,
  freqMultiplier: 1.1,
};

export function getGrowthStoryRuleMapping() {
  return [
    {
      category: 'GROWING CUSTOMER BASE',
      condition: `new customers > ${GROWTH_THRESHOLDS.newCustomerPct}% of total users`,
      messageTemplate: 'Shuffle is bring new customers to your venue with {newPct}% new customers.',
      highlightTemplate: ''
    },
    {
      category: 'GROWING CUSTOMER VALUE',
      condition: `total value per user multiplier > ${GROWTH_THRESHOLDS.valueMultiplier}x`,
      messageTemplate: 'Shuffle is making your existing customers more valuable, with {valuePct}% growth in total value.',
      highlightTemplate: ''
    },
    {
      category: 'INCREASING CUSTOMER LOYALTY',
      condition: `visit frequency multiplier > ${GROWTH_THRESHOLDS.freqMultiplier}x`,
      messageTemplate: 'Shuffle encourages existing customers to visit {freqPct}% more often.',
      highlightTemplate: ''
    },
    {
      category: 'STEADY GROWTH',
      condition: 'otherwise',
      messageTemplate: 'Shuffle creates value with {newPct}% new customers. Speak to the team to explore other ways to drive more value!',
      highlightTemplate: ''
    }
  ];
}

export function getGrowthStoryExampleMessages() {
  // Build example values slightly above thresholds to trigger each rule
  const newPct = GROWTH_THRESHOLDS.newCustomerPct + 5;
  const freq = GROWTH_THRESHOLDS.freqMultiplier + 0.1;
  const value = GROWTH_THRESHOLDS.valueMultiplier + 0.2;
  const freqPct = (freq - 1) * 100;
  const valuePct = (value - 1) * 100;
  const afterPerMonth = '10,000';

  const rules = getGrowthStoryRuleMapping();
  return rules.map(r => {
    const message = r.messageTemplate
      .replace('{newPct}', newPct.toFixed(0))
      .replace('{freqPct}', freqPct.toFixed(0))
      .replace('{valuePct}', valuePct.toFixed(0))
      .replace('{afterPerMonth}', afterPerMonth);
    const highlight = r.highlightTemplate
      .replace('{newPct}', newPct.toFixed(0))
      .replace('{freqPct}', freqPct.toFixed(0))
      .replace('{valuePct}', valuePct.toFixed(0))
      .replace('{afterPerMonth}', afterPerMonth)
      .replace('{newSpendPct}', '45');
    return { category: r.category, message, highlight };
  });
}

const generateMessage = (data: BrandSpecificEffectProps['data']) => {
  const newCustomerPercentage = (data.newUsersCount / data.totalUsers) * 100;
  const frequencyMultiplier = data.medianFreqChangeRatio || (data.medianFreqAfterPerWeek && data.medianFreqBeforePerWeek ? (data.medianFreqAfterPerWeek / data.medianFreqBeforePerWeek) : data.avgFreqChangeRatio);
  const valueMultiplier = data.totalValueAfterPerMonth / data.totalValueBeforePerMonth;

  // Priority: new customers, then value per user, then frequency
  if (newCustomerPercentage > GROWTH_THRESHOLDS.newCustomerPct) {
    return {
      message: `Shuffle is bring new customers to your venue with ${newCustomerPercentage.toFixed(0)}% new customers.`,
      highlight: '',
      category: 'GROWING CUSTOMER BASE'
    };
  } else if (valueMultiplier > GROWTH_THRESHOLDS.valueMultiplier) {
    return {
      message: `Shuffle is making your existing customers more valuable, with ${((valueMultiplier - 1) * 100).toFixed(0)}% growth in total value.`,
      highlight: '',
      category: 'GROWING CUSTOMER VALUE'
    };
  } else if (frequencyMultiplier > GROWTH_THRESHOLDS.freqMultiplier) {
    return {
      message: `Shuffle encourages existing customers to visit ${((frequencyMultiplier - 1) * 100).toFixed(0)}% more often.`,
      highlight: '',
      category: 'INCREASING CUSTOMER LOYALTY'
    };
  } else {
    return {
      message: `Shuffle creates value with ${newCustomerPercentage.toFixed(0)}% new customers. Speak to the team to explore ways to grow this value`,
      highlight: '',
      category: 'STEADY GROWTH'
    };
  }
};

export const BrandSpecificEffect: React.FC<BrandSpecificEffectProps> = ({ brandName, data, isCompact = false }) => {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  const message = generateMessage(data);

  // Prepare donut chart data
  const donutData = [
    { name: 'New', value: data.newUsersCount, percentage: (data.newUsersCount / data.totalUsers) * 100 },
    { name: 'Existing', value: data.existingUsersCount, percentage: (data.existingUsersCount / data.totalUsers) * 100 },
    { name: 'Reactivated', value: data.reactivatedUsersCount, percentage: (data.reactivatedUsersCount / data.totalUsers) * 100 }
  ].filter(item => item.value > 0);

  // Prepare bar chart data
  const barCharts = [
    {
      title: 'Total Value per Month',
      data: [
        { name: 'Before', value: data.totalValueBeforePerMonth, color: COLORS.before },
        { name: 'After', value: data.totalValueAfterPerMonth, color: COLORS.after }
      ],
      multiplier: data.totalValueAfterPerMonth / data.totalValueBeforePerMonth,
      icon: PoundSterling,
      format: (value: number) => `£${value.toFixed(0)}`
    },
    {
      title: 'Visit Frequency',
      data: [
        { name: 'Before', value: data.medianFreqBeforePerWeek ?? data.avgFreqBeforePerWeek, color: COLORS.before },
        { name: 'After', value: data.medianFreqAfterPerWeek ?? data.avgFreqAfterPerWeek, color: COLORS.after }
      ],
      multiplier: (data.medianFreqAfterPerWeek && data.medianFreqBeforePerWeek && data.medianFreqBeforePerWeek > 0)
        ? (data.medianFreqAfterPerWeek / data.medianFreqBeforePerWeek)
        : data.avgFreqChangeRatio,
      icon: Clock,
      format: (value: number) => `${value.toFixed(2)}/week`
    },
    {
      title: 'Value per Meal',
      data: [
        { name: 'Before', value: data.medianAmountBefore ?? data.avgAmountBefore, color: COLORS.before },
        { name: 'After', value: data.medianAmountAfter ?? data.avgAmountAfter, color: COLORS.after }
      ],
      multiplier: (data.medianAmountBefore && data.medianAmountAfter && data.medianAmountBefore > 0)
        ? (data.medianAmountAfter / data.medianAmountBefore)
        : (data.avgAmountAfter / data.avgAmountBefore),
      icon: TrendingUp,
      format: (value: number) => `£${value.toFixed(2)}`
    }
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-200">
          <p className="font-semibold text-gray-800">{label}</p>
          <p className="text-sm text-gray-600">
            {payload[0].value.toFixed(2)}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full">
      {/* Brand Name Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-gray-900 tracking-tight">
          {brandName}
        </h2>
      </div>

      {/* Main Content Cards */}
      <div className="flex gap-6 mb-6">
        {/* Left Card - Customer Breakdown */}
        <Card className="flex-1 border border-gray-200 rounded-xl overflow-hidden hover:shadow-lg transition-all duration-300">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px]">
                Breakdown of Shuffle customers
              </CardTitle>
              <ResponsiveTooltip 
                content={
                  "This graphs shows the proportion of Shuffle customers that have ever been to your venue. Customers that have been to your venue are split between \"regulars\" (4+ annual visits for bars, and 3+ for cafes and restaurants) and those that have ever been - that Shuffle may have brought back to you"
                }
              >
                <Info className="h-4 w-4 text-gray-500 hover:text-gray-700 cursor-pointer transition-colors" />
              </ResponsiveTooltip>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-6">
              {/* Donut Chart */}
              <div className="relative h-64 w-64 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      onMouseEnter={(data) => setHoveredSegment(data.name)}
                      onMouseLeave={() => setHoveredSegment(null)}
                    >
                      {donutData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.name === 'New' ? COLORS.new : entry.name === 'Existing' ? COLORS.existing : COLORS.reactivated}
                          stroke="white"
                          strokeWidth={2}
                          className={`transition-all duration-200 ${hoveredSegment === entry.name ? 'opacity-80' : ''}`}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>

                {/* Center Text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <div className="text-center">
                    <div className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                      Total Customers
                    </div>
                    <div className="text-2xl font-semibold text-gray-900 mb-1">
                      {data.totalUsers}
                    </div>
                    <div className="text-xs text-gray-600">
                      With £{data.totalSpend.toFixed(0)} Sales
                    </div>
                  </div>
                </div>
              </div>

              {/* Labels Side-by-Side */}
              <div className="flex-1 space-y-4">
                {donutData.map((segment, index) => {
                  const isNew = segment.name === 'New';
                  const isExisting = segment.name === 'Existing';
                  const isReactivated = segment.name === 'Reactivated';
                  
                  return (
                    <div
                      key={segment.name}
                      className={`flex items-center gap-3 p-3 rounded-lg transition-all duration-200 ${
                        hoveredSegment === segment.name ? 'bg-gray-50 scale-105' : 'hover:bg-gray-50'
                      }`}
                      onMouseEnter={() => setHoveredSegment(segment.name)}
                      onMouseLeave={() => setHoveredSegment(null)}
                    >
                      {/* Color Indicator */}
                      <div
                        className="w-4 h-4 rounded-full flex-shrink-0"
                        style={{
                          backgroundColor: isNew ? COLORS.new : isExisting ? COLORS.existing : COLORS.reactivated
                        }}
                      />
                      
                      {/* Label Text */}
                      <div className="flex-1">
                        <div className="text-sm font-semibold text-gray-900">
                          {(() => {
                            const pct = segment.percentage.toFixed(0);
                            if (isNew) return `${pct}% have never been to your venue`;
                            if (isExisting) return `${pct}% are regulars of your venue`;
                            return `${pct}% of customers have ever been to your venue`;
                          })()}
                        </div>
                        <div className="text-xs text-gray-600">
                          {segment.value} customers
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Card - Impact Charts */}
        <Card className="flex-1 border border-gray-200 rounded-xl overflow-hidden hover:shadow-lg transition-all duration-300">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px]">
                Shuffle Customer Impact
              </CardTitle>
              <ResponsiveTooltip
                content={
                  "For Existing customers (that have ever been to your venue), this outlines the change in total value, and breaks this down into frequency and value per transaction"
                }
              >
                <Info className="h-4 w-4 text-gray-500 hover:text-gray-700 cursor-pointer transition-colors" />
              </ResponsiveTooltip>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {barCharts.map((chart, index) => {
                const IconComponent = chart.icon;
                return (
                  <div key={chart.title} className="relative">
                    <div className="flex items-center gap-2 mb-3">
                      <IconComponent className="h-4 w-4 text-gray-600" />
                      <h4 className="text-sm font-medium text-gray-700">{chart.title}</h4>
                    </div>
                    
                    <div className="relative h-20">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chart.data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                          <XAxis 
                            dataKey="name" 
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 11, fill: COLORS.text.muted }}
                          />
                          <YAxis hide />
                          <Bar 
                            dataKey="value" 
                            radius={[4, 4, 0, 0]}
                            // Remove grey overlay; keep tooltip only
                            onMouseEnter={() => undefined}
                            onMouseLeave={() => undefined}
                          >
                            {chart.data.map((entry, i) => (
                              <Cell 
                                key={`cell-${i}`} 
                                fill={entry.color}
                                className={`transition-all duration-200`}
                              />
                            ))}
                          </Bar>
                          <Tooltip 
                            cursor={false}
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                return (
                                  <div className="bg-white p-2 rounded shadow-lg border">
                                    <p className="text-sm font-medium">{payload[0].payload.name}</p>
                                    <p className="text-sm text-gray-600">{chart.format(Number(payload[0].value))}</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                      
                      {/* Percentage Difference Display */}
                      <div className="absolute top-0 right-0 bg-white px-2 py-1 rounded-lg shadow-sm border border-gray-200">
                        <div className="text-lg font-bold text-gray-900">
                          {(() => {
                            const diff = (chart.multiplier - 1) * 100;
                            const sign = diff >= 0 ? '+' : '';
                            return `${sign}${diff.toFixed(0)}%`;
                          })()}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Dynamic Message */}
            <div className="mt-6 pt-4 border-t border-gray-200">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 mt-1 text-green-600">
                  <TicketCheck className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-semibold text-green-700 uppercase tracking-wide">
                      {message.category}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 mb-2 leading-relaxed">
                    {message.message}
                  </p>
                  <p className="text-sm font-medium text-gray-800">
                    {message.highlight}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};