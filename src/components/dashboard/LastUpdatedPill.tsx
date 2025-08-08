import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { fetchLastUpdated } from '@/utils/csvDataService';

interface LastUpdatedPillProps {
  className?: string;
  linkId?: string | null;
  variant?: 'fixed' | 'relative';
}

export const LastUpdatedPill: React.FC<LastUpdatedPillProps> = ({ 
  className = '', 
  linkId, 
  variant = 'fixed' 
}) => {
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        if (!linkId) {
          setLastUpdated(null);
          setLoading(false);
          return;
        }
        
        const data = await fetchLastUpdated(linkId);
        setLastUpdated(data);
      } catch (error) {
        console.error('Failed to fetch last updated data:', error);
        setLastUpdated(null);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [linkId]);

  if (!linkId) {
    return null; // Don't show the pill if there's no linkId
  }

  const containerClasses = variant === 'fixed' 
    ? `fixed top-4 right-4 z-50 ${className}`
    : `relative ${className}`;

  if (loading) {
    return (
      <div className={containerClasses}>
        <Badge variant="secondary" className="animate-pulse">
          Loading...
        </Badge>
      </div>
    );
  }

  if (!lastUpdated) {
    return (
      <div className={containerClasses}>
        <Badge variant="outline" className="bg-white/90 backdrop-blur-sm border-gray-300">
          <span className="text-xs text-gray-600">
            Contact Shuffle for up to date data
          </span>
        </Badge>
      </div>
    );
  }

  return (
    <div className={containerClasses}>
      <Badge variant="outline" className="bg-white/90 backdrop-blur-sm border-gray-300 shadow-sm">
        <span className="text-xs text-gray-600">
          Last Updated {lastUpdated}
        </span>
        <span className="text-xs text-gray-500 ml-2">
          • Contact Shuffle for up to date data
        </span>
      </Badge>
    </div>
  );
}; 