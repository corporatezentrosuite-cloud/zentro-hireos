import { useEffect, useRef, useCallback, useState } from "react";
import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";

export interface FaceDetectionState {
  isLoading: boolean;
  isReady: boolean;
  faceCount: number;
  lastDetectionTime: number | null;
  noFaceSince: number | null;
  error: string | null;
}

interface UseFaceDetectionOptions {
  videoElement: HTMLVideoElement | null;
  enabled: boolean;
  detectionIntervalMs?: number;
  noFaceThresholdMs?: number;
  onNoFace?: () => void;
  onMultipleFaces?: (count: number) => void;
  onFaceRestored?: () => void;
}

export function useFaceDetection({
  videoElement,
  enabled,
  detectionIntervalMs = 500,
  noFaceThresholdMs = 3000,
  onNoFace,
  onMultipleFaces,
  onFaceRestored,
}: UseFaceDetectionOptions) {
  const [state, setState] = useState<FaceDetectionState>({
    isLoading: true,
    isReady: false,
    faceCount: 0,
    lastDetectionTime: null,
    noFaceSince: null,
    error: null,
  });

  const detectorRef = useRef<FaceDetector | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const noFaceAlertedRef = useRef(false);
  const lastFaceCountRef = useRef(0);

  // Initialize MediaPipe Face Detector
  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    async function initDetector() {
      try {
        setState((s) => ({ ...s, isLoading: true, error: null }));

        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );

        const detector = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.5,
        });

        if (cancelled) {
          detector.close();
          return;
        }

        detectorRef.current = detector;
        setState((s) => ({ ...s, isLoading: false, isReady: true }));
      } catch (err: any) {
        console.error("Face detector init failed:", err);
        setState((s) => ({
          ...s,
          isLoading: false,
          isReady: false,
          error: err.message || "Failed to initialize face detection",
        }));
      }
    }

    initDetector();

    return () => {
      cancelled = true;
      detectorRef.current?.close();
      detectorRef.current = null;
    };
  }, [enabled]);

  // Run detection loop
  useEffect(() => {
    if (!enabled || !state.isReady || !videoElement) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    const runDetection = () => {
      const detector = detectorRef.current;
      if (!detector || !videoElement || videoElement.readyState < 2) return;

      try {
        const now = performance.now();
        const result = detector.detectForVideo(videoElement, now);
        const faceCount = result.detections.length;
        const currentTime = Date.now();

        setState((prev) => {
          let noFaceSince = prev.noFaceSince;
          
          if (faceCount === 0) {
            if (noFaceSince === null) {
              noFaceSince = currentTime;
            } else if (currentTime - noFaceSince >= noFaceThresholdMs && !noFaceAlertedRef.current) {
              noFaceAlertedRef.current = true;
              onNoFace?.();
            }
          } else {
            if (noFaceAlertedRef.current && lastFaceCountRef.current === 0) {
              onFaceRestored?.();
            }
            noFaceSince = null;
            noFaceAlertedRef.current = false;
          }

          if (faceCount > 1 && lastFaceCountRef.current <= 1) {
            onMultipleFaces?.(faceCount);
          }

          lastFaceCountRef.current = faceCount;

          return {
            ...prev,
            faceCount,
            lastDetectionTime: currentTime,
            noFaceSince,
          };
        });
      } catch (err) {
        console.error("Face detection error:", err);
      }
    };

    intervalRef.current = setInterval(runDetection, detectionIntervalMs);
    runDetection();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [enabled, state.isReady, videoElement, detectionIntervalMs, noFaceThresholdMs, onNoFace, onMultipleFaces, onFaceRestored]);

  const getFaceCount = useCallback(() => lastFaceCountRef.current, []);

  return {
    ...state,
    getFaceCount,
  };
}
