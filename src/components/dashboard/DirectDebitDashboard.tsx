import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Info, TestTube, FileText } from 'lucide-react';
import { WeeklyPaymentData } from '@/types/merchant';
import { fetchGoCardlessData, getStatusDisplayText, getStatusBadgeColor } from '@/utils/gocardlessDataService';
import { ResponsiveTooltip } from '@/components/ui/tooltip';
import { DirectDebitStatementsModal } from './DirectDebitStatementsModal';
import { ShuffleTransactionsModal } from './ShuffleTransactionsModal';
import { runIntegrationTest } from '@/utils/directDebitTransactionService';

interface DirectDebitDashboardProps {
  merchantName: string;
}

export const DirectDebitDashboard: React.FC<DirectDebitDashboardProps> = ({
  merchantName
}) => {
  const [weeklyData, setWeeklyData] = useState<WeeklyPaymentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isShuffleModalOpen, setIsShuffleModalOpen] = useState(false);
  const [integrationTestResults, setIntegrationTestResults] = useState<any>(null);
  const [isRunningTest, setIsRunningTest] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        console.log('🔍 [DEBUG] Loading Direct Debit data for merchant:', merchantName);
        const data = await fetchGoCardlessData(merchantName);
        console.log('🔍 [DEBUG] Direct Debit data loaded:', data);
        setWeeklyData(data);
      } catch (err) {
        setError('Failed to load Direct Debit data');
        console.error('Error loading Direct Debit data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [merchantName]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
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

  const tooltipContent = (
    <p>Latest 3 direct debit statements and their status</p>
  );

  const handleViewAllClick = () => {
    setIsModalOpen(true);
  };

  const handleStatementClick = (statement: WeeklyPaymentData) => {
    console.log('Statement clicked:', statement);
    // TODO: Navigate to statement detail view
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
  };

  const handleShuffleTransactionsClick = () => {
    setIsShuffleModalOpen(true);
  };

  const handleShuffleModalClose = () => {
    setIsShuffleModalOpen(false);
  };

  const handleIntegrationTest = async () => {
    setIsRunningTest(true);
    try {
      const results = await runIntegrationTest(merchantName);
      setIntegrationTestResults(results);
      console.log('🧪 Integration test results:', results);
    } catch (error) {
      console.error('Integration test error:', error);
    } finally {
      setIsRunningTest(false);
    }
  };

  if (loading) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
            <span>Direct Debit Payments</span>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32">
            <div className="text-gray-500">Loading...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
            <span>Direct Debit Payments</span>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32">
            <div className="text-red-500">{error}</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (weeklyData.length === 0) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
          <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
            <span>Direct Debit Payments</span>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </CardTitle>
          <Separator className="mt-2" />
        </CardHeader>
        <CardContent className="p-4">
          <div className="flex items-center justify-center h-32">
            <div className="text-gray-500">No payment data available</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get the latest 3 statements
  const latestStatements = weeklyData.slice(0, 3);
  const currentStatement = latestStatements[0];
  const totalStatements = weeklyData.length;

  const dashboardContent = (
    <Card className="h-full">
      <CardHeader className="pb-2 pt-3 px-4 flex-shrink-0">
        <CardTitle className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] flex items-center justify-between">
          <span>Direct Debit Payments</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleShuffleTransactionsClick}
              className="px-3 py-1 text-xs bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full border flex items-center gap-1 font-semibold transition-colors"
            >
              <FileText className="h-3 w-3" />
              Shuffle Transactions
            </button>
            <ResponsiveTooltip content={tooltipContent}>
              <Info className="h-6 w-6 text-gray-500" />
            </ResponsiveTooltip>
          </div>
        </CardTitle>
        <Separator className="mt-2" />
      </CardHeader>
      <CardContent className="p-0 px-4 flex-1">
        {/* Integration Test Results */}
        {integrationTestResults && (
          <div className="p-4 bg-gray-50 border-b">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-gray-800">Integration Test Results</h3>
              <Badge variant={integrationTestResults.success ? "default" : "destructive"}>
                {integrationTestResults.success ? "✅ All Match" : "❌ Discrepancies Found"}
              </Badge>
            </div>
            <div className="text-sm text-gray-600">
              <p>Total Weeks: {integrationTestResults.summary.totalWeeks}</p>
              <p>Matching Weeks: {integrationTestResults.summary.matchingWeeks}</p>
              <p>Discrepant Weeks: {integrationTestResults.summary.discrepantWeeks}</p>
              {integrationTestResults.summary.averageDifference > 0 && (
                <p>Average Difference: £{integrationTestResults.summary.averageDifference.toFixed(2)}</p>
              )}
            </div>
            {integrationTestResults.discrepancies.length > 0 && (
              <div className="mt-2">
                <p className="text-sm font-semibold text-red-600">Discrepancies:</p>
                {integrationTestResults.discrepancies.map((d: any, index: number) => (
                  <div key={index} className="text-xs text-red-600">
                    Week {d.weekStart}: Direct Debit £{d.directDebitTotal.toFixed(2)} vs CSV £{d.csvTotal.toFixed(2)} 
                    (Diff: £{d.difference.toFixed(2)}, {d.percentageDiff.toFixed(1)}%)
                  </div>
                ))}
              </div>
            )}
            {integrationTestResults.matches && (
              <details className="mt-3" open>
                <summary className="text-sm font-semibold text-gray-700 cursor-pointer">Matched weeks ({integrationTestResults.matches.length || 0})</summary>
                {integrationTestResults.matches.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    {integrationTestResults.matches.map((m: any, index: number) => (
                      <div key={index} className="text-xs text-gray-700">
                        Week {m.weekStart}: Card £{m.directDebitTotal.toFixed(2)} vs CSV £{m.csvTotal.toFixed(2)} 
                        (Diff: £{m.difference.toFixed(2)}, {m.percentageDiff.toFixed(2)}%)
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-2 text-xs text-gray-500">No matched weeks yet.</div>
                )}
              </details>
            )}
          </div>
        )}
        {/* Header Section */}
        <div className="py-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm text-gray-600">
              {currentStatement ? `${formatDate(currentStatement.weekStart)} - Present` : 'No current statement'}
            </div>
            <Badge variant="secondary" className="text-xs">
              Updated 3 days ago
            </Badge>
          </div>
          <div className="text-3xl font-bold text-gray-800">
            {currentStatement ? formatCurrency(currentStatement.totalAmount || currentStatement.rewardMeals) : '£0.00'}
          </div>
        </div>

        <Separator className="mb-4" />

        {/* Statement List */}
        <div className="space-y-3 mb-4">
          {latestStatements.map((statement, index) => {
            const weekEnd = getWeekEndDate(statement.weekStart);
            const opacity = index === 0 ? 1 : index === 1 ? 0.66 : 0.33;
            
            return (
              <div 
                key={statement.weekStart} 
                className="flex items-center justify-between py-2"
                style={{ opacity }}
              >
                <div className="flex-1">
                  <div className="font-semibold text-gray-800">
                    {getStatusTitle(statement)}
                  </div>
                  <div className="text-sm text-gray-600">
                    {formatDate(statement.weekStart)} - {formatDate(weekEnd.toISOString().split('T')[0])}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-gray-800">
                    {formatCurrency(statement.totalAmount || statement.rewardMeals)}
                  </div>
                  <div className="text-sm text-gray-600">
                    {getStatusText(statement)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* View All Button */}
        <div className="pt-2">
          <button 
            className="w-full py-2 px-4 bg-gray-100 hover:bg-gray-200 rounded-full text-sm font-semibold text-gray-800 transition-colors"
            onClick={handleViewAllClick}
          >
            View All ({totalStatements}) payments
          </button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <>
      {dashboardContent}
      <DirectDebitStatementsModal
        isOpen={isModalOpen}
        onClose={handleModalClose}
        weeklyData={weeklyData}
        merchantName={merchantName}
        onStatementClick={handleStatementClick}
      />
      <ShuffleTransactionsModal
        isOpen={isShuffleModalOpen}
        onClose={handleShuffleModalClose}
        merchantName={merchantName}
      />
    </>
  );
};
