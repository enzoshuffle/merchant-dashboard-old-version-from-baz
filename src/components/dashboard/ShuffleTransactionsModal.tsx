import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Download, FileText, Calendar, PoundSterling, Users, X } from 'lucide-react';
import { fetchDirectDebitTransactions, WeeklyTransactionData } from '@/utils/directDebitTransactionService';
import { posthog } from '@/lib/analytics';
import { loadEntityMappings } from '@/utils/gocardlessDataService';

interface ShuffleTransactionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  merchantName: string;
}

export const ShuffleTransactionsModal: React.FC<ShuffleTransactionsModalProps> = ({
  isOpen,
  onClose,
  merchantName
}) => {
  const [weeklyData, setWeeklyData] = useState<WeeklyTransactionData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState({ loaded: 0, total: 0, current: '' });
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadShuffleTransactions();
    } else {
      // Reset state when modal closes
      setWeeklyData([]);
      setError(null);
      setProgress({ loaded: 0, total: 0, current: '' });
      setCancelled(false);
    }
  }, [isOpen, merchantName]);

  const loadShuffleTransactions = async () => {
    try {
      setLoading(true);
      setError(null);
      setCancelled(false);
      console.log('🔍 [SHUFFLE-TRANSACTIONS] Loading transactions for merchant:', merchantName);
      try { posthog.capture('open_shuffle_transactions', { merchant: merchantName }); } catch {}
      
      // Load manifest first
      const manifestResponse = await fetch('/data/direct-debit-csvs/manifest.json');
      const manifest = await manifestResponse.json();
      const allFiles = manifest.files || [];
      
      // Get entity mappings to filter files for this merchant
      const mappings = await loadEntityMappings();
      const merchantMapping = mappings.find(mapping => 
        mapping.dashboardMerchant === merchantName.toLowerCase().replace(/\s+/g, '_')
      );
      
      if (!merchantMapping) {
        setError('No entity mapping found for this merchant');
        return;
      }
      
      // Filter files for this merchant
      const merchantFiles = allFiles.filter(fileName => {
        // Parse filename to get merchant name
        const parsed = parseCsvFilename(fileName);
        if (!parsed) return false;
        
        // Check if this file is for one of the merchant's entities
        return merchantMapping.directDebitEntities.some(entity => 
          normalizeToken(parsed.merchant) === normalizeToken(entity.entity)
        );
      });
      
      console.log('🔍 [SHUFFLE-TRANSACTIONS] Found', merchantFiles.length, 'files for merchant');
      
      if (merchantFiles.length === 0) {
        setError('No CSV files found for this merchant');
        return;
      }
      
      setProgress({ loaded: 0, total: merchantFiles.length, current: '' });
      
      // Progressive loading of CSV files
      const weeklyDataMap: { [weekStart: string]: WeeklyTransactionData } = {};
      
      for (let i = 0; i < merchantFiles.length; i++) {
        if (cancelled) break;
        
        const fileName = merchantFiles[i];
        setProgress({ loaded: i, total: merchantFiles.length, current: fileName });
        
        try {
          const fileResponse = await fetch(`/data/direct-debit-csvs/${encodeURIComponent(fileName)}`);
          const csvContent = await fileResponse.text();
          
          // Parse CSV and add to weekly data
          const transactions = parseDirectDebitCSV(csvContent);
          
          // Group transactions by week (simplified version of the logic from fetchDirectDebitTransactions)
          transactions.forEach(transaction => {
            if (!transaction.date) return;
            
            const parts = transaction.date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (!parts) return;
            
            const transactionDate = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
            const weekStart = getWeekStart(transactionDate);
            const weekKey = weekStart.toISOString().split('T')[0];
            
            if (!weeklyDataMap[weekKey]) {
              weeklyDataMap[weekKey] = {
                weekStart: weekKey,
                weekNumber: getWeekNumber(weekStart),
                totalAmount: 0,
                transactionCount: 0,
                transactions: [],
                sourceFiles: []
              };
            }
            
            weeklyDataMap[weekKey].totalAmount += transaction.amount;
            weeklyDataMap[weekKey].transactionCount += 1;
            weeklyDataMap[weekKey].transactions.push(transaction);
            
            if (!weeklyDataMap[weekKey].sourceFiles!.includes(fileName)) {
              weeklyDataMap[weekKey].sourceFiles!.push(fileName);
            }
          });
          
          // Update UI with current progress
          const currentWeeklyData = Object.values(weeklyDataMap).sort((a, b) => 
            new Date(b.weekStart).getTime() - new Date(a.weekStart).getTime()
          );
          setWeeklyData([...currentWeeklyData]);
          
        } catch (fileError) {
          console.warn(`Error processing file ${fileName}:`, fileError);
        }
      }
      
      if (!cancelled) {
        setProgress({ loaded: merchantFiles.length, total: merchantFiles.length, current: 'Complete' });
      }
      
    } catch (err) {
      setError('Failed to load Shuffle transactions');
      console.error('Error loading Shuffle transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  const cancelLoading = () => {
    setCancelled(true);
    setLoading(false);
  };

  // Helper functions (simplified versions from directDebitTransactionService)
  const normalizeToken = (s: string): string => {
    return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  };

  const parseCsvFilename = (fileName: string): { weekLabel: string; merchant: string } | null => {
    const patterns: Array<{label: string; re: RegExp}> = [
      { label: 'A', re: /^WK\d+\.\d+\s*-\s*W_?C\s+\d+\s+\w+\s+\d+\s*-\s*(.+?)\s*-\s*WK\s*\d+\s*-\s*\d+\s+\w+\.csv$/ },
      { label: 'B', re: /^WK\d+\.\d+\s*-\s*W_?C\s+\d+\s+\w+\s+\d+\s*-\s*(.+?)\s*-\s*WK\d+\.\d+\s*-\s*\d+\s+\w+\.csv$/ }
    ];

    for (const p of patterns) {
      const m = fileName.match(p.re);
      if (m) {
        const merchant = (m[1] || '').replace(/^[^A-Za-z0-9]+/, '').trim();
        return { weekLabel: p.label, merchant };
      }
    }
    return null;
  };

  const parseDirectDebitCSV = (csvContent: string): any[] => {
    const lines = csvContent.split('\n').map(l => l.replace(/\r$/, ''));
    if (lines.length === 0) return [];

    let headerIndex = lines.findIndex(l => /Account ID/i.test(l) && /Transaction information/i.test(l) && /Date/i.test(l));
    if (headerIndex === -1) return [];

    const headers = csvSafeSplit(lines[headerIndex]).map(h => h.split('"').join('').trim());
    const dataRows = lines.slice(headerIndex + 1).filter(l => l.trim().length > 0);

    const accountIdx = headers.findIndex(h => /^Account ID$/i.test(h));
    const infoIdx = headers.findIndex(h => /^Transaction information$/i.test(h));
    const dateIdx = headers.findIndex(h => /^Date$/i.test(h));
    const amountIdx = accountIdx >= 0 ? accountIdx + 1 : -1;

    if (accountIdx === -1 || infoIdx === -1 || dateIdx === -1 || amountIdx === -1) return [];

    return dataRows.map((line) => {
      const values = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(current);
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current);

      const get = (idx: number) => (values[idx] || '').replace(/^\"|\"$/g, '').trim();
      const amountRaw = get(amountIdx);
      const amount = parseFloat(amountRaw);
      if (Number.isNaN(amount)) return null;

      const normalizedDate = normalizeCsvDate(get(dateIdx));
      if (!normalizedDate) return null;

      return {
        accountId: get(accountIdx),
        amount,
        transactionInformation: get(infoIdx),
        date: normalizedDate,
        total: amount,
      };
    }).filter(Boolean);
  };

  const csvSafeSplit = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current);
    return out;
  };

  const normalizeCsvDate = (value: string): string => {
    if (!value) return '';
    let m = value.match(/^(\d{2})[-\/](\d{2})[-\/](\d{4})$/);
    if (m) {
      const [_, dd, mm, yyyy] = m;
      return `${yyyy}-${mm}-${dd}`;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return '';
  };

  const getWeekStart = (date: Date): Date => {
    const d = new Date(date.getTime());
    const day = d.getDay();
    const daysToSubtract = day === 0 ? 6 : day - 1;
    d.setDate(d.getDate() - daysToSubtract);
    return d;
  };

  const getWeekNumber = (date: Date): number => {
    const d = new Date(date.getTime());
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 4 - (d.getDay() || 7));
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return weekNo;
  };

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

  const downloadCSV = (weekData: WeeklyTransactionData) => {
    // Prefer downloading the original source files when available; fallback to generated CSV
    const originalFiles = (weekData.sourceFiles || []).slice();
    if (originalFiles.length > 0) {
      // If multiple source files contributed to this week, trigger downloads for each
      for (const fileName of originalFiles) {
        const a = document.createElement('a');
        a.href = `/data/direct-debit-csvs/${encodeURIComponent(fileName)}`;
        a.download = fileName; // Preserve exact server filename
        a.rel = 'noopener';
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      return;
    }

    // Fallback: generate a CSV from the parsed rows
    const csvContent = [
      ['Account ID', 'Amount', 'Transaction Information', 'Date', 'Location'],
      ...weekData.transactions.map(transaction => [
        transaction.accountId,
        transaction.amount.toFixed(2),
        transaction.transactionInformation,
        transaction.date,
        transaction.location || ''
      ])
    ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shuffle_transactions_${merchantName}_${weekData.weekStart}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const totalTransactions = weeklyData.reduce((sum, week) => sum + week.transactionCount, 0);
  const totalAmount = weeklyData.reduce((sum, week) => sum + week.totalAmount, 0);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Shuffle Transactions - {merchantName.replace(/_/g, ' ').toUpperCase()}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <div className="text-center">
                <div className="text-lg font-semibold text-gray-900 mb-2">
                  Loading Shuffle Transactions
                </div>
                <div className="text-sm text-gray-600 mb-4">
                  Processing {progress.total} CSV files for {merchantName.replace(/_/g, ' ').toUpperCase()}
                </div>
                <Progress 
                  value={(progress.loaded / progress.total) * 100} 
                  className="w-64 mb-2"
                />
                <div className="text-xs text-gray-500">
                  {progress.loaded} of {progress.total} files loaded
                </div>
                {progress.current && (
                  <div className="text-xs text-gray-400 mt-2 max-w-64 truncate">
                    Current: {progress.current}
                  </div>
                )}
              </div>
              <Button 
                onClick={cancelLoading}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <X className="h-4 w-4" />
                Cancel Loading
              </Button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded p-4 mb-4">
              <div className="text-red-800">{error}</div>
            </div>
          )}

          {!loading && !error && weeklyData.length === 0 && (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Shuffle Transactions Found</h3>
              <p className="text-gray-600">
                No direct debit CSV files found for this merchant.
              </p>
            </div>
          )}

          {!loading && !error && weeklyData.length > 0 && (
            <div className="space-y-6">
              {/* Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <Calendar className="h-5 w-5 text-blue-600" />
                  </div>
                  <p className="text-sm text-gray-600">Total Weeks</p>
                  <p className="text-xl font-bold text-gray-900">{weeklyData.length}</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <Users className="h-5 w-5 text-green-600" />
                  </div>
                  <p className="text-sm text-gray-600">Total Transactions</p>
                  <p className="text-xl font-bold text-gray-900">{totalTransactions}</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <PoundSterling className="h-5 w-5 text-purple-600" />
                  </div>
                  <p className="text-sm text-gray-600">Total Amount</p>
                  <p className="text-xl font-bold text-gray-900">{formatCurrency(totalAmount)}</p>
                </div>
              </div>

              {/* Weekly Data */}
              <div className="space-y-4">
                {weeklyData.map((weekData, index) => {
                  const weekEnd = getWeekEndDate(weekData.weekStart);
                  const uniqueCustomers = new Set(weekData.transactions.map(t => t.accountId)).size;
                  
                  return (
                    <div key={weekData.weekStart} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-gray-900">
                            Week {weekData.weekNumber} - {formatDate(weekData.weekStart)} to {formatDate(weekEnd.toISOString().split('T')[0])}
                          </h3>
                          <div className="flex items-center gap-4 mt-1">
                            <Badge variant="secondary" className="text-xs">
                              {weekData.transactionCount} transactions
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {uniqueCustomers} unique customers
                            </Badge>
                            <Badge variant="default" className="text-xs">
                              {formatCurrency(weekData.totalAmount)}
                            </Badge>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { try { posthog.capture('download_direct_debit_csv', { merchant: merchantName, weekStart: weekData.weekStart, files: (weekData.sourceFiles || []).length }); } catch {}; downloadCSV(weekData); }}
                          className="flex items-center gap-1"
                        >
                          <Download className="h-3 w-3" />
                          Download CSV
                        </Button>
                      </div>

                      <Separator className="mb-3" />

                      {/* Transaction Preview */}
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium text-gray-700">Transaction Preview (first 5):</h4>
                        <div className="space-y-1">
                          {weekData.transactions.slice(0, 5).map((transaction, txIndex) => (
                            <div key={txIndex} className="flex items-center justify-between text-sm py-1 px-2 bg-gray-50 rounded">
                              <div className="flex-1">
                                <span className="font-medium">{transaction.accountId}</span>
                                <span className="text-gray-600 ml-2">
                                  {transaction.transactionInformation.length > 50 
                                    ? `${transaction.transactionInformation.substring(0, 50)}...`
                                    : transaction.transactionInformation
                                  }
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="font-semibold">{formatCurrency(transaction.amount)}</span>
                                <span className="text-gray-500 ml-2">{formatDate(transaction.date)}</span>
                              </div>
                            </div>
                          ))}
                          {weekData.transactions.length > 5 && (
                            <div className="text-xs text-gray-500 text-center py-2">
                              ... and {weekData.transactions.length - 5} more transactions
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button onClick={onClose} variant="outline">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
