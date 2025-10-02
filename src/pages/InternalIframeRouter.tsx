import React, { useState, useEffect } from 'react';
import { Routes, Route, useParams, useNavigate, useLocation } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, Lock, Unlock } from 'lucide-react';
import { DashboardIframe } from './iframe/DashboardIframe';
import { LoanBalanceIframe } from './iframe/LoanBalanceIframe';

// Internal iframe router with authentication
export const InternalIframeRouter: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessKey, setAccessKey] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Simple 16-digit key authentication
  const ACCESS_KEY = 'SHUFFLE202500000'; // 16 characters: SHUFFLE202500000

  const handleAuthentication = () => {
    if (accessKey === ACCESS_KEY) {
      setIsAuthenticated(true);
      setError(null);
    } else {
      setError('Invalid access key. Please enter the correct 16-character key.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex items-center justify-center mb-4">
              <Lock className="h-8 w-8 text-gray-600" />
            </div>
            <CardTitle>Access Internal Dashboard</CardTitle>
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

  // If authenticated, render the internal dashboard routes
  return (
    <Routes>
      <Route path="/dashboard/:merchantCode" element={<DashboardIframe hideDevMode={false} />} />
      <Route path="/loan-balance/:merchantCode" element={<LoanBalanceIframe />} />
      <Route path="*" element={<InternalNotFound />} />
    </Routes>
  );
};

const InternalNotFound: React.FC = () => (
  <div className="flex items-center justify-center h-screen bg-gray-50">
    <div className="text-center">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Internal Route Not Found</h1>
      <p className="text-gray-600">The requested internal route does not exist.</p>
    </div>
  </div>
);
