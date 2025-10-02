
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { GroupData } from '@/types/merchant';
import { Info } from 'lucide-react';
import { ResponsiveTooltip } from '@/components/ui/tooltip';

interface BorrowMoreCardProps {
  groupData: GroupData;
}

export const BorrowMoreCard: React.FC<BorrowMoreCardProps> = ({ groupData }) => {
  const isPreapproved = groupData.Preapproved === 'Yes';

  const tooltipContent = (
    <p>Check your borrowing eligibility</p>
  );

  const handleLearnMoreClick = () => {
    const subject = encodeURIComponent("Enquire about Borrowing More");
    const body = encodeURIComponent("Let's schedule a time to talk about borrowing more?\n\nThe best way to contact me is [Email / Phone call / Whatsapp]");
    const mailtoUrl = `mailto:ollie@shuffle.finance?subject=${subject}&body=${body}`;
    window.location.href = mailtoUrl;
  };

  return (
    <Card className={`h-96 flex flex-col relative overflow-hidden ${isPreapproved ? 'text-white' : ''}`}>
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
        <CardTitle className={`text-xs font-semibold leading-5 tracking-[-0.3px] ${isPreapproved ? 'text-white' : 'text-[#7f7871]'} flex items-center justify-between`}>
          <span>Access further funding</span>
          <ResponsiveTooltip content={tooltipContent}>
            <Info className={`h-6 w-6 ${isPreapproved ? 'text-white' : 'text-gray-500'}`} />
          </ResponsiveTooltip>
        </CardTitle>
        <Separator className={`mt-2 ${isPreapproved ? 'bg-white bg-opacity-30' : ''}`} />
      </CardHeader>
      <CardContent className="flex flex-col flex-1 p-4 relative z-10">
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
                  className="text-5xl font-bold"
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
              <div className="text-xl font-medium text-white mb-2">
                Ready to grow with Shuffle?
              </div>
              <div className="text-lg text-white opacity-90">
                Based on your performance, we're willing to invest more in your business
              </div>
            </div>
            <div className="flex-shrink-0 mt-4">
              <Separator className="mb-4 bg-white bg-opacity-30" />
              <Button className="w-full bg-white text-black hover:bg-gray-100 text-lg py-3">
                See Offer →
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="text-center flex-grow flex flex-col justify-center">
              <div className="text-xl font-medium text-gray-700">
                Contact us if you are interested in a further advance
              </div>
            </div>
            <div className="flex-shrink-0 mt-4">
              <Separator className="mb-4" />
              <Button 
                variant="outline" 
                className="w-full text-lg py-3"
                onClick={handleLearnMoreClick}
              >
                Learn More
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
