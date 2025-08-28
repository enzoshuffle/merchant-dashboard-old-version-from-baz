import { useEffect, useRef, useState } from 'react';

export interface ContainerDimensions {
  width: number;
  height: number;
}

/**
 * Hook to detect container dimensions using ResizeObserver
 * Falls back to default dimensions if detection fails
 */
export const useContainerDimensions = (
  defaultWidth: number = 400,
  defaultHeight: number = 400
): ContainerDimensions => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState<ContainerDimensions>({
    width: defaultWidth,
    height: defaultHeight
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        
        // Ensure minimum dimensions
        const minWidth = Math.max(width, 200);
        const minHeight = Math.max(height, 200);
        
        setDimensions({
          width: minWidth,
          height: minHeight
        });
      }
    });

    try {
      resizeObserver.observe(container);
    } catch (error) {
      console.warn('ResizeObserver not supported, using default dimensions:', error);
      // Fallback to default dimensions if ResizeObserver fails
      setDimensions({
        width: defaultWidth,
        height: defaultHeight
      });
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [defaultWidth, defaultHeight]);

  return dimensions;
};

/**
 * Hook to detect if the iframe is visible in the viewport
 * Useful for optimizing polling when iframe is not visible
 */
export const useIframeVisibility = (): boolean => {
  const [isVisible, setIsVisible] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      {
        threshold: 0.1 // Trigger when 10% of iframe is visible
      }
    );

    try {
      observer.observe(iframe);
    } catch (error) {
      console.warn('IntersectionObserver not supported:', error);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return isVisible;
};

/**
 * Utility to get company name from Softr context
 * Falls back to email domain if company name is not available
 */
export const getCompanyNameFromSoftr = (): string | null => {
  // Check if we're in Softr context
  if (typeof window !== 'undefined' && window.logged_in_user) {
    const user = window.logged_in_user;
    
    // Try to get company name first
    if (user['Company Name']) {
      return user['Company Name'];
    }
    
    // Fallback to email domain
    if (user.softr_user_email) {
      const domain = user.softr_user_email.split('@')[1];
      return domain ? domain.split('.')[0] : null;
    }
  }
  
  return null;
};

/**
 * Utility to validate if we're running in a valid iframe context
 */
export const validateIframeContext = (): boolean => {
  // Check if we're in an iframe
  try {
    return window.self !== window.top;
  } catch (e) {
    // If we can't access window.top, we're likely in an iframe
    return true;
  }
};
