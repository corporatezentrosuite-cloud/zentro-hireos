import { useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";

type ProctoringEventType =
  | "tab_switch"
  | "fullscreen_exit"
  | "clipboard_attempt"
  | "devtools_attempt"
  | "window_blur"
  | "right_click"
  | "interview_started"
  | "interview_ended"
  | "face_not_detected"
  | "multiple_faces"
  | "snapshot";

type Severity = "info" | "low" | "medium" | "high" | "critical";

interface ProctoringStats {
  tabSwitches: number;
  fullscreenExits: number;
  clipboardAttempts: number;
  windowBlurs: number;
  devtoolsAttempts: number;
  rightClicks: number;
}

interface UseProctoringOptions {
  interviewId: string;
  enabled: boolean;
  onViolation?: (type: ProctoringEventType, stats: ProctoringStats) => void;
  onAutoEnd?: (reason: string) => void;
}

export function useProctoring({ interviewId, enabled, onViolation, onAutoEnd }: UseProctoringOptions) {
  const statsRef = useRef<ProctoringStats>({
    tabSwitches: 0,
    fullscreenExits: 0,
    clipboardAttempts: 0,
    windowBlurs: 0,
    devtoolsAttempts: 0,
    rightClicks: 0,
  });
  const tabLeftAtRef = useRef<number | null>(null);
  const onAutoEndRef = useRef(onAutoEnd);
  onAutoEndRef.current = onAutoEnd;

  const logEvent = useCallback(
    async (eventType: ProctoringEventType, severity: Severity, metadata: Record<string, unknown> = {}) => {
      if (!interviewId) return;
      try {
        await supabase.from("proctoring_events").insert({
          interview_id: interviewId,
          event_type: eventType,
          severity,
          metadata,
        });
      } catch (err) {
        console.error("Failed to log proctoring event:", err);
      }
    },
    [interviewId]
  );

  // ── Tab Switch Detection (Page Visibility API) ──
  useEffect(() => {
    if (!enabled) return;
    const handler = () => {
      if (document.hidden) {
        tabLeftAtRef.current = Date.now();
        statsRef.current.tabSwitches++;
        const count = statsRef.current.tabSwitches;
        logEvent("tab_switch", count >= 2 ? "critical" : "high", { action: "left", count });
        onViolation?.("tab_switch", { ...statsRef.current });
        if (count >= 2) {
          onAutoEndRef.current?.("Tab switching detected twice. Interview terminated.");
        }
      } else if (tabLeftAtRef.current) {
        const duration = Date.now() - tabLeftAtRef.current;
        logEvent("tab_switch", "high", { action: "returned", away_ms: duration });
        tabLeftAtRef.current = null;
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [enabled, logEvent, onViolation]);

  // ── Window Blur Detection (Alt+Tab, clicking outside) ──
  useEffect(() => {
    if (!enabled) return;
    const handler = () => {
      statsRef.current.windowBlurs++;
      logEvent("window_blur", "medium", { timestamp: Date.now() });
      onViolation?.("window_blur", { ...statsRef.current });
    };
    window.addEventListener("blur", handler);
    return () => window.removeEventListener("blur", handler);
  }, [enabled, logEvent, onViolation]);

  // ── Fullscreen Enforcement ──
  const requestFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn("Fullscreen request failed:", err);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const handler = () => {
      if (!document.fullscreenElement) {
        statsRef.current.fullscreenExits++;
        const count = statsRef.current.fullscreenExits;
        logEvent("fullscreen_exit", count >= 2 ? "critical" : "high", { timestamp: Date.now(), count });
        onViolation?.("fullscreen_exit", { ...statsRef.current });
        if (count >= 2) {
          onAutoEndRef.current?.("Exited fullscreen mode twice. Interview terminated.");
        }
      }
    };
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, [enabled, logEvent, onViolation]);

  // ── Clipboard Blocking (copy/cut/paste) ──
  useEffect(() => {
    if (!enabled) return;
    const types = ["copy", "cut", "paste"] as const;
    const handler = (e: Event) => {
      e.preventDefault();
      statsRef.current.clipboardAttempts++;
      logEvent("clipboard_attempt", "medium", { type: e.type });
      onViolation?.("clipboard_attempt", { ...statsRef.current });
    };
    types.forEach((t) => document.addEventListener(t, handler));
    return () => types.forEach((t) => document.removeEventListener(t, handler));
  }, [enabled, logEvent, onViolation]);

  // ── Right-Click Prevention ──
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: MouseEvent) => {
      e.preventDefault();
      statsRef.current.rightClicks++;
      logEvent("right_click", "low", { x: e.clientX, y: e.clientY });
      onViolation?.("right_click", { ...statsRef.current });
    };
    document.addEventListener("contextmenu", handler);
    return () => document.removeEventListener("contextmenu", handler);
  }, [enabled, logEvent, onViolation]);

  // ── DevTools Prevention (F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U) ──
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      const blocked =
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && ["I", "J", "C"].includes(e.key)) ||
        (e.ctrlKey && e.key === "u");
      if (blocked) {
        e.preventDefault();
        statsRef.current.devtoolsAttempts++;
        logEvent("devtools_attempt", "critical", { key: e.key });
        onViolation?.("devtools_attempt", { ...statsRef.current });
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [enabled, logEvent, onViolation]);

  const getStats = useCallback(() => ({ ...statsRef.current }), []);

  const logCustomEvent = useCallback(
    (eventType: ProctoringEventType, severity: Severity, metadata?: Record<string, unknown>) => {
      logEvent(eventType, severity, metadata || {});
    },
    [logEvent]
  );

  return {
    requestFullscreen,
    getStats,
    logEvent: logCustomEvent,
  };
}
