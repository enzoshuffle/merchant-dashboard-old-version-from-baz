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
  console.log('🔍 [UTILS] Attempting to detect Softr context...');
  console.log('🔍 [UTILS] window object exists:', typeof window !== 'undefined');
  console.log('🔍 [UTILS] window.logged_in_user:', window.logged_in_user);
  console.log('🔍 [UTILS] window.parent:', window.parent);
  console.log('🔍 [UTILS] window.top:', window.top);
  console.log('🔍 [UTILS] document.referrer:', document.referrer);
  
  // Check if we're in Softr context
  if (typeof window !== 'undefined' && window.logged_in_user) {
    const user = window.logged_in_user;
    console.log('🔍 [UTILS] Found logged_in_user:', user);
    
    // Try to get company name first
    if (user['Company Name']) {
      console.log('🔍 [UTILS] Company Name found:', user['Company Name']);
      return user['Company Name'];
    }
    
    // Fallback to email domain
    if (user.softr_user_email) {
      const domain = user.softr_user_email.split('@')[1];
      console.log('🔍 [UTILS] Email domain:', domain);
      return domain ? domain.split('.')[0] : null;
    }
  }
  
  // Try to access parent window if we're in an iframe
  try {
    if (window.parent !== window) {
      console.log('🔍 [UTILS] In iframe, trying parent window...');
      const parentUser = window.parent.logged_in_user;
      console.log('🔍 [UTILS] Parent window logged_in_user:', parentUser);
      
      if (parentUser && parentUser['Company Name']) {
        console.log('🔍 [UTILS] Company Name from parent:', parentUser['Company Name']);
        return parentUser['Company Name'];
      }
    }
  } catch (error) {
    console.log('🔍 [UTILS] Cannot access parent window (CORS restriction):', error);
  }
  
  // Try to extract company name from referrer or URL as fallback
  console.log('🔍 [UTILS] Trying fallback methods...');
  
  // Check if we're in Softr preview mode
  if (document.referrer.includes('softr.app')) {
    console.log('🔍 [UTILS] Detected Softr app from referrer');
    
    // Try to extract company info from referrer
    const referrerUrl = new URL(document.referrer);
    console.log('🔍 [UTILS] Referrer URL:', referrerUrl);
    console.log('🔍 [UTILS] Referrer hostname:', referrerUrl.hostname);
    
    // For now, return a test company name to see if the flow works
    console.log('🔍 [UTILS] Using fallback company name for testing');
    return 'Test Company';
  }
  
  console.log('🔍 [UTILS] No company name detected');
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
