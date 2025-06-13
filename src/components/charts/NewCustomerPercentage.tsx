
import React from 'react';

interface NewCustomerPercentageProps {
  percentage: number;
  type: 'numbers' | 'spend';
}

export const NewCustomerPercentage: React.FC<NewCustomerPercentageProps> = ({ percentage, type }) => {
  return (
    <div className="mb-4 px-4 py-3 rounded-lg bg-gradient-to-r from-[#F0F4FF] to-[#FEF0FB] text-center">
      <div className="text-lg font-medium text-gray-700">
        {percentage.toFixed(1)}% New Customers by {type === 'numbers' ? 'Numbers' : 'Spend'}
      </div>
    </div>
  );
};
