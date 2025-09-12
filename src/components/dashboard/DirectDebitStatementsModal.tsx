import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { X, ChevronRight } from 'lucide-react';
import { WeeklyPaymentData } from '@/types/merchant';
import { getStatusDisplayText, getStatusBadgeColor } from '@/utils/gocardlessDataService';

interface DirectDebitStatementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  weeklyData: WeeklyPaymentData[];
  merchantName: string;
  onStatementClick: (statement: WeeklyPaymentData) => void;
}

export const DirectDebitStatementsModal: React.FC<DirectDebitStatementsModalProps> = ({
  isOpen,
  onClose,
  weeklyData,
  merchantName,
  onStatementClick
}) => {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const getWeekEndDate = (weekStart: string) => {
    const startDate = new Date(weekStart);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 6);
    return endDate;
  };

  const getDaysUntilCollection = (weekStart: string) => {
    const startDate = new Date(weekStart);
    const today = new Date();
    const diffTime = startDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getStatusText = (week: WeeklyPaymentData) => {
    if (week.status === 'pending') {
      const days = getDaysUntilCollection(week.weekStart);
      if (days > 0) {
        return `${days} days until collection`;
      } else {
        return 'Collecting payment';
      }
    } else if (week.status === 'paid_out') {
      return `Collected ${formatDate(week.chargeDate)}`;
    } else {
      return getStatusDisplayText(week.status);
    }
  };

  const getStatusTitle = (week: WeeklyPaymentData) => {
    if (week.status === 'pending') {
      return 'Collecting Payment';
    } else if (week.status === 'paid_out') {
      return 'Payment Received';
    } else {
      return 'Pending Payment';
    }
  };

  const getStatusBadgeVariant = (week: WeeklyPaymentData) => {
    if (week.status === 'paid_out') {
      return 'default'; // Green for paid
    } else if (week.status === 'pending') {
      return 'secondary'; // Blue for collecting
    } else {
      return 'outline'; // Grey for pending/failed
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Direct Debit Statements</h2>
            <p className="text-gray-600 mt-1">{merchantName}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {weeklyData.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">No payment data available</p>
            </div>
          ) : (
            <div className="space-y-4">
              {weeklyData.map((statement, index) => {
                const weekEnd = getWeekEndDate(statement.weekStart);
                const isCurrentStatement = index === 0;
                
                return (
                  <Card 
                    key={statement.weekStart} 
                    className={`cursor-pointer hover:shadow-md transition-shadow ${
                      isCurrentStatement ? 'ring-2 ring-blue-200' : ''
                    }`}
                    onClick={() => onStatementClick(statement)}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-gray-800 text-lg">
                              {getStatusTitle(statement)}
                            </h3>
                            {isCurrentStatement && (
                              <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                                Current
                              </Badge>
                            )}
                          </div>
                          
                          <div className="text-sm text-gray-600 mb-3">
                            {formatDate(statement.weekStart)} - {formatDate(weekEnd.toISOString().split('T')[0])}
                          </div>
                          
                          <div className="text-2xl font-bold text-gray-800 mb-1">
                            {formatCurrency(statement.totalAmount || statement.rewardMeals)}
                          </div>
                          
                          <div className="text-sm text-gray-600">
                            {getStatusText(statement)}
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-3">
                          <Badge variant={getStatusBadgeVariant(statement)}>
                            {getStatusDisplayText(statement.status)}
                          </Badge>
                          <ChevronRight className="h-5 w-5 text-gray-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
