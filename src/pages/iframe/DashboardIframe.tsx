import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';
import { HalfCircleProgressChart } from '@/components/charts/HalfCircleProgressChart';
import { ShuffleImpactChart } from '@/components/charts/ShuffleImpactChart';
import { PreapprovedLoanCard } from '@/components/dashboard/PreapprovedLoanCard';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';
import { useContainerDimensions } from '@/utils/iframeUtils';
import { getAllLoanEntitiesForCompany, LoanEntity, convertMerchantCodeToDashboardName } from '@/services/merchantLookup';
import { fetchGroupData } from '@/utils/csvDataService';
import { DirectDebitDashboard } from '@/components/dashboard/DirectDebitDashboard';
import { BrandSelector } from '@/components/dashboard/BrandSelector';
import { getGrowthStoryRuleMapping, getGrowthStoryExampleMessages } from '@/components/dashboard/BrandSpecificEffect';
import { MerchantTabs } from '@/components/dashboard/MerchantTabs'; 
import { loadBrandData } from '@/services/brandDataService';
import { TenzoOverview } from '@/components/dashboard/TenzoOverview';
import { safePosthog } from '@/lib/analytics';
import { ValuePerPoundChart } from '@/components/charts/ValuePerPoundChart';

interface DashboardIframeProps {
  hideDevMode?: boolean;
}

export const DashboardIframe: React.FC<DashboardIframeProps> = ({ hideDevMode = false }) => {
  const { merchantCode } = useParams<{ merchantCode: string }>();
  
  console.log('🔍 [DASHBOARD-IFRAME] Component mounted');
  console.log('🔍 [DASHBOARD-IFRAME] merchantCode:', merchantCode);
  console.log('🔍 [DASHBOARD-IFRAME] hideDevMode:', hideDevMode);
  
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [loanEntities, setLoanEntities] = useState<LoanEntity[]>([]);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [groupData, setGroupData] = useState<GroupData | null>(null);
  const [calculatedMetrics, setCalculatedMetrics] = useState<CalculatedMerchantMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDevMode, setIsDevMode] = useState(!hideDevMode);
  const [dashboardMerchantName, setDashboardMerchantName] = useState<string | null>(null);
  const [devSelectedView, setDevSelectedView] = useState<'dashboard' | 'pos-insights'>('dashboard');
  const [entityMappings, setEntityMappings] = useState<Array<{ displayName: string; dashboardMerchant: string; tenzoEnabled?: boolean; tenzoIds?: { accountId?: string; locationIds?: string[] } }>>([]);

  // Load entity mappings once to gate POS Insights inline view
  useEffect(() => {
    const loadMappings = async () => {
      try {
        const res = await fetch('/data/clean_entity_mappings.json');
        const json = await res.json();
        setEntityMappings(json.entityMappings || []);
      } catch (e) {
        console.warn('[DASHBOARD-IFRAME] Failed to load entity mappings for POS gating', e);
      }
    };
    loadMappings();
  }, []);

  const resolveMerchantSlug = (): string | null => {
    // Prefer dashboardMerchantName derived from loan entity code mapping
    if (dashboardMerchantName) return dashboardMerchantName;
    if (companyName) {
      // Try to map by displayName
      const match = entityMappings.find(m => m.displayName === companyName);
      if (match) return match.dashboardMerchant;
      // Fallback: slugify companyName
      const slug = companyName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const matchBySlug = entityMappings.find(m => m.dashboardMerchant === slug);
      if (matchBySlug) return matchBySlug.dashboardMerchant;
      return slug;
    }
    return null;
  };

  const currentMapping = React.useMemo(() => {
    const slug = resolveMerchantSlug();
    if (!slug) return undefined;
    return entityMappings.find(m => m.dashboardMerchant === slug);
  }, [entityMappings, companyName, dashboardMerchantName]);
  
  console.log('🔍 [DASHBOARD-IFRAME] State:', { 
    companyName, 
    loanEntities: loanEntities.length, 
    loading, 
    error, 
    isDevMode,
    groupData: !!groupData,
    calculatedMetrics: !!calculatedMetrics
  });
  
  // Container dimension detection - use full screen for dev mode
  const { width, height } = useContainerDimensions(800, 600);
  // Force full screen layout inside the iframe so it fills the embed area
  const isFullScreen = true;

  // Keep Shuffle's Impact summary generation centralised to avoid drift
  function getImpactSummaryPreview(netImpact: number, loanROI: number): string {
    const net = Math.round(netImpact);
    const roiPct = Math.round(loanROI * 100);
    let bandText = '';
    if (roiPct > 10) {
      bandText = 'Shuffle delivers significant net value to your business! Pretty unique for a loan';
    } else if (roiPct > 0) {
      bandText = 'Shuffle delivers strong value to your business! Pretty unique for a loan';
    } else if (roiPct > -10) {
      bandText = 'Shuffle has a cost, but is still much better than other loan options';
    } else {
      bandText = 'Shuffle has a moderate cost. This is not common! Our team can help you reduce this, and turn a cost into a benefit';
    }
    const summary = net >= 0 
      ? `Net positive £${net.toLocaleString()} (ROI ${roiPct}%)`
      : `Net cost £${Math.abs(net).toLocaleString()} (${Math.abs(roiPct)}% of loan)`;
    return `${summary} — ${bandText}`;
  }

  // Get company name from Softr context
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Accept messages from Softr domains or same origin
      const isSoftrOrigin = event.origin.includes('softr.app');
      const isSameOrigin = event.origin === window.location.origin;
      
      if (!isSoftrOrigin && !isSameOrigin) return;
      
      if (event.data.type === 'COMPANY_NAME') {
        console.log('🔍 [DASHBOARD-IFRAME] Company name received:', event.data.companyName);
        setCompanyName(event.data.companyName);
      }
      if (event.data.type === 'merchant-context') {
        const { companyName: cn } = event.data.payload || {};
        if (cn) {
          console.log('🔍 [DASHBOARD-IFRAME] Merchant context received:', cn);
          setCompanyName(cn);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    // Proactively request identity/context from parent (e.g., Softr)
    try {
      window.parent?.postMessage({ type: 'merchant-iframe-ready' }, '*');
    } catch {}
    
    // Also try to get company name from URL if available
    if (merchantCode && merchantCode !== 'auto') {
      setCompanyName(merchantCode);
    }

    // DEV MODE: If no company name after 3 seconds, enable dev mode (only if not hidden)
    const devModeTimer = setTimeout(() => {
      if (!companyName && !hideDevMode) {
        console.log('🔍 [DASHBOARD-IFRAME] No company name received, enabling dev mode');
        setIsDevMode(true);
      }
    }, 3000);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(devModeTimer);
    };
  }, [merchantCode, companyName]);

  // Load loan entities when company name is available
  useEffect(() => {
    console.log('🔍 [DASHBOARD-IFRAME] Loan entities useEffect triggered');
    console.log('🔍 [DASHBOARD-IFRAME] companyName:', companyName, 'isDevMode:', isDevMode);
    
    if (!companyName && !isDevMode) {
      console.log('🔍 [DASHBOARD-IFRAME] No company name and not dev mode, skipping loan entities load');
      return;
    }

    const loadLoanEntities = async () => {
      try {
        console.log('🔍 [DASHBOARD-IFRAME] Starting to load loan entities...');
        setLoading(true);
        const testCompanyName = companyName || 'Bigger Boat Leisure'; // Default test company
        console.log('🔍 [DASHBOARD-IFRAME] Loading loan entities for company:', testCompanyName);
        
        const { loanEntities: entities, error } = await getAllLoanEntitiesForCompany(testCompanyName);
        console.log('🔍 [DASHBOARD-IFRAME] getAllLoanEntitiesForCompany result:', { entities: entities.length, error });
        
        if (error) {
          console.error('🔍 [DASHBOARD-IFRAME] Error from getAllLoanEntitiesForCompany:', error);
          setError(error);
          setLoading(false);
          return;
        }

        console.log('🔍 [DASHBOARD-IFRAME] Setting loan entities:', entities);
        setLoanEntities(entities);
        
        // Load data for the first (active) loan entity
        if (entities.length > 0) {
          console.log('🔍 [DASHBOARD-IFRAME] Loading data for first loan entity:', entities[0]);
          await loadLoanEntityData(entities[0]);
        } else {
          console.log('🔍 [DASHBOARD-IFRAME] No loan entities found');
        }
        
        console.log('🔍 [DASHBOARD-IFRAME] Setting loading to false');
        setLoading(false);
      } catch (err) {
        console.error('🔍 [DASHBOARD-IFRAME] Error loading loan entities:', err);
        setError('Failed to load loan entities');
        setLoading(false);
      }
    };

    loadLoanEntities();
  }, [companyName, isDevMode]);

  // Convert merchant code to dashboard merchant name when loan entities change
  useEffect(() => {
    const convertMerchantCode = async () => {
      if (loanEntities.length > 0 && activeTabIndex < loanEntities.length) {
        const currentLoanEntity = loanEntities[activeTabIndex];
        console.log('🔍 [DASHBOARD-IFRAME] Converting merchant code for:', currentLoanEntity.merchantCode);
        
        const dashboardName = await convertMerchantCodeToDashboardName(currentLoanEntity.merchantCode);
        console.log('🔍 [DASHBOARD-IFRAME] Converted to dashboard name:', dashboardName);
        setDashboardMerchantName(dashboardName);
      }
    };

    convertMerchantCode();
  }, [loanEntities, activeTabIndex]);

  // Load data for a specific loan entity
  const loadLoanEntityData = async (loanEntity: LoanEntity) => {
    try {
      console.log('🔍 [DASHBOARD-IFRAME] Loading data for loan entity:', loanEntity.merchant);
      
      console.log('🔍 [DASHBOARD-IFRAME] Calling fetchGroupData...');
      const allGroupData = await fetchGroupData();
      console.log('🔍 [DASHBOARD-IFRAME] fetchGroupData completed, got:', allGroupData?.length || 0, 'items');
      
      const merchantData = allGroupData.find(
        item => item.Merchant === loanEntity.merchant
      );
      console.log('🔍 [DASHBOARD-IFRAME] Looking for merchant:', loanEntity.merchant);
      console.log('🔍 [DASHBOARD-IFRAME] Available merchants:', allGroupData.map(item => item.Merchant).slice(0, 5));

      if (!merchantData) {
        console.error('🔍 [DASHBOARD-IFRAME] No group data found for merchant:', loanEntity.merchant);
        setError(`No group data found for merchant: ${loanEntity.merchant}`);
        return;
      }

      console.log('🔍 [DASHBOARD-IFRAME] Found merchant data:', merchantData);
      setGroupData(merchantData);
      
      // Calculate metrics
      const total = merchantData.LoanCompleted + merchantData.LoanRemaining;
      const percentLoanCompleted = total > 0 ? (merchantData.LoanCompleted / total) * 100 : 0;
      const loanROI = merchantData.GroupROI || 0;
      const netImpact = merchantData.NetCost || 0;
      
      console.log('🔍 [DASHBOARD-IFRAME] ROI calculation:', {
        GroupROI: merchantData.GroupROI,
        loanROI,
        netImpact
      });
      
      setCalculatedMetrics({
        percentLoanCompleted,
        loanROI,
        netImpact
      });
    } catch (err) {
      console.error('Error loading loan entity data:', err);
      setError('Failed to load loan entity data');
    }
  };

  // Handle tab change
  const handleTabChange = async (index: number) => {
    console.log('🔍 [DASHBOARD-IFRAME] Tab changed to index:', index);
    setActiveTabIndex(index);
    
    if (loanEntities[index]) {
      await loadLoanEntityData(loanEntities[index]);
    }
  };

  // Dev mode company selector
  const DevCompanySelector = () => {
    const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);
    const [loadingCompanies, setLoadingCompanies] = useState(true);
    const [displayToSlug, setDisplayToSlug] = useState<Record<string, string>>({});
    const [selectedView, setSelectedView] = useState<'dashboard' | 'pos-insights'>(devSelectedView);
    const [showRuleMapping, setShowRuleMapping] = useState(false);
    const [lowestRoiMerchants, setLowestRoiMerchants] = useState<Array<{ name: string; roi: number }>>([]);
    const [negativeBrands, setNegativeBrands] = useState<Array<{ name: string; dropPct: number; company?: string }>>([]);
    const [groupToCompany, setGroupToCompany] = useState<Record<string, string>>({});
    const [brandToCompany, setBrandToCompany] = useState<Record<string, string>>({});

    // Load all available companies from clean_entity_mappings.json
    useEffect(() => {
      const loadCompanies = async () => {
        try {
          const response = await fetch('/data/clean_entity_mappings.json');
          const data = await response.json();
          const companies = data.entityMappings.map((mapping: any) => mapping.displayName);
          const map: Record<string, string> = {};
          (data.entityMappings || []).forEach((m: any) => {
            if (m.displayName && m.dashboardMerchant) {
              map[m.displayName] = m.dashboardMerchant;
            }
          });
          setAvailableCompanies(companies.sort());
          setDisplayToSlug(map);
        } catch (error) {
          console.error('Error loading companies:', error);
          setAvailableCompanies([]);
        } finally {
          setLoadingCompanies(false);
        }
      };

      loadCompanies();
    }, []);

    // Load problem areas once when the dev selector mounts
    useEffect(() => {
      const loadProblemAreas = async () => {
        try {
          // Load lowest ROI merchants from group_data.csv
          const resp = await fetch('/data/group_data.csv');
          if (resp.ok) {
            const text = await resp.text();
            const lines = text.trim().split('\n');
            if (lines.length > 1) {
              const headers = lines[0].split(',');
              const idxMerchant = headers.indexOf('Merchant');
              const idxROI = headers.indexOf('GroupROI');
              if (idxMerchant !== -1 && idxROI !== -1) {
                const rows = lines.slice(1).map(line => line.split(','));
                const parsed = rows.map(r => ({ name: r[idxMerchant], roi: parseFloat(r[idxROI] || '0') }))
                  .filter(x => x.name && Number.isFinite(x.roi));
                parsed.sort((a, b) => a.roi - b.roi);
                setLowestRoiMerchants(parsed.slice(0, 5));
              }
            }
          }

          // Build reverse maps from group and brand to display company using clean_entity_mappings
          let immediateGroupMap: Record<string, string> = {};
          try {
            const mapResp = await fetch('/data/clean_entity_mappings.json');
            if (mapResp.ok) {
              const mapJson = await mapResp.json();
              const revGroup: Record<string, string> = {};
              (mapJson.entityMappings || []).forEach((m: any) => {
                const display = m.displayName || '';
                if (m.loanEntities && Array.isArray(m.loanEntities)) {
                  m.loanEntities.forEach((le: any) => {
                    if (le && le.groupName) {
                      const g = String(le.groupName).trim();
                      revGroup[g] = display;
                      revGroup[g.toLowerCase()] = display;
                    }
                  });
                } else if (m.groupName) {
                  const g = String(m.groupName).trim();
                  revGroup[g] = display;
                  revGroup[g.toLowerCase()] = display;
                }
              });
              console.log('[DEV-OVERLAY] Loaded group->company map for', Object.keys(revGroup).length, 'groups');
              setGroupToCompany(revGroup);
              immediateGroupMap = revGroup; // use local immediate map to avoid stale state
            }
          } catch {}

          // Derive all brand names dynamically from group_totals.csv and map brand -> company
          let brands: string[] = [];
          const brandCompany: Record<string, string> = {};
          try {
            const gtResp = await fetch('/data/loan_remaining_csv/group_totals.csv');
            if (gtResp.ok) {
              const gtText = await gtResp.text();
              const gtLines = gtText.trim().split('\n');
              const gtHeaders = gtLines[0].split(',');
              const idxProcessed = gtHeaders.indexOf('Merchants Processed');
              const idxGroupName = gtHeaders.indexOf('Group Name');
              if (idxProcessed !== -1) {
                const set = new Set<string>();
                // CSV-aware row splitter to respect quoted fields
                const splitRow = (line: string): string[] => {
                  const out: string[] = [];
                  let cur = '';
                  let inQ = false;
                  for (let i = 0; i < line.length; i++) {
                    const ch = line[i];
                    if (ch === '"') { inQ = !inQ; continue; }
                    if (ch === ',' && !inQ) { out.push(cur); cur = ''; } else { cur += ch; }
                  }
                  out.push(cur);
                  return out;
                };

                gtLines.slice(1).forEach(line => {
                  const cols = splitRow(line);
                  const rawGroup = idxGroupName !== -1 ? (cols[idxGroupName] || '') : '';
                  const groupName = rawGroup.replace(/^"|"$/g, '').trim();
                  const cell = cols[idxProcessed] || '';
                  const clean = cell.replace(/^"|"$/g, '');
                  clean.split(',').map(b => b.trim()).filter(Boolean).forEach(b => {
                    const brand = b;
                    set.add(brand);
                    const company = immediateGroupMap[groupName] || immediateGroupMap[groupName.toLowerCase()];
                    if (company) {
                      brandCompany[brand] = company;
                    } else {
                      console.log('[DEV-OVERLAY] No company mapping for group', groupName, 'brand', brand);
                    }
                  });
                });
                brands = Array.from(set).sort();
                console.log('[DEV-OVERLAY] Parsed total brands from group_totals:', brands.length, 'brand->company entries:', Object.keys(brandCompany).length);
              }
            }
          } catch {}
          console.log('[DEV-OVERLAY] Built brand->company map for', Object.keys(brandCompany).length, 'brands');
          setBrandToCompany(brandCompany);

          const results = await Promise.all(brands.map(async (brand) => {
            try {
              const bd = await loadBrandData(brand);
              if (!bd) return null;
              const before = bd.data.totalValueBeforePerMonth;
              const after = bd.data.totalValueAfterPerMonth;
              const ok = Number.isFinite(before) && before > 0 && Number.isFinite(after);
              const isNegative = ok && after < before;
              console.log('[DEV-OVERLAY] Brand check:', brand, { before, after, ok, isNegative });
              if (isNegative) {
                const dropPct = (before - after) / before;
                return { name: brand, dropPct, company: brandCompany[brand] };
              }
              return null;
            } catch {
              return null;
            }
          }));
          const negatives = results.filter(Boolean) as Array<{ name: string; dropPct: number; company?: string }>;
          negatives.sort((a, b) => b.dropPct - a.dropPct);
          // Show all negatives for the current merchant's brands (no hard limit)
          setNegativeBrands(negatives);
          console.log('[DEV-OVERLAY] Negative brands found:', negatives.map(n => `${n.name}:${(n.dropPct*100).toFixed(1)}%`).join(', '));
        } catch (e) {
          console.warn('Dev overlay problem areas load failed:', e);
        }
      };
      loadProblemAreas();
    }, []);

    const handleCompanyChange = (company: string) => {
      console.log('[DEV-OVERLAY] Navigating to company from dev overlay:', company);
      setCompanyName(company);
      setLoading(true);
      setError(null);
    };

    const applySelectedView = (view: 'dashboard' | 'pos-insights') => {
      setSelectedView(view);
      setDevSelectedView(view);
    };


    return (
      <>
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
        <div className="flex flex-col md:flex-row md:items-end gap-3">
          <div className="flex-1">
            <p className="text-sm text-blue-800 mb-2">🧪 Dev Mode - Select Test Company:</p>
        {loadingCompanies ? (
          <div className="text-sm text-blue-600">Loading companies...</div>
        ) : (
          <select
            value={companyName || ''}
            onChange={(e) => handleCompanyChange(e.target.value)}
            className="w-full p-2 border border-blue-300 rounded text-sm bg-white"
          >
            <option value="">Select a company...</option>
            {availableCompanies.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>
        )}
          <div className="mt-1 text-xs text-blue-600">
            {availableCompanies.length} companies available
          </div>
          </div>
          <div className="w-full md:w-64">
            <label className="block text-sm font-medium text-blue-800 mb-2">Switch dashboard</label>
            <select
              value={selectedView}
              onChange={(e) => {
                const v = e.target.value as 'dashboard' | 'pos-insights';
                setSelectedView(v);
                setDevSelectedView(v);
              }}
              className="w-full p-2 border border-blue-300 rounded text-sm bg-white"
            >
              <option value="dashboard">Main Dashboard</option>
              <option value="pos-insights">POS Insights</option>
            </select>
          </div>
        </div>

        {/* Dev rule mapping toggle - only for Main Dashboard view */}
        {selectedView === 'dashboard' && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowRuleMapping((v) => !v)}
            className="px-2 py-1 text-xs bg-blue-50 hover:bg-blue-100 text-blue-800 rounded border border-blue-200 font-medium"
          >
            {showRuleMapping ? 'Hide' : 'Show'} Rule Mapping
          </button>
          {showRuleMapping && (
            <div className="mt-2 p-3 bg-white border border-blue-100 rounded text-xs text-gray-700 space-y-2">
              <div className="font-semibold text-gray-800">Growth Story rules</div>
              <ul className="list-disc ml-4 space-y-1">
                {getGrowthStoryRuleMapping().map((rule, idx) => (
                  <li key={idx}>
                    <span className="font-medium">{rule.category}:</span> {rule.condition}
                  </li>
                ))}
              </ul>
              <div className="font-semibold text-gray-800 mt-2">Preview messages</div>
              <div className="space-y-2">
                {getGrowthStoryExampleMessages().map((ex, i) => (
                  <div key={i} className="p-2 bg-gray-50 border border-gray-200 rounded">
                    <div className="text-[11px] font-semibold text-yellow-800 uppercase">{ex.category}</div>
                    <div className="text-xs text-gray-800">{ex.message}</div>
                    <div className="text-xs font-medium text-gray-900">{ex.highlight}</div>
                  </div>
                ))}
              </div>
              <div className="font-semibold text-gray-800 mt-2">Shuffle's Impact summary</div>
              <ul className="list-disc ml-4 space-y-1">
                <li>Summary: Net ±£ and ROI% on one line</li>
                <li>Explanation thresholds: ROI ≥20% strong; 5–19% moderate; 0–4% marginal; &lt;0% negative</li>
              </ul>
              <div className="font-semibold text-gray-800 mt-2">Preview summary</div>
              <div className="space-y-1 text-xs">
                <div className="p-2 bg-gray-50 border border-gray-200 rounded">{getImpactSummaryPreview(7500, 0.22)}</div>
                <div className="p-2 bg-gray-50 border border-gray-200 rounded">{getImpactSummaryPreview(1500, 0.08)}</div>
                <div className="p-2 bg-gray-50 border border-gray-200 rounded">{getImpactSummaryPreview(200, 0.02)}</div>
                <div className="p-2 bg-gray-50 border border-gray-200 rounded">{getImpactSummaryPreview(-5763, -0.08)}</div>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
      {/* Main Dashboard Drill-down (formerly Problem areas) - only for Main Dashboard view */}
      {selectedView === 'dashboard' && (
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
        <p className="text-sm text-blue-800 mb-2">Main Dashboard Drill-down</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-semibold text-blue-900 mb-2">Lowest ROI merchants</div>
            <div className="flex flex-wrap gap-2">
              {lowestRoiMerchants.length === 0 && (
                <span className="text-xs text-blue-700">No data</span>
              )}
              {lowestRoiMerchants.map((m) => (
                <button
                  key={m.name}
                  className="text-xs px-2 py-1 rounded-full border border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
                  onClick={() => handleCompanyChange(groupToCompany[m.name] || m.name)}
                  title={`ROI ${(m.roi * 100).toFixed(1)}%`}
                >
                  {(groupToCompany[m.name] || m.name)} ({(m.roi * 100).toFixed(1)}%)
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-blue-900 mb-2">Brands with negative total value change</div>
            <div className="flex flex-wrap gap-2">
              {negativeBrands.length === 0 && (
                <span className="text-xs text-blue-700">No data</span>
              )}
              {negativeBrands.map((b) => (
                <button
                  key={b.name}
                  className="text-xs px-2 py-1 rounded-full border border-yellow-300 bg-yellow-50 text-yellow-800 hover:bg-yellow-100"
                  title={`Drop ${(b.dropPct * 100).toFixed(1)}%`}
                  onClick={() => {
                    const company = b.company || brandToCompany[b.name];
                    console.log('[DEV-OVERLAY] Brand pill clicked:', b.name, 'mapped company:', company);
                    if (company) {
                      handleCompanyChange(company);
                    } else {
                      console.warn('[DEV-OVERLAY] No company mapping for brand:', b.name);
                    }
                  }}
                >
                  {b.name} (−{(b.dropPct * 100).toFixed(1)}%) {b.company ? `→ ${b.company}` : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      )}
      </>
    );
  };

  // Loading state
  if (loading) {
    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {isDevMode && <DevCompanySelector />}
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-800 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading dashboard...</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {isDevMode && <DevCompanySelector />}
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-red-600 mb-2">Error</p>
              <p className="text-gray-600 text-sm">{error}</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // No company match
  if (!companyName && !isDevMode) {
    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-600">Waiting for company information...</p>
            <p className="text-gray-500 text-sm mt-2">This iframe requires company name from Softr context</p>
          </div>
        </Card>
      </div>
    );
  }

  // No loan entities found
  if (loanEntities.length === 0) {
    return (
      <div className={isFullScreen ? "min-h-screen w-full p-2" : "p-2"} style={isFullScreen ? {} : { width, height }}>
        <Card className="h-full flex flex-col">
          {isDevMode && <DevCompanySelector />}
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-gray-600">No data available for your company</p>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // Show dashboard with data
  if (groupData && calculatedMetrics) {
        const total = groupData.LoanCompleted + groupData.LoanRemaining;

    return (
      <div className={isFullScreen ? "min-h-screen w-full" : "w-full h-full"} style={isFullScreen ? { height: '100vh' } : { width, height }}>
        {/* Dev Mode Banner */}
        {isDevMode && <DevCompanySelector />}

        {/* If POS Insights selected in dev overlay, render TenzoOverview inline and skip main sections */}
        {isDevMode && devSelectedView === 'pos-insights' ? (
          <div className="flex-1 h-full">
            <div className="p-0 w-full h-full">
              {currentMapping?.tenzoEnabled ? (
                <div className="w-full h-full min-h-[650px]">
                  <TenzoOverview />
                </div>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>Enable POS Insights</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-700 mb-3">Connect your POS to view live sales trends, guest counts, and AOV comparisons.</p>
                    <button
                      type="button"
                      onClick={() => {
                        safePosthog.capture('pos_insights_cta_clicked', {
                          merchantCode: resolveMerchantSlug() || 'unknown',
                          route: window.location.pathname
                        });
                        const subject = encodeURIComponent('Enable POS Insights (Tenzo)');
                        const body = encodeURIComponent(`Hi Shuffle team,\n\nWe'd like to enable POS Insights (Tenzo).\n\nMerchant: ${companyName || resolveMerchantSlug() || 'unknown'}\n\n`);
                        window.location.href = `mailto:ollie@shuffle.finance?subject=${subject}&body=${body}`;
                      }}
                      className="px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      I want POS Insights
                    </button>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        ) : (
        <>
        {/* Tabs */}
        <MerchantTabs
          loanEntities={loanEntities}
          activeTabIndex={activeTabIndex}
          onTabChange={handleTabChange}
        />
        
        {/* Dashboard Content */}
        <div className="flex-1 p-4">
            {/* Top Row - Reward Meals and Pre-approved Loan */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              {/* Reward Meals Card */}
              <Card className="flex-1">
                <CardContent className="p-4 flex flex-col h-full font-onest">
                  {/* Title */}
                  <div className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] mb-3">
                    Reward Meals
                  </div>
                  
                  {/* Amounts */}
                  <div className="flex items-end gap-2 mb-3">
                    <div className="text-[#3f3d3b] text-[32px] font-semibold leading-10 tracking-[-1.28px]">
                      £{Math.round(groupData.LoanCompleted).toLocaleString()}
                    </div>
                    <div className="text-[#7f7871] text-base font-semibold leading-6 tracking-[-0.32px] pb-1">
                      /£{Math.round(total).toLocaleString()}
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="w-full h-2 bg-[#f0edeb] rounded-lg overflow-hidden">
                    <div 
                      className="h-full bg-[#109317] rounded-lg transition-all duration-300"
                      style={{ 
                        width: `${calculatedMetrics.percentLoanCompleted}%`,
                        minWidth: '0%',
                        maxWidth: '100%'
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Pre-approved Loan Card */}
              <PreapprovedLoanCard groupData={groupData} />
            </div>

            {/* Second Row - Value of £1 Borrowed */}
            <div className="mb-6">
              <ValuePerPoundChart groupData={groupData} />
            </div>

            {/* Third Row - Direct Debit Dashboard */}
            <div className="mb-6">
              <DirectDebitDashboard merchantName={dashboardMerchantName || ''} />
            </div>

            {/* Fourth Row - Brand Analysis */}
            <div className="mb-6">
              <BrandSelector loanEntityName={loanEntities[activeTabIndex]?.merchant || ''} />
            </div>
            </div>
        </>
        )}
          </div>
        );
      }

  return null;
};
