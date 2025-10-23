import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight } from "lucide-react";
import { GroupData } from "@/types/merchant";

interface PreapprovedLoanCardProps {
  groupData: GroupData;
}

export const PreapprovedLoanCard: React.FC<PreapprovedLoanCardProps> = ({
  groupData,
}) => {
  const isPreapproved = groupData.Preapproved === "Yes";
  const preapprovedAmount = isPreapproved ? groupData.PreapprovedLoan : null;

  const handleLearnMoreClick = () => {
    const subject = encodeURIComponent("Enquire about Pre-approved Loan");
    const body = encodeURIComponent(
      "I'm interested in learning more about the pre-approved loan offer.\n\nThe best way to contact me is [Email / Phone call / Whatsapp]"
    );
    const mailtoUrl = `mailto:ollie@shuffle.finance?subject=${subject}&body=${body}`;
    window.location.href = mailtoUrl;
  };

  return (
    <Card className="flex-1 font-onest">
      <CardContent className="p-4 flex flex-col h-full">
        {/* Pre-approved Label */}
        <div className="text-[#7f7871] text-xs font-semibold leading-5 tracking-[-0.3px] mb-2">
          Pre-approved
        </div>

        {/* Amount Display */}
        <div className="text-[#3f3d3b] text-[32px] font-semibold leading-10 tracking-[-1.28px] mb-4">
          {isPreapproved
            ? `£${preapprovedAmount?.toLocaleString()}`
            : "Contact Shuffle"}
        </div>

        {/* Learn More Link */}
        <button
          onClick={handleLearnMoreClick}
          className="flex items-center gap-1 text-[#3f3d3b] text-sm font-medium leading-5 tracking-[-0.3px] hover:text-gray-600 transition-colors mt-auto"
        >
          Learn more
          <ArrowRight className="h-4 w-4" />
        </button>
      </CardContent>
    </Card>
  );
};
