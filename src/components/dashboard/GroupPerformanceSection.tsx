
import React from 'react';
import { LoanRemainingCard } from './LoanRemainingCard';
import { LoanImpactCard } from './LoanImpactCard';
import { BorrowMoreCard } from './BorrowMoreCard';
import { GoCardlessPaymentsTable } from './GoCardlessPaymentsTable';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';

interface GroupPerformanceSectionProps {
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
  merchantName?: string;
}

export const GroupPerformanceSection: React.FC<GroupPerformanceSectionProps> = ({
  groupData,
  calculatedMetrics,
  merchantName
}) => {
  return (
    <div className="mb-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 1/3 - Existing cards */}
        <div className="lg:col-span-1 space-y-6">
          <LoanRemainingCard groupData={groupData} calculatedMetrics={calculatedMetrics} />
          <LoanImpactCard groupData={groupData} calculatedMetrics={calculatedMetrics} />
          <BorrowMoreCard groupData={groupData} />
        </div>
        
        {/* Right 2/3 - GoCardless payments table */}
        <div className="lg:col-span-2">
          <GoCardlessPaymentsTable merchantName={merchantName || groupData.Merchant} />
        </div>
      </div>
    </div>
  );
};
