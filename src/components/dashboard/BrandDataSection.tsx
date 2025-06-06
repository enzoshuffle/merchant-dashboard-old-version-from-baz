
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BrandDataTable } from './BrandDataTable';
import { BrandData } from '@/types/merchant';

interface BrandDataSectionProps {
  brands: {
    brandName: string;
    data: BrandData[];
  }[];
}

export const BrandDataSection: React.FC<BrandDataSectionProps> = ({ brands }) => {
  if (!brands || brands.length === 0) {
    return (
      <Card className="w-full">
        <CardContent className="p-6 text-center text-gray-500">
          No brand data available
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">Brand Performance Data</h2>
      {brands.map((brand, index) => (
        <Card key={index} className="w-full">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-gray-700">
              {brand.brandName}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BrandDataTable brandName={brand.brandName} data={brand.data} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
