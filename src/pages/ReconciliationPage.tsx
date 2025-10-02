import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RefreshCw, Download, AlertTriangle, CheckCircle, Lock, Unlock, ExternalLink, Code, FileText, Database } from 'lucide-react';
import { runIntegrationTest } from '@/utils/directDebitTransactionService';
import { loadEntityMappings } from '@/utils/gocardlessDataService';
import { EntityMapping } from '@/types/merchant';

interface ReconciliationResult {
  merchantName: string;
  success: boolean;
  summary: {
    totalWeeks: number;
    matchingWeeks: number;
    discrepantWeeks: number;
    averageDifference: number;
  };
  discrepancies: Array<{
    weekStart: string;
    directDebitTotal: number;
    csvTotal: number;
    difference: number;
    percentageDiff: number;
    gocardlessData?: any;
    csvData?: any;
    csvFiles?: string[];
  }>;
  matches: Array<{
    weekStart: string;
    directDebitTotal: number;
    csvTotal: number;
    difference: number;
    percentageDiff: number;
    gocardlessData?: any;
    csvData?: any;
    csvFiles?: string[];
  }>;
  analysis: {
    csvOnlyWeeks: Array<{ weekStart: string; csvTotal: number; csvFiles?: string[] }>;
    gocardlessOnlyWeeks: Array<{ weekStart: string; directDebitTotal: number; gocardlessData?: any }>;
    discrepancyPatterns: {
      csvHigher: number;
      gocardlessHigher: number;
      zeroCsvWeeks: number;
      zeroGocardlessWeeks: number;
    };
    recommendations: string[];
  };
}

export const ReconciliationPage: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessKey, setAccessKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<ReconciliationResult[]>([]);
  const [merchants, setMerchants] = useState<EntityMapping[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  // Simple 16-digit key authentication
  const ACCESS_KEY = 'SHUFFLE202500000'; // 16 characters: SHUFFLE202500000

  // Dynamic URL based on environment
  const getBaseUrl = () => {
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'https://merchant-link-dashboard-view-09e7ed.vercel.app';
  };

  const [selectedDashboard, setSelectedDashboard] = useState('dashboard');
  
  const dashboardOptions = [
    { value: 'dashboard', label: 'Full Dashboard (Clean)', url: '/iframe/dashboard/auto' },
    { value: 'dev-dashboard', label: 'Dev Dashboard (With Dev Menu)', url: '/iframe/dev-dashboard/auto' },
    { value: 'pos-insights', label: 'POS Insights', url: '/iframe/pos-insights/auto' }
  ];
  
  const selectedOption = dashboardOptions.find(opt => opt.value === selectedDashboard) || dashboardOptions[0];
  const dashboardUrl = `${getBaseUrl()}${selectedOption.url}`;
  const iframeUrl = `${getBaseUrl()}${selectedOption.url}`;

  useEffect(() => {
    // Load merchants for reconciliation
    const loadMerchants = async () => {
      try {
        const mappings = await loadEntityMappings();
        setMerchants(mappings);
      } catch (err) {
        console.error('Error loading merchants:', err);
      }
    };
    loadMerchants();
  }, []);

  const handleAuthentication = () => {
    if (accessKey === ACCESS_KEY) {
      setIsAuthenticated(true);
      setError(null);
    } else {
      setError('Invalid access key. Please enter the correct 16-character key.');
    }
  };

  const handleReconciliation = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const reconciliationResults: ReconciliationResult[] = [];
      
      // Run reconciliation for each merchant
      for (const merchant of merchants) {
        console.log(`Running reconciliation for: ${merchant.dashboardMerchant}`);
        try {
          const result = await runIntegrationTest(merchant.dashboardMerchant);
          reconciliationResults.push({
            merchantName: merchant.dashboardMerchant,
            ...result
          });
        } catch (err) {
          console.error(`Error reconciling ${merchant.dashboardMerchant}:`, err);
          reconciliationResults.push({
            merchantName: merchant.dashboardMerchant,
            success: false,
            summary: { totalWeeks: 0, matchingWeeks: 0, discrepantWeeks: 0, averageDifference: 0 },
            discrepancies: [],
            matches: [],
            analysis: {
              csvOnlyWeeks: [],
              gocardlessOnlyWeeks: [],
              discrepancyPatterns: { csvHigher: 0, gocardlessHigher: 0, zeroCsvWeeks: 0, zeroGocardlessWeeks: 0 },
              recommendations: [`Error processing ${merchant.dashboardMerchant}`]
            }
          });
        }
      }
      
      setResults(reconciliationResults);
    } catch (err) {
      setError('Failed to run reconciliation. Please try again.');
      console.error('Reconciliation error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  };

  const downloadCSV = (merchantName: string, data: any[], type: 'discrepancies' | 'matches') => {
    const csvContent = [
      ['Week Start', 'Direct Debit Total', 'CSV Total', 'Difference', 'Percentage Diff'],
      ...data.map(item => [
        item.weekStart,
        item.directDebitTotal.toFixed(2),
        item.csvTotal.toFixed(2),
        item.difference.toFixed(2),
        item.percentageDiff.toFixed(2)
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${merchantName}_${type}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex items-center justify-center mb-4">
              <Lock className="h-8 w-8 text-gray-600" />
            </div>
            <CardTitle>Access Reconciliation Dashboard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Enter 16-character access key:
              </label>
              <Input
                type="password"
                value={accessKey}
                onChange={(e) => setAccessKey(e.target.value)}
                placeholder="Enter 16-character access key"
                maxLength={16}
                className="text-center font-mono"
              />
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <Button 
              onClick={handleAuthentication} 
              className="w-full"
              disabled={accessKey.length !== 16}
            >
              <Unlock className="h-4 w-4 mr-2" />
              Access Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Merchant Dashboard Controls</h1>
          <p className="text-gray-600">
            Compare GoCardless direct debit data with CSV transaction data across all merchants
          </p>
        </div>

        {/* Dashboard Access */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ExternalLink className="h-5 w-5" />
              Dashboard Access
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Dashboard
                  </label>
                  <Select value={selectedDashboard} onValueChange={setSelectedDashboard}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {dashboardOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  variant="outline"
                  onClick={() => window.open(dashboardUrl, '_blank')}
                  className="mt-6"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View Dashboard
                </Button>
              </div>
              
              <div className="flex items-center gap-2 pt-2 border-t">
                <Button
                  variant="secondary"
                  onClick={() => window.open(`${getBaseUrl()}/internal/dashboard/auto`, '_blank')}
                  className="flex items-center gap-2"
                >
                  <Database className="h-4 w-4" />
                  Dev Menu Dashboard (Development & Testing)
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Softr Embedding */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code className="h-5 w-5" />
              Embed in Softr
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <p className="text-gray-600 text-sm">
                Copy this code to embed the selected dashboard in Softr with automatic company name detection.
              </p>
              
              <div className="bg-gray-100 p-4 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">Embed Code:</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigator.clipboard.writeText(`<script>
(function () {
  const ORIGIN = '${getBaseUrl()}';
  const URL = ORIGIN + '${selectedOption.url}';
  const DEFAULT_HEIGHT = 650;

  const scriptEl = document.currentScript;
  const host =
    scriptEl.closest('#custom-code1, #custom-code2, [id*="custom-code"], [class*="custom-code"]') ||
    scriptEl.parentElement ||
    document.body;

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'width:100%;min-height:' + DEFAULT_HEIGHT + 'px;display:block;margin:0;padding:0;border:none;overflow:hidden;background:transparent';
  host.insertBefore(wrapper, host.firstChild);

  const iframe = document.createElement('iframe');
  iframe.src = URL;
  iframe.title = '${selectedOption.label}';
  iframe.allow = 'clipboard-write; fullscreen';
  iframe.style.cssText = 'width:100%;height:100%;min-height:' + DEFAULT_HEIGHT + 'px;display:block;border:none;background:#fff';

  try {
    const ro = new ResizeObserver(() => {
      const h = Math.max(wrapper.clientHeight, DEFAULT_HEIGHT);
      iframe.style.minHeight = h + 'px';
    });
    ro.observe(host);
  } catch (e) {}

  iframe.onload = () => {
    const u = window.logged_in_user || {};
    const companyName = u['Company Name'];
    if (!companyName) return;
    const email = u['Contact Email'] || u.softr_user_email || '';
    const role = u.Status || 'unknown';
    const fullName = u['Contact Name'] || u.softr_user_full_name || '';

    iframe.contentWindow.postMessage({ type: 'COMPANY_NAME', companyName }, ORIGIN);

    const merchantSlug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    iframe.contentWindow.postMessage({
      type: 'merchant-analytics-identify',
      payload: {
        distinctId: email || companyName,
        userProps: { role, email, fullName, companyName, source: 'softr' },
        merchantSlug,
        merchantProps: { merchantName: companyName, status: role }
      }
    }, ORIGIN);

    iframe.contentWindow.postMessage({
      type: 'merchant-context',
      payload: { companyName }
    }, ORIGIN);
  };

  wrapper.appendChild(iframe);
})();
</script>`)}
                  >
                    <Code className="h-3 w-3 mr-1" />
                    Copy Code
                  </Button>
                </div>
                <pre className="text-xs text-gray-800 overflow-x-auto">
{`<script>
(function () {
  const ORIGIN = '${getBaseUrl()}';
  const URL = ORIGIN + '${selectedOption.url}';
  const DEFAULT_HEIGHT = 650;

  const scriptEl = document.currentScript;
  const host =
    scriptEl.closest('#custom-code1, #custom-code2, [id*="custom-code"], [class*="custom-code"]') ||
    scriptEl.parentElement ||
    document.body;

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'width:100%;min-height:' + DEFAULT_HEIGHT + 'px;display:block;margin:0;padding:0;border:none;overflow:hidden;background:transparent';
  host.insertBefore(wrapper, host.firstChild);

  const iframe = document.createElement('iframe');
  iframe.src = URL;
  iframe.title = '${selectedOption.label}';
  iframe.allow = 'clipboard-write; fullscreen';
  iframe.style.cssText = 'width:100%;height:100%;min-height:' + DEFAULT_HEIGHT + 'px;display:block;border:none;background:#fff';

  try {
    const ro = new ResizeObserver(() => {
      const h = Math.max(wrapper.clientHeight, DEFAULT_HEIGHT);
      iframe.style.minHeight = h + 'px';
    });
    ro.observe(host);
  } catch (e) {}

  iframe.onload = () => {
    const u = window.logged_in_user || {};
    const companyName = u['Company Name'];
    if (!companyName) return;
    const email = u['Contact Email'] || u.softr_user_email || '';
    const role = u.Status || 'unknown';
    const fullName = u['Contact Name'] || u.softr_user_full_name || '';

    iframe.contentWindow.postMessage({ type: 'COMPANY_NAME', companyName }, ORIGIN);

    const merchantSlug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    iframe.contentWindow.postMessage({
      type: 'merchant-analytics-identify',
      payload: {
        distinctId: email || companyName,
        userProps: { role, email, fullName, companyName, source: 'softr' },
        merchantSlug,
        merchantProps: { merchantName: companyName, status: role }
      }
    }, ORIGIN);

    iframe.contentWindow.postMessage({
      type: 'merchant-context',
      payload: { companyName }
    }, ORIGIN);
  };

  wrapper.appendChild(iframe);
})();
</script>`}
                </pre>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Controls */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Run Reconciliation</h3>
                <p className="text-sm text-gray-600">
                  Process all {merchants.length} merchants and identify discrepancies
                </p>
              </div>
              <Button 
                onClick={handleReconciliation} 
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                {isLoading ? 'Processing...' : 'Recalculate All'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Error Display */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="space-y-6">
            {/* Summary Cards with Tabs */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Reconciliation Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="overview" className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      Overview
                    </TabsTrigger>
                    <TabsTrigger value="matches" className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      Matches ({results.reduce((sum, r) => sum + r.summary.matchingWeeks, 0)})
                    </TabsTrigger>
                    <TabsTrigger value="discrepancies" className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Discrepancies ({results.reduce((sum, r) => sum + r.summary.discrepantWeeks, 0)})
                    </TabsTrigger>
                    <TabsTrigger value="csv-only" className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      CSV Only ({results.reduce((sum, r) => sum + r.analysis.csvOnlyWeeks.length, 0)})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="overview" className="mt-6">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-gray-600">Total Merchants</p>
                              <p className="text-2xl font-bold text-gray-900">{results.length}</p>
                            </div>
                            <Database className="h-8 w-8 text-blue-600" />
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-gray-600">Successful Reconciliations</p>
                              <p className="text-2xl font-bold text-green-600">
                                {results.filter(r => r.success).length}
                              </p>
                            </div>
                            <CheckCircle className="h-8 w-8 text-green-600" />
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-gray-600">Total Discrepancies</p>
                              <p className="text-2xl font-bold text-red-600">
                                {results.reduce((sum, r) => sum + r.summary.discrepantWeeks, 0)}
                              </p>
                            </div>
                            <AlertTriangle className="h-8 w-8 text-red-600" />
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-gray-600">Avg Discrepancy</p>
                              <p className="text-2xl font-bold text-orange-600">
                                {formatCurrency(results.reduce((sum, r) => sum + r.summary.averageDifference, 0) / results.length || 0)}
                              </p>
                            </div>
                            <AlertTriangle className="h-8 w-8 text-orange-600" />
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

                  <TabsContent value="matches" className="mt-6">
                    <div className="space-y-4">
                      {results.map((result, index) => (
                        result.matches.length > 0 && (
                          <Card key={index}>
                            <CardHeader>
                              <CardTitle className="text-lg">
                                {result.merchantName.replace(/_/g, ' ').toUpperCase()}
                                <Badge variant="default" className="ml-2">✅ {result.matches.length} Matches</Badge>
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-3">
                                {result.matches.map((match, matchIndex) => (
                                  <div key={matchIndex} className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                                    <div className="flex-1">
                                      <div className="font-semibold text-gray-900">{match.weekStart}</div>
                                      <div className="text-sm text-gray-600">
                                        GoCardless: {formatCurrency(match.directDebitTotal)} | 
                                        CSV: {formatCurrency(match.csvTotal)} | 
                                        Diff: {formatCurrency(match.difference)} ({match.percentageDiff.toFixed(2)}%)
                                      </div>
                                      {match.csvFiles && match.csvFiles.length > 0 ? (
                                        <div className="text-xs text-gray-500 mt-1">
                                          <div className="font-semibold">CSV Files:</div>
                                          {match.csvFiles.map((file, idx) => (
                                            <div key={idx} className="flex items-center gap-1">
                                              <a 
                                                href={`/data/direct-debit-csvs/${encodeURIComponent(file)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-600 hover:text-blue-800 underline"
                                              >
                                                {file}
                                              </a>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="text-xs text-red-600 mt-1 font-semibold">
                                          ⚠️ No CSV files found for this week
                                        </div>
                                      )}
                                      {match.gocardlessData && (
                                        <div className="text-xs text-gray-500 mt-1">
                                          <div className="font-semibold">GoCardless Data:</div>
                                          <div>Total: {formatCurrency(match.gocardlessData.totalAmount || match.gocardlessData.rewardMeals)}</div>
                                          <div>Week: {match.gocardlessData.weekStart}</div>
                                          {match.gocardlessData.payments && match.gocardlessData.payments.length > 0 && (
                                            <div className="mt-1">
                                              <div className="font-semibold">Payment Entities:</div>
                                              {match.gocardlessData.payments.slice(0, 3).map((payment: any, idx: number) => (
                                                <div key={idx} className="text-xs">
                                                  <div>• {payment['customers.company_name'] || payment['customers.given_name'] + ' ' + payment['customers.family_name'] || payment.description || 'Unknown Entity'}</div>
                                                  <div className="text-gray-400">Amount: {formatCurrency(payment.amount)} | Status: {payment.status}</div>
                                                </div>
                                              ))}
                                              {match.gocardlessData.payments.length > 3 && (
                                                <div className="text-gray-400">... and {match.gocardlessData.payments.length - 3} more payments</div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <Badge variant="secondary" className="text-green-700 bg-green-100">
                                      ✓ Match
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )
                      ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="discrepancies" className="mt-6">
                    <div className="space-y-4">
                      {results.map((result, index) => (
                        result.discrepancies.length > 0 && (
                          <Card key={index}>
                            <CardHeader>
                              <CardTitle className="text-lg">
                                {result.merchantName.replace(/_/g, ' ').toUpperCase()}
                                <Badge variant="destructive" className="ml-2">❌ {result.discrepancies.length} Discrepancies</Badge>
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-3">
                                {result.discrepancies.map((discrepancy, discIndex) => (
                                  <div key={discIndex} className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                                    <div className="flex-1">
                                      <div className="font-semibold text-gray-900">{discrepancy.weekStart}</div>
                                      <div className="text-sm text-gray-600">
                                        GoCardless: {formatCurrency(discrepancy.directDebitTotal)} | 
                                        CSV: {formatCurrency(discrepancy.csvTotal)} | 
                                        Diff: {formatCurrency(discrepancy.difference)} ({discrepancy.percentageDiff.toFixed(2)}%)
                                      </div>
                                      {discrepancy.csvFiles && discrepancy.csvFiles.length > 0 ? (
                                        <div className="text-xs text-gray-500 mt-1">
                                          <div className="font-semibold">CSV Files:</div>
                                          {discrepancy.csvFiles.map((file, idx) => (
                                            <div key={idx} className="flex items-center gap-1">
                                              <a 
                                                href={`/data/direct-debit-csvs/${encodeURIComponent(file)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-600 hover:text-blue-800 underline"
                                              >
                                                {file}
                                              </a>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="text-xs text-red-600 mt-1 font-semibold">
                                          ⚠️ No CSV files found for this week
                                        </div>
                                      )}
                                      {discrepancy.gocardlessData && (
                                        <div className="text-xs text-gray-500 mt-1">
                                          <div className="font-semibold">GoCardless Data:</div>
                                          <div>Total: {formatCurrency(discrepancy.gocardlessData.totalAmount || discrepancy.gocardlessData.rewardMeals)}</div>
                                          <div>Week: {discrepancy.gocardlessData.weekStart}</div>
                                          {discrepancy.gocardlessData.payments && discrepancy.gocardlessData.payments.length > 0 && (
                                            <div className="mt-1">
                                              <div className="font-semibold">Payment Entities:</div>
                                              {discrepancy.gocardlessData.payments.slice(0, 3).map((payment: any, idx: number) => (
                                                <div key={idx} className="text-xs">
                                                  <div>• {payment['customers.company_name'] || payment['customers.given_name'] + ' ' + payment['customers.family_name'] || payment.description || 'Unknown Entity'}</div>
                                                  <div className="text-gray-400">Amount: {formatCurrency(payment.amount)} | Status: {payment.status}</div>
                                                </div>
                                              ))}
                                              {discrepancy.gocardlessData.payments.length > 3 && (
                                                <div className="text-gray-400">... and {discrepancy.gocardlessData.payments.length - 3} more payments</div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <Badge variant="destructive">
                                      ❌ Discrepancy
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )
                      ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="csv-only" className="mt-6">
                    <div className="space-y-4">
                      {results.map((result, index) => (
                        result.analysis.csvOnlyWeeks.length > 0 && (
                          <Card key={index}>
                            <CardHeader>
                              <CardTitle className="text-lg">
                                {result.merchantName.replace(/_/g, ' ').toUpperCase()}
                                <Badge variant="outline" className="ml-2">📄 {result.analysis.csvOnlyWeeks.length} CSV Only</Badge>
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-3">
                                {result.analysis.csvOnlyWeeks.map((csvWeek, csvIndex) => (
                                  <div key={csvIndex} className="flex justify-between items-center p-3 bg-yellow-50 rounded-lg">
                                    <div className="flex-1">
                                      <div className="font-semibold text-gray-900">{csvWeek.weekStart}</div>
                                      <div className="text-sm text-gray-600">
                                        CSV Total: {formatCurrency(csvWeek.csvTotal)}
                                      </div>
                                      {csvWeek.csvFiles && csvWeek.csvFiles.length > 0 ? (
                                        <div className="text-xs text-gray-500 mt-1">
                                          <div className="font-semibold">CSV Files:</div>
                                          {csvWeek.csvFiles.map((file, idx) => (
                                            <div key={idx} className="flex items-center gap-1">
                                              <a 
                                                href={`/data/direct-debit-csvs/${encodeURIComponent(file)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-600 hover:text-blue-800 underline"
                                              >
                                                {file}
                                              </a>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="text-xs text-red-600 mt-1 font-semibold">
                                          ⚠️ No CSV files found for this week
                                        </div>
                                      )}
                                    </div>
                                    <Badge variant="outline" className="text-yellow-700 border-yellow-300">
                                      📄 CSV Only
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )
                      ))}
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Empty State */}
        {results.length === 0 && !isLoading && (
          <Card>
            <CardContent className="p-8 text-center">
              <RefreshCw className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Reconciliation Data</h3>
              <p className="text-gray-600 mb-4">
                Click "Recalculate All" to run reconciliation across all merchants
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};