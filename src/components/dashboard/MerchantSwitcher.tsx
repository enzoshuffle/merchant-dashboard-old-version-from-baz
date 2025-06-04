
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// Demo purposes only - In production, this would come from user permissions/API
const DEMO_MERCHANTS = [
  { id: 'maray', name: 'Maray' },
  { id: 'madre', name: 'Madre' },
  { id: 'bundobust', name: 'Bundobust' },
];

interface MerchantSwitcherProps {
  currentMerchant?: string;
}

export const MerchantSwitcher = ({ currentMerchant }: MerchantSwitcherProps) => {
  const navigate = useNavigate();

  const handleMerchantChange = (merchantId: string) => {
    navigate(`/?linkID=${merchantId}`);
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-600">Switch Merchant:</span>
      <Select value={currentMerchant?.toLowerCase()} onValueChange={handleMerchantChange}>
        <SelectTrigger className="w-40">
          <SelectValue placeholder="Select merchant" />
        </SelectTrigger>
        <SelectContent>
          {DEMO_MERCHANTS.map((merchant) => (
            <SelectItem key={merchant.id} value={merchant.id}>
              {merchant.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
