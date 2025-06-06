
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GroupData } from '@/types/merchant';

interface PreapprovalSectionProps {
  groupData: GroupData;
}

export const PreapprovalSection: React.FC<PreapprovalSectionProps> = ({ groupData }) => {
  if (groupData.Preapproved !== 'Yes') {
    return null;
  }

  return (
    <Card className="w-full border-green-200 bg-green-50">
      <CardHeader>
        <CardTitle className="text-xl font-bold text-green-800">
          🎉 You're Preapproved for Additional Funding!
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-lg font-semibold text-green-700">
              Preapproved Loan Amount: £{groupData.PreapprovedLoan.toLocaleString()}
            </p>
            <p className="text-gray-600 mt-2">
              You're eligible to borrow additional funds to grow your business further.
            </p>
          </div>
          <Button 
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3"
            onClick={() => {
              // This would typically open a contact form or redirect to a contact page
              alert('Contact functionality would be implemented here');
            }}
          >
            Contact Us to Apply
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
