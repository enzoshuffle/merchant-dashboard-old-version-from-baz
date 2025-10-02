import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TenzoOverview } from '@/components/dashboard/TenzoOverview';
import { safePosthog } from '@/lib/analytics';

interface EntityMapping {
  displayName: string;
  dashboardMerchant: string;
  groupName: string;
  tenzoEnabled?: boolean;
  tenzoIds?: {
    accountId?: string;
    locationIds?: string[];
  };
}

const useEntityMappings = () => {
  const [mappings, setMappings] = React.useState<EntityMapping[]>([]);
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/data/clean_entity_mappings.json');
        const json = await res.json();
        setMappings(json.entityMappings || []);
      } catch (e) {
        console.error('[POS-INSIGHTS] Failed to load entity mappings', e);
      }
    };
    load();
  }, []);
  return mappings;
};

export const PosInsightsIframe: React.FC = () => {
  const { merchantCode } = useParams<{ merchantCode: string }>();
  const mappings = useEntityMappings();
  const [selectedMerchant, setSelectedMerchant] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');

  // Listen for Softr context for auto-resolution
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const isSoftrOrigin = event.origin.includes('softr.app');
      const isSameOrigin = event.origin === window.location.origin;
      if (!isSoftrOrigin && !isSameOrigin) return;
      if (event.data?.type === 'COMPANY_NAME') {
        setCompanyName(String(event.data.companyName || ''));
      }
      if (event.data?.type === 'merchant-context') {
        const cn = event.data?.payload?.companyName;
        if (cn) setCompanyName(String(cn));
      }
    };
    window.addEventListener('message', onMessage);
    try { window.parent?.postMessage({ type: 'merchant-iframe-ready' }, '*'); } catch {}
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const resolvedSlug = useMemo(() => {
    if (merchantCode && merchantCode !== 'auto') return merchantCode;
    if (selectedMerchant) return selectedMerchant;
    if (companyName && mappings.length > 0) {
      const slugFromName = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const match = mappings.find(m => m.displayName === companyName || m.dashboardMerchant === slugFromName);
      return match?.dashboardMerchant || '';
    }
    return '';
  }, [merchantCode, selectedMerchant, companyName, mappings]);

  const mapping = useMemo(() => {
    if (!mappings.length) return undefined;
    if (resolvedSlug) return mappings.find(m => m.dashboardMerchant === resolvedSlug);
    return undefined;
  }, [mappings, resolvedSlug]);

  const tenzoEnabled = mapping?.tenzoEnabled === true;

  useEffect(() => {
    safePosthog.capture('pos_insights_iframe_viewed', {
      merchantCode: merchantCode || 'unknown',
      tenzoEnabled: !!tenzoEnabled,
      route: window.location.pathname
    });
  }, [merchantCode, tenzoEnabled]);

  // If auto and Softr gives us a match, set dropdown to that, otherwise keep empty to force explicit choice
  useEffect(() => {
    if (merchantCode === 'auto' && resolvedSlug && !selectedMerchant) {
      setSelectedMerchant(resolvedSlug);
    }
  }, [merchantCode, resolvedSlug, selectedMerchant]);

  const handleSwitchView = () => {
    const slug = merchantCode === 'auto' ? selectedMerchant || 'auto' : merchantCode || 'auto';
    window.location.assign(`/iframe/dev-dashboard/${slug}`);
  };

  const handleCta = () => {
    safePosthog.capture('pos_insights_cta_clicked', {
      merchantCode: merchantCode || 'unknown',
      route: window.location.pathname
    });
    const subject = encodeURIComponent('Enable POS Insights (Tenzo)');
    const body = encodeURIComponent(
      `Hi Shuffle team,\n\nWe'd like to enable POS Insights (Tenzo) for our dashboard.\n\nMerchant: ${mapping?.displayName || merchantCode}\nDashboard Merchant: ${merchantCode}\n\nPlease get in touch to set this up.\n`
    );
    window.location.href = `mailto:ollie@shuffle.finance?subject=${subject}&body=${body}`;
  };

  if (tenzoEnabled) {
    safePosthog.capture('pos_insights_enabled_viewed', {
      merchantCode: resolvedSlug || merchantCode || 'unknown',
      route: window.location.pathname
    });
    return (
      <div className="w-full h-full min-h-[600px] bg-white">
        {/* Simple top bar: merchant switcher and back to main dashboard */}
        <div className="p-3 border-b flex flex-col md:flex-row gap-3 items-start md:items-center">
          {merchantCode === 'auto' && (
            <select
              value={selectedMerchant}
              onChange={(e) => setSelectedMerchant(e.target.value)}
              className="p-2 border rounded text-sm bg-white"
            >
              <option value="">Select a merchant…</option>
              {mappings.map((m) => (
                <option key={m.dashboardMerchant} value={m.dashboardMerchant}>{m.displayName}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleSwitchView}
            className="px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Switch to Main Dashboard
          </button>
        </div>
        <TenzoOverview />
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[600px] bg-white flex items-center justify-center p-6">
      <Card className="max-w-xl w-full">
        <CardHeader>
          <CardTitle>POS Insights</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-700 mb-4">
            Connect your Point of Sales (POS) system to view live sales trends, guest counts, and AOV comparisons.
          </p>
          <Button onClick={handleCta} className="w-full">I want more Insights</Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default PosInsightsIframe;


