import React from 'react';
import { Routes, Route, useParams } from 'react-router-dom';
import { LoanBalanceIframe } from './LoanBalanceIframe';
import { DashboardIframe } from './DashboardIframe';
import { PosInsightsIframe } from './pos/PosInsightsIframe';

// Main iframe router component
export const IframeRouter: React.FC = () => {
  console.log('🔍 [IFRAME] IframeRouter mounted');
  console.log('🔍 [IFRAME] Current pathname:', window.location.pathname);
  console.log('🔍 [IFRAME] Current search:', window.location.search);
  console.log('🔍 [IFRAME] Current hash:', window.location.hash);
  
  return (
    <Routes>
      <Route path="/loan-balance/:merchantCode" element={<LoanBalanceIframe />} />
      <Route path="/dashboard/:merchantCode" element={<DashboardIframe hideDevMode={true} />} />
      <Route path="/dev-dashboard/:merchantCode" element={<DashboardIframe hideDevMode={false} />} />
      <Route path="/pos-insights/:merchantCode" element={<PosInsightsIframe />} />
      {/* Future iframe routes will go here */}
      <Route path="*" element={<IframeNotFound />} />
    </Routes>
  );
};

// 404 component for iframe routes
const IframeNotFound: React.FC = () => (
  <div className="flex items-center justify-center h-screen bg-gray-50">
    <div className="text-center">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Iframe Not Found</h1>
      <p className="text-gray-600">The requested iframe component does not exist.</p>
    </div>
  </div>
);

export default IframeRouter;
