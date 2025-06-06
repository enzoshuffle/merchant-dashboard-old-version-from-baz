
import React from 'react';
import { LoanRemainingCard } from './LoanRemainingCard';
import { LoanImpactCard } from './LoanImpactCard';
import { BorrowMoreCard } from './BorrowMoreCard';
import { GroupData, CalculatedMerchantMetrics } from '@/types/merchant';

interface GroupPerformanceSectionProps {
  groupData: GroupData;
  calculatedMetrics: CalculatedMerchantMetrics;
}

export const GroupPerformanceSection: React.FC<GroupPerformanceSectionProps> = ({
  groupData,
  calculatedMetrics
}) => {
  return (
    <div className="mb-8">
      <h2 className="text-4xl font-bold text-gray-800 mb-6">Group Performance</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-80">
        <LoanRemainingCard groupData={groupData} calculatedMetrics={calculatedMetrics} />
        <LoanImpactCard groupData={groupData} calculatedMetrics={calculatedMetrics} />
        <BorrowMoreCard groupData={groupData} />
      </div>
    </div>
  );
};
