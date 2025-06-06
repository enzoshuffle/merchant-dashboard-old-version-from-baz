
import React from 'react';

interface WelcomeHeaderProps {
  merchantName: string;
}

export const WelcomeHeader: React.FC<WelcomeHeaderProps> = ({ merchantName }) => {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-bold text-gray-800">
        Welcome back <span className="text-red-600">{merchantName}</span>
      </h1>
    </div>
  );
};
