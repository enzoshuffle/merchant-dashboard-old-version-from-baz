
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GroupData } from '@/types/merchant';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface BorrowMoreCardProps {
  groupData: GroupData;
}

export const BorrowMoreCard: React.FC<BorrowMoreCardProps> = ({ groupData }) => {
  const isPreapproved = groupData.Preapproved === 'Yes';

  return (
    <Card className={`h-80 flex flex-col relative overflow-hidden ${isPreapproved ? 'text-white' : ''}`}>
      {isPreapproved && (
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: 'url(/lovable-uploads/c9f9ad52-81a2-4f72-8d69-3c99824abfee.png)'
          }}
        />
      )}
      <div className={`absolute inset-0 ${isPreapproved ? 'bg-black bg-opacity-40' : ''}`} />
      
      <CardHeader className={`pb-2 pt-3 px-4 flex-shrink-0 relative z-10 ${isPreapproved ? 'text-white' : ''}`}>
        <CardTitle className="text-2xl font-semibold flex items-center gap-2">
          Borrow More
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className={`h-6 w-6 ${isPreapproved ? 'text-white' : 'text-gray-500'}`} />
              </TooltipTrigger>
              <TooltipContent>
                <p>Check your borrowing eligibility</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col justify-between flex-1 p-4 relative z-10">
        {isPreapproved ? (
          <>
            <div className="text-center flex-grow flex flex-col justify-center items-center">
              <div 
                className="inline-block px-6 py-3 rounded-full mb-4"
                style={{
                  backgroundColor: '#257235C2',
                  opacity: 0.75
                }}
              >
                <div 
                  className="text-2xl font-bold"
                  style={{
                    background: 'linear-gradient(45deg, #FFEA00, #0FE619)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text'
                  }}
                >
                  £{groupData.PreapprovedLoan.toLocaleString()}
                </div>
              </div>
              <div className="text-lg font-medium text-white mb-2">
                Pre-Approved Offers
              </div>
              <div className="text-sm text-white opacity-90">
                Based on your business performance, you're pre-approved for financing offers
              </div>
            </div>
            <Button className="w-full bg-white text-black hover:bg-gray-100">
              See Offer →
            </Button>
          </>
        ) : (
          <>
            <div className="text-center flex-grow flex flex-col justify-center">
              <div className="text-lg font-medium text-gray-700">
                You are not pre-approved to borrow more
              </div>
            </div>
            <Button variant="outline" className="w-full">
              Learn More
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
};
