import React from 'react';
import { LoanEntity } from '@/services/merchantLookup';

interface MerchantTabsProps {
  loanEntities: LoanEntity[];
  activeTabIndex: number;
  onTabChange: (index: number) => void;
}

export const MerchantTabs: React.FC<MerchantTabsProps> = ({
  loanEntities,
  activeTabIndex,
  onTabChange
}) => {
  if (loanEntities.length <= 1) {
    // Don't show tabs if there's only one loan entity
    return null;
  }

  return (
    <div className="w-full border-b border-gray-200">
      <div className="flex space-x-0">
        {loanEntities.map((entity, index) => (
          <button
            key={entity.merchantCode}
            onClick={() => onTabChange(index)}
            className={`
              px-8 py-2 text-sm font-semibold transition-colors duration-200
              ${index === activeTabIndex
                ? 'text-gray-800 border-b-2 border-gray-800 bg-white'
                : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }
            `}
          >
            {entity.tabName}
          </button>
        ))}
      </div>
    </div>
  );
};
