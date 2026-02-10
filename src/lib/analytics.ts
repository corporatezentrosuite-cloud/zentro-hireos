/**
 * Analytics Configuration (PostHog)
 * 
 * To enable PostHog analytics:
 * 1. Install: npm install posthog-js
 * 2. Create a PostHog project at https://posthog.com
 * 3. Add VITE_POSTHOG_KEY and VITE_POSTHOG_HOST to your .env file
 * 4. Import and call initAnalytics() in main.tsx
 */

// Placeholder for PostHog initialization
// Uncomment and configure when ready to enable analytics

/*
import posthog from "posthog-js";

export function initAnalytics() {
  const key = import.meta.env.VITE_POSTHOG_KEY;
  const host = import.meta.env.VITE_POSTHOG_HOST || "https://app.posthog.com";

  if (!key) {
    console.warn("PostHog key not configured. Analytics disabled.");
    return;
  }

  posthog.init(key, {
    api_host: host,
    autocapture: true,
    capture_pageview: true,
    capture_pageleave: true,
    persistence: "localStorage",
    // Respect Do Not Track
    respect_dnt: true,
    // Disable in development
    loaded: (posthog) => {
      if (import.meta.env.DEV) {
        posthog.opt_out_capturing();
      }
    },
  });
}

// Identify user for analytics
export function identifyUser(user: { id: string; email?: string; role?: string; organizationId?: string }) {
  posthog.identify(user.id, {
    email: user.email,
    role: user.role,
    organization_id: user.organizationId,
  });
}

// Reset user on logout
export function resetAnalytics() {
  posthog.reset();
}

// Track custom events
export function trackEvent(event: string, properties?: Record<string, unknown>) {
  posthog.capture(event, properties);
}

// Track page views manually if needed
export function trackPageView(path?: string) {
  posthog.capture("$pageview", { $current_url: path || window.location.href });
}

// Feature flags
export function isFeatureEnabled(flag: string): boolean {
  return posthog.isFeatureEnabled(flag) ?? false;
}
*/

// Stub implementations for when PostHog is not installed
export function initAnalytics() {
  console.log("Analytics not configured. To enable, install posthog-js and configure VITE_POSTHOG_KEY");
}

export function identifyUser(user: { id: string; email?: string; role?: string; organizationId?: string }) {
  // No-op when analytics not configured
}

export function resetAnalytics() {
  // No-op when analytics not configured
}

export function trackEvent(event: string, properties?: Record<string, unknown>) {
  if (import.meta.env.DEV) {
    console.log("[Analytics]", event, properties);
  }
}

export function trackPageView(path?: string) {
  // No-op when analytics not configured
}

export function isFeatureEnabled(flag: string): boolean {
  return false;
}

// Common event names for consistency
export const AnalyticsEvents = {
  // Auth events
  USER_SIGNED_IN: "user_signed_in",
  USER_SIGNED_OUT: "user_signed_out",
  
  // Job events
  JOB_CREATED: "job_created",
  JOB_PUBLISHED: "job_published",
  JOB_CLOSED: "job_closed",
  
  // Candidate events
  CANDIDATE_APPLIED: "candidate_applied",
  CANDIDATE_MOVED: "candidate_moved",
  CANDIDATE_REJECTED: "candidate_rejected",
  CANDIDATE_HIRED: "candidate_hired",
  
  // Interview events
  INTERVIEW_STARTED: "interview_started",
  INTERVIEW_COMPLETED: "interview_completed",
  INTERVIEW_INVITE_SENT: "interview_invite_sent",
  
  // Evaluation events
  EVALUATION_VIEWED: "evaluation_viewed",
  EVALUATION_EXPORTED: "evaluation_exported",
  
  // Team events
  RECRUITER_ADDED: "recruiter_added",
  RECRUITER_DEACTIVATED: "recruiter_deactivated",
  
  // Settings events
  SETTINGS_UPDATED: "settings_updated",
  WORKFLOW_UPDATED: "workflow_updated",
} as const;
