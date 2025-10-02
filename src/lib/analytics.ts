import posthog from 'posthog-js';

// Initialize PostHog with proper configuration
const apiKey = import.meta.env.VITE_PUBLIC_POSTHOG_KEY || import.meta.env.VITE_POSTHOG_KEY;
const apiHost = import.meta.env.VITE_PUBLIC_POSTHOG_HOST || import.meta.env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com';

if (!apiKey) {
  console.warn('[analytics] PostHog key missing (VITE_PUBLIC_POSTHOG_KEY). Analytics disabled.');
} else {
  console.log('[analytics] Initializing PostHog with key:', apiKey?.slice(0, 10) + '...', 'host:', apiHost);
  
  try {
    posthog.init(apiKey, {
      api_host: apiHost,
      defaults: '2025-05-24',
      autocapture: true,
      capture_pageview: true,
      capture_pageleave: true,
      persistence: 'localStorage+cookie',
      session_recording: { maskAllInputs: false },
      loaded: (ph) => {
        ph.register({ app: 'merchant-dashboard', env: import.meta.env.MODE });
        console.log('[analytics] PostHog initialized successfully');
      },
      on_xhr_error: (failedRequest) => {
        console.error('[analytics] PostHog XHR error:', failedRequest);
      }
    });
  } catch (error) {
    console.error('[analytics] PostHog initialization failed:', error);
  }
}

// Export a safe posthog instance that won't throw errors
export const safePosthog = {
  capture: (event: string, properties?: any) => {
    try {
      if (apiKey) {
        posthog.capture(event, properties);
      }
    } catch (error) {
      console.warn('[analytics] PostHog capture failed:', error);
    }
  },
  identify: (distinctId: string, properties?: any) => {
    try {
      if (apiKey) {
        posthog.identify(distinctId, properties);
      }
    } catch (error) {
      console.warn('[analytics] PostHog identify failed:', error);
    }
  },
  group: (type: string, key: string, properties?: any) => {
    try {
      if (apiKey) {
        posthog.group(type, key, properties);
      }
    } catch (error) {
      console.warn('[analytics] PostHog group failed:', error);
    }
  }
};

// Listen for identity and context from parent (e.g., Softr)
try {
  window.addEventListener('message', (event: MessageEvent) => {
    // Accept messages from Softr domains or same origin
    const isSoftrOrigin = event.origin.includes('softr.app');
    const isSameOrigin = event.origin === window.location.origin;
    
    if (!isSoftrOrigin && !isSameOrigin) return;

    const data: any = event.data || {};
    if (data && data.type === 'merchant-analytics-identify') {
      const { distinctId, userProps, merchantSlug, merchantProps } = data.payload || {};
      if (distinctId) {
        try {
          posthog.identify(String(distinctId), userProps || {});
          console.log('[analytics] PostHog identify called for:', distinctId);
        } catch (e) {
          console.error('[analytics] PostHog identify error:', e);
        }
      }
      if (merchantSlug) {
        try {
          posthog.group('merchant', String(merchantSlug), merchantProps || {});
          console.log('[analytics] PostHog group called for:', merchantSlug);
        } catch (e) {
          console.error('[analytics] PostHog group error:', e);
        }
      }
    }
    if (data && data.type === 'merchant-analytics-event') {
      const { name, props } = data.payload || {};
      if (name) {
        try {
          posthog.capture(String(name), props || {});
          console.log('[analytics] PostHog event captured:', name, props);
        } catch (e) {
          console.error('[analytics] PostHog event capture error:', e);
        }
      }
    }
  });
} catch {}

export { posthog };


