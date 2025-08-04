
import React from 'react';
import { Progress } from '@/components/ui/progress';
import { Loader } from 'lucide-react';

interface LoadingProgressProps {
  stage: string;
  progress: number;
  className?: string;
}

export const LoadingProgress: React.FC<LoadingProgressProps> = ({ 
  stage, 
  progress, 
  className = "" 
}) => {
  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex items-center justify-center space-x-3">
        <Loader className="h-6 w-6 animate-spin text-primary" />
        <span className="text-lg font-medium text-gray-700">{stage}</span>
      </div>
      <div className="space-y-2">
        <div className="relative w-full h-3 overflow-hidden rounded-full bg-secondary">
          <div 
            className="h-full bg-gradient-pink-blue transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-sm text-gray-500 text-center">
          {progress.toFixed(0)}% complete
        </p>
      </div>
    </div>
  );
};
