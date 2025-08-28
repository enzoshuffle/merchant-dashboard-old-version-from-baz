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
  
  // Set up postMessage listener for company name from Softr
  if (typeof window !== 'undefined') {
    window.addEventListener('message', (event) => {
      console.log('🔍 [UTILS] Received postMessage:', event);
      
      // Only accept messages from Softr
      if (event.origin.includes('softr.app')) {
        if (event.data.type === 'COMPANY_NAME') {
          console.log('🔍 [UTILS] Received company name via postMessage:', event.data.companyName);
          // Store the company name for the component to use
          (window as any).receivedCompanyName = event.data.companyName;
        }
      }
    });
  }
  
  console.log('🔍 [UTILS] window object exists:', typeof window !== 'undefined');
  console.log('🔍 [UTILS] window.logged_in_user:', (window as any).logged_in_user);
  console.log('🔍 [UTILS] window.parent:', window.parent);
  console.log('🔍 [UTILS] window.top:', window.top);
  console.log('🔍 [UTILS] document.referrer:', document.referrer);
  
  // Check for other possible Softr context variables
  console.log('🔍 [UTILS] window.softr_user:', (window as any).softr_user);
  console.log('🔍 [UTILS] window.user:', (window as any).user);
  console.log('🔍 [UTILS] window.currentUser:', (window as any).currentUser);
  console.log('🔍 [UTILS] window.Softr:', (window as any).Softr);
  
  // Check for any global variables that might contain user data
  const globalVars = Object.keys(window).filter(key => 
    key.toLowerCase().includes('user') || 
    key.toLowerCase().includes('softr') ||
    key.toLowerCase().includes('company')
  );
  console.log('🔍 [UTILS] Global variables with user/softr/company:', globalVars);
  
  // Log ALL global variables to see what's actually available
  console.log('🔍 [UTILS] ALL global variables:', Object.keys(window));
  
  // Check if we're in the same context as Softr
  console.log('🔍 [UTILS] window.location.origin:', window.location.origin);
  console.log('🔍 [UTILS] window.location.href:', window.location.href);
  console.log('🔍 [UTILS] Are we in Softr context?', window.location.origin.includes('softr.app'));
  
  // Check if we received company name via postMessage
  if ((window as any).receivedCompanyName) {
    console.log('🔍 [UTILS] Company name received via postMessage:', (window as any).receivedCompanyName);
    return (window as any).receivedCompanyName;
  }
  
  // Try to access Softr context through different methods
  try {
    // Method 1: Check if we can access the Softr global object
    if ((window as any).Softr || (window as any).softr) {
      console.log('🔍 [UTILS] Found Softr global object:', (window as any).Softr || (window as any).softr);
    }
    
    // Method 2: Check if we can access through window.parent in a different way
    if (window.parent !== window) {
      console.log('🔍 [UTILS] Trying to access parent window properties...');
      const parentKeys = Object.keys(window.parent);
      console.log('🔍 [UTILS] Parent window keys:', parentKeys);
      
      // Look for user-related keys in parent
      const userKeys = parentKeys.filter(key => 
        key.toLowerCase().includes('user') || 
        key.toLowerCase().includes('softr') ||
        key.toLowerCase().includes('company')
      );
      console.log('🔍 [UTILS] Parent window user keys:', userKeys);
    }
  } catch (error) {
    console.log('🔍 [UTILS] Error accessing parent window:', error);
  }
  
  // Check if we're in Softr context
  if (typeof window !== 'undefined' && (window as any).logged_in_user) {
    const user = (window as any).logged_in_user;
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
      const parentUser = (window.parent as any).logged_in_user;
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
    
    // Don't use fallback - we need to find the real Softr context
    console.log('🔍 [UTILS] No fallback company name - need real Softr context');
    return null;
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
