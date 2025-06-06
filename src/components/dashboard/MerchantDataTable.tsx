
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';

interface MerchantDataTableProps {
  merchantName: string;
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
}

export const MerchantDataTable: React.FC<MerchantDataTableProps> = ({
  merchantName,
  groupData,
  calculatedMetrics
}) => {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-800">
          {merchantName} - Merchant Overview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="font-semibold">Metric</TableHead>
              <TableHead className="font-semibold">Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-medium">Loan Completed</TableCell>
              <TableCell>£{groupData.LoanCompleted.toLocaleString()}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Loan Remaining</TableCell>
              <TableCell>£{groupData.LoanRemaining.toLocaleString()}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Percent Loan Completed</TableCell>
              <TableCell>{calculatedMetrics.percentLoanCompleted.toFixed(1)}%</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Cost of Goods</TableCell>
              <TableCell>£{groupData.CostGoods.toLocaleString()}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Missed Revenue</TableCell>
              <TableCell>£{groupData.MissedRevenue.toLocaleString()}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Net Impact</TableCell>
              <TableCell className="font-semibold text-green-600">
                £{calculatedMetrics.netImpact.toLocaleString()}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell className="font-medium">Loan ROI</TableCell>
              <TableCell className="font-semibold text-blue-600">
                {calculatedMetrics.loanROI.toFixed(1)}%
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};
