import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveTooltip } from "@/components/ui/tooltip";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
  Label,
} from "recharts";
import { GroupData } from "@/types/merchant";
import { typography, colors } from "@/lib/typography";

interface ValuePerPoundChartProps {
  groupData: GroupData;
}

export const ValuePerPoundChart: React.FC<ValuePerPoundChartProps> = ({
  groupData,
}) => {
  // Calculate investment amount (LoanCompleted / 2, matching ShuffleImpactChart)
  const investmentAmount = (groupData.LoanCompleted || 0) / 2;

  // Calculate Shuffle cost per £1 borrowed
  const shuffleCostPerPound =
    investmentAmount > 0
      ? (groupData.MissedRevenue + groupData.CostGoods) / investmentAmount - 1
      : 0;

  // Updated assumptions: remove extra sales ROI; bank loan cost = 12%
  const roi = groupData.GroupROI; // no extra sales added
  const bankCost = 0.12; // 12% loan cost

  // Calculate value per £1 from Shuffle (1 + 15% ROI - Shuffle cost per £1)
  const shuffleValuePerPound = 1 + roi;

  // Bank value per £1 (1 - 12% loan cost)
  const bankValuePerPound = 1 - bankCost;

  // Chart data for vertical bars
  const chartData = [
    {
      name: "Shuffle",
      value: shuffleValuePerPound,
      color: colors.lime[700],
    },
    {
      name: "Bank Loan",
      value: bankValuePerPound,
      color: colors.lime[700],
    },
  ];

  // Debug logging
  console.log("🔍 [VALUE-PER-POUND] Chart data:", chartData);
  console.log("🔍 [VALUE-PER-POUND] Shuffle value:", shuffleValuePerPound);
  console.log("🔍 [VALUE-PER-POUND] Bank value:", bankValuePerPound);
  console.log("🔍 [VALUE-PER-POUND] Investment amount:", investmentAmount);
  console.log(
    "🔍 [VALUE-PER-POUND] Shuffle cost per pound:",
    shuffleCostPerPound
  );

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: "GBP",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <Card className="w-full bg-white border border-[#f0edeb] rounded-[12px]">
      <CardContent className="p-4">
        {/* Title matching main dashboard pattern */}
        <div className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] mb-4">
          Shuffle's Impact
        </div>
        {/* Side-by-side layout on md+ */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: Vertical Bar Chart */}
          <div className="space-y-4">
            <div className="h-[276px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 40, right: 30, left: 60, bottom: 40 }}
                >
                  <YAxis
                    domain={[
                      0,
                      Math.max(shuffleValuePerPound, bankValuePerPound) * 1.1,
                    ]}
                    ticks={[1.0]}
                    tick={{
                      fontSize: 12,
                      fill: colors.neutral[400],
                      fontFamily: "Onest",
                      fontWeight: 400,
                    }}
                    axisLine={{ stroke: colors.neutral[200], strokeWidth: 1.5 }}
                    tickLine={{ stroke: colors.neutral[200], strokeWidth: 1.5 }}
                    tickFormatter={(value) => `£${value.toFixed(1)}`}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{
                      fontSize: 12,
                      fill: colors.neutral[400],
                      fontFamily: "Onest",
                      fontWeight: 400,
                    }}
                    axisLine={{ stroke: colors.neutral[200], strokeWidth: 1.5 }}
                    tickLine={{ stroke: colors.neutral[200], strokeWidth: 1.5 }}
                  />
                  <ReferenceLine
                    y={1.0}
                    stroke={colors.neutral[200]}
                    strokeWidth={1.5}
                  />

                  {/* Bars with proper styling and labels */}
                  <Bar
                    dataKey="value"
                    radius={[12, 12, 0, 0]}
                    maxBarSize={62}
                    label={{
                      position: "top",
                      offset: 8,
                      style: {
                        fontSize: 12,
                        fontFamily: "Onest",
                        fontWeight: 600,
                        fill: "#3f3d3b",
                      },
                      formatter: (value: number) => formatCurrency(value),
                    }}
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Simplified Explanation */}
          <div className="flex flex-col justify-center space-y-4 max-w-[376px] min-w-[276px]">
            <p className="text-[#3f3d3b] text-xl font-semibold leading-7 tracking-[-0.32px]">
              Every £1 borrowed with Shuffle,{" "}
              {groupData.Merchant || "your business"} gets{" "}
              {formatCurrency(shuffleValuePerPound)}
            </p>

            <div className="flex items-center gap-2">
              <ResponsiveTooltip
                content={
                  <div className="space-y-2">
                    <div className="text-sm leading-5">
                      We work out your return by looking at:
                    </div>
                    <ul className="list-disc ml-4 space-y-1 text-sm">
                      <li>
                        The cost of serving Shuffle customers that are either
                        new to your venue or are not regulars, using a 30% cost
                        of goods industry benchmark
                      </li>
                      <li>
                        The missed revenue from Shuffle customers that are
                        regulars at your venue
                      </li>
                    </ul>
                    <div className="mt-2 text-xs text-gray-500">
                      We assume a business bank loan has a 12% interest rate.
                    </div>
                  </div>
                }
                className="inline-flex"
              >
                <span className="flex items-center gap-1 cursor-pointer hover:text-gray-800">
                  <div className="w-6 h-6 rounded-full bg-white border border-[#f0edeb] flex items-center justify-center">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M8 12V8M8 4H8.01M15 8C15 11.866 11.866 15 8 15C4.134 15 1 11.866 1 8C1 4.134 4.134 1 8 1C11.866 1 15 4.134 15 8Z"
                        stroke={colors.neutral[700]}
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <span className="text-[#3f3d3b] text-xs font-semibold leading-5 tracking-[-0.3px] underline">
                    How we calculate this
                  </span>
                </span>
              </ResponsiveTooltip>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
