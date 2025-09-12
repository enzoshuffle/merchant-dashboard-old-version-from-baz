
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import IframeRouter from "./pages/iframe";
import { InternalIframeRouter } from "./pages/InternalIframeRouter";
import { LoanBalanceIframe } from "./pages/iframe/LoanBalanceIframe";
import { ReconciliationPage } from "./pages/ReconciliationPage";

const queryClient = new QueryClient();

const App = () => {
  console.log('🔍 [APP] App component mounted');
  console.log('🔍 [APP] Current pathname:', window.location.pathname);
  
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/iframe-test" element={<IframeRouter />} />
            <Route path="/iframe/*" element={<IframeRouter />} />
            <Route path="/internal" element={<ReconciliationPage />} />
            <Route path="/internal/*" element={<InternalIframeRouter />} />
            <Route path="/loan-balance" element={<LoanBalanceIframe />} />
            <Route path="/test-route" element={<div>Test Route Working!</div>} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
