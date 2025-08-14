
import React from 'react';
import { BrandPerformanceTable } from './BrandPerformanceTable';
import { BrandData } from '@/types/merchant';

interface BrandDataSectionProps {
  brands: {
    brandName: string;
    data: BrandData[];
  }[];
  merchantName?: string;
}

export const BrandDataSection: React.FC<BrandDataSectionProps> = ({ brands }) => {

  if (!brands || brands.length === 0) {
    return (
      <div className="text-center text-gray-500 py-8">
        <p className="text-xl">No brand data available</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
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
