
import React, { useState } from 'react';
import { BrandPerformanceTable } from './BrandPerformanceTable';
import { TenzoDataTable } from './TenzoDataTable';
import { TenzoConnectionTest } from './TenzoConnectionTest';
import { BrandData } from '@/types/merchant';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, BarChart3 } from 'lucide-react';

interface BrandDataSectionProps {
  brands: {
    brandName: string;
    data: BrandData[];
  }[];
  merchantName?: string;
}

export const BrandDataSection: React.FC<BrandDataSectionProps> = ({ brands, merchantName }) => {
  const [selectedDateRange, setSelectedDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days ago
    endDate: new Date().toISOString().split('T')[0], // Today
  });

  if (!brands || brands.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        <p className="text-xl">No brand data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Tenzo Integration Section */}
      {merchantName && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Tenzo POS Integration
            </CardTitle>
            <p className="text-sm text-gray-500">
              Compare Shuffle customer data with overall POS performance from Tenzo
            </p>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="connection" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="connection" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Connection Test
                </TabsTrigger>
                <TabsTrigger value="data" className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  POS Data
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="connection" className="mt-6">
                <TenzoConnectionTest />
              </TabsContent>
              
              <TabsContent value="data" className="mt-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <label className="text-sm font-medium">Start Date:</label>
                      <input
                        type="date"
                        value={selectedDateRange.startDate}
                        onChange={(e) => setSelectedDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                        className="ml-2 px-3 py-1 border rounded text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">End Date:</label>
                      <input
                        type="date"
                        value={selectedDateRange.endDate}
                        onChange={(e) => setSelectedDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                        className="ml-2 px-3 py-1 border rounded text-sm"
                      />
                    </div>
                  </div>
                  
                  <TenzoDataTable
                    merchantName={merchantName}
                    startDate={selectedDateRange.startDate}
                    endDate={selectedDateRange.endDate}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Existing Brand Performance Tables */}
      {brands.map((brand, index) => (
        <BrandPerformanceTable 
          key={index} 
          brandName={brand.brandName} 
          data={brand.data} 
        />
      ))}
    </div>
  );
};
