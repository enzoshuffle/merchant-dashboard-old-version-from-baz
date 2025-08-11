import React from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Home, BarChart3 } from 'lucide-react';
import { GroupPerformanceSection } from './GroupPerformanceSection';
import { BrandDataSection } from './BrandDataSection';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';

interface DashboardTabsProps {
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
  brands: {
    brandName: string;
    data: any[];
  }[];
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  isHeaderTabs?: boolean;
  merchantName?: string;
}

export const DashboardTabs: React.FC<DashboardTabsProps> = ({
  groupData,
  calculatedMetrics,
  brands,
  activeTab = 'overview',
  onTabChange,
  isHeaderTabs = false,
  merchantName
}) => {
  // If this is header tabs, only render the navigation
  if (isHeaderTabs) {
    return (
      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-12 sm:h-14 bg-gray-100 p-1 rounded-lg mt-4 mb-4">
          <TabsTrigger 
            value="overview" 
            className="flex items-center gap-1 sm:gap-2 text-sm sm:text-base font-medium px-3 sm:px-10 transition-colors duration-200 ease-out data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm"
          >
            <Home className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="hidden sm:inline">Overview</span>
            <span className="sm:hidden">Overview</span>
          </TabsTrigger>
          <TabsTrigger 
            value="brand-performance" 
            className="flex items-center gap-1 sm:gap-2 text-sm sm:text-base font-medium px-3 sm:px-10 transition-colors duration-200 ease-out data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm"
          >
            <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5" />
            <span className="hidden sm:inline">Brand Performance</span>
            <span className="sm:hidden">Brands</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
    );
  }

  // If this is content tabs, only render the content
  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
      {/* Tab content with subtle fade transition */}
      <TabsContent 
        value="overview" 
        className="mt-6 transition-opacity duration-200 ease-in-out"
      >
        <GroupPerformanceSection 
          groupData={groupData}
          calculatedMetrics={calculatedMetrics}
          merchantName={merchantName}
        />
      </TabsContent>
      
      <TabsContent 
        value="brand-performance" 
        className="mt-6 transition-opacity duration-200 ease-in-out"
      >
        <BrandDataSection brands={brands} merchantName={merchantName} />
      </TabsContent>
    </Tabs>
  );
}; 