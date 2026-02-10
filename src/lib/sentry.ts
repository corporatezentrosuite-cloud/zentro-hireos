/**
 * Sentry Error Tracking Configuration
 * 
 * To enable Sentry:
 * 1. Install: npm install @sentry/react
 * 2. Create a Sentry project at https://sentry.io
 * 3. Add VITE_SENTRY_DSN to your .env file
 * 4. Import and call initSentry() in main.tsx before React renders
 */

// Placeholder for Sentry initialization
// Uncomment and configure when ready to enable error tracking

/*
import * as Sentry from "@sentry/react";

export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  
  if (!dsn) {
    console.warn("Sentry DSN not configured. Error tracking disabled.");
    return;
  }

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    // Performance monitoring
    tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,
    // Session replay
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    // Filter out known non-critical errors
    beforeSend(event) {
      // Ignore ResizeObserver errors (common in React)
      if (event.exception?.values?.[0]?.value?.includes("ResizeObserver")) {
        return null;
      }
      return event;
    },
  });
}

// Error boundary wrapper component
export const SentryErrorBoundary = Sentry.ErrorBoundary;

// Manual error capture
export function captureError(error: Error, context?: Record<string, unknown>) {
  Sentry.captureException(error, { extra: context });
}

// Set user context for error tracking
export function setUserContext(user: { id: string; email?: string; role?: string }) {
  Sentry.setUser({
    id: user.id,
    email: user.email,
    role: user.role,
  });
}

// Clear user context on logout
export function clearUserContext() {
  Sentry.setUser(null);
}
*/

// Stub implementations for when Sentry is not installed
export function initSentry() {
  console.log("Sentry not configured. To enable error tracking, install @sentry/react and configure VITE_SENTRY_DSN");
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  console.error("Error captured:", error, context);
}

export function setUserContext(user: { id: string; email?: string; role?: string }) {
  // No-op when Sentry not configured
}

export function clearUserContext() {
  // No-op when Sentry not configured
}

// Error boundary is defined in a separate .tsx file to handle JSX properly
// See src/components/ErrorBoundary.tsx
