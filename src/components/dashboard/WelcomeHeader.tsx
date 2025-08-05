
import React from 'react';

interface WelcomeHeaderProps {
  merchantName: string;
}

export const WelcomeHeader: React.FC<WelcomeHeaderProps> = ({ merchantName }) => {
  return (
    <div className="mb-8">
      <h1 className="text-5xl-custom font-bold text-gray-800">
        Welcome back <span className="text-gray-800">{merchantName}</span>
      </h1>
    </div>
  );
};
