import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle } from 'lucide-react';
import { BrandSpecificEffect } from '@/components/dashboard/BrandSpecificEffect';
import { loadBrandData, getBrandsForMerchant, getAllAvailableBrands, BrandData } from '@/services/brandDataService';

interface BrandSelectorProps {
  loanEntityName?: string;
}

export const BrandSelector: React.FC<BrandSelectorProps> = ({ loanEntityName }) => {
  const [availableBrands, setAvailableBrands] = useState<string[]>([]);
  const [brandsData, setBrandsData] = useState<Map<string, BrandData>>(new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasCapturedViewRef = useRef<boolean>(false);

  // Load available brands on component mount
  useEffect(() => {
    const loadBrands = async () => {
      console.log('🔍 [BRAND-SELECTOR] Loading brands for loan entity:', loanEntityName);
      setLoading(true);
      setError(null);
      
      try {
        let brands: string[] = [];
        if (loanEntityName) {
          // Load brands specific to this loan entity
          const rawBrands = await getBrandsForMerchant(loanEntityName);
          console.log('🔍 [BRAND-SELECTOR] Raw brands from service:', rawBrands);
          // The raw brands are already normalized names from the CSV, so use them directly
          brands = rawBrands;
        } else {
          // Fallback to all available brands if no loan entity context
          brands = await getAllAvailableBrands();
        }
        
        console.log('🔍 [BRAND-SELECTOR] Display brands:', brands);
        setAvailableBrands(brands);
        
        // Load data for all brands
        const brandsDataMap = new Map<string, BrandData>();
        for (const brand of brands) {
          try {
            const data = await loadBrandData(brand);
            if (data) {
              brandsDataMap.set(brand, data);
              console.log('🔍 [BRAND-SELECTOR] Loaded data for:', brand);
            } else {
              console.warn('🔍 [BRAND-SELECTOR] No data for brand:', brand);
            }
          } catch (err) {
            console.error('🔍 [BRAND-SELECTOR] Error loading data for brand:', brand, err);
          }
        }
        
        setBrandsData(brandsDataMap);
        console.log('🔍 [BRAND-SELECTOR] Total brands with data:', brandsDataMap.size);
        
      } catch (err) {
        console.error('🔍 [BRAND-SELECTOR] Error loading brands:', err);
        setError('Failed to load available brands');
      } finally {
        setLoading(false);
      }
    };
    
    loadBrands();
  }, [loanEntityName]);

  // Fire a one-time event when the Brand Analysis section becomes visible
  useEffect(() => {
    if (hasCapturedViewRef.current) return;
    const el = containerRef.current;
    if (!el) return;
    try {
      const observer = new IntersectionObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          // Post a message to parent app analytics bridge (same origin)
          try {
            window.parent?.postMessage({
              type: 'merchant-analytics-event',
              payload: {
                name: 'brand_section_viewed',
                props: {
                  route: window.location.pathname,
                  loanEntityName: loanEntityName || '',
                  countBrands: availableBrands.length
                }
              }
            }, '*');
          } catch {}
          hasCapturedViewRef.current = true;
          observer.disconnect();
        }
      }, { threshold: [0.5] });
      observer.observe(el);
      return () => observer.disconnect();
    } catch {}
  }, [availableBrands.length, loanEntityName]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        <span className="text-gray-600">Loading brand data...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6" ref={containerRef}>
      <Card>
        <CardHeader>
          <CardTitle>
            Brand Analysis
            {loanEntityName && (
              <span className="text-sm font-normal text-gray-600 ml-2">
                for {loanEntityName}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {availableBrands.map((brand) => {
              const brandData = brandsData.get(brand);
              const displayName = brand
                .split('_')
                .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                .join(' ');
              return (
                <div key={brand} className="w-full">
                  {brandData ? (
                    <BrandSpecificEffect 
                      brandName={displayName} 
                      data={brandData.data} 
                      isCompact={false}
                    />
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <AlertCircle className="h-8 w-8 mx-auto mb-2" />
                      <p>No data available for {brand}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
