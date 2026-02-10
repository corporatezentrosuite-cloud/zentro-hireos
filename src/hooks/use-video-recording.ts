import { useRef, useCallback, useState } from "react";
import { supabase } from "@/lib/supabase";

interface UseVideoRecordingOptions {
  interviewId: string;
  mediaStream: MediaStream | null;
}

interface RecordingState {
  isRecording: boolean;
  recordingStartTime: number | null;
  snapshotCount: number;
  error: string | null;
}

export function useVideoRecording({ interviewId, mediaStream }: UseVideoRecordingOptions) {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    recordingStartTime: null,
    snapshotCount: 0,
    error: null,
  });

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const snapshotIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Start recording the video stream
  const startRecording = useCallback(() => {
    if (!mediaStream || state.isRecording) return;

    try {
      const recorder = new MediaRecorder(mediaStream, {
        mimeType: "video/webm;codecs=vp9,opus",
        videoBitsPerSecond: 1000000, // 1 Mbps
      });

      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onerror = (e) => {
        console.error("Recording error:", e);
        setState((s) => ({ ...s, error: "Recording failed", isRecording: false }));
      };

      recorder.start(5000); // Collect data every 5 seconds
      recorderRef.current = recorder;

      setState((s) => ({
        ...s,
        isRecording: true,
        recordingStartTime: Date.now(),
        error: null,
      }));
    } catch (err: any) {
      console.error("Failed to start recording:", err);
      setState((s) => ({ ...s, error: err.message }));
    }
  }, [mediaStream, state.isRecording]);

  // Stop recording and upload to Supabase Storage
  const stopRecording = useCallback(async (): Promise<string | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return null;

    return new Promise((resolve) => {
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        chunksRef.current = [];

        if (blob.size === 0) {
          resolve(null);
          return;
        }

        try {
          const fileName = `${interviewId}/recording_${Date.now()}.webm`;
          const { error } = await supabase.storage
            .from("proctoring")
            .upload(fileName, blob, { contentType: "video/webm", upsert: false });

          if (error) {
            console.error("Failed to upload recording:", error);
            resolve(null);
          } else {
            resolve(fileName);
          }
        } catch (err) {
          console.error("Upload error:", err);
          resolve(null);
        }

        setState((s) => ({ ...s, isRecording: false }));
      };

      recorder.stop();
      recorderRef.current = null;
    });
  }, [interviewId]);

  // Take a snapshot from the video element
  const takeSnapshot = useCallback(
    async (videoElement: HTMLVideoElement): Promise<string | null> => {
      if (!videoElement || videoElement.readyState < 2) return null;

      try {
        if (!canvasRef.current) {
          canvasRef.current = document.createElement("canvas");
        }
        const canvas = canvasRef.current;
        canvas.width = videoElement.videoWidth || 640;
        canvas.height = videoElement.videoHeight || 480;

        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((b) => resolve(b), "image/jpeg", 0.8);
        });

        if (!blob) return null;

        const fileName = `${interviewId}/snapshot_${Date.now()}.jpg`;
        const { error } = await supabase.storage
          .from("proctoring")
          .upload(fileName, blob, { contentType: "image/jpeg", upsert: false });

        if (error) {
          console.error("Failed to upload snapshot:", error);
          return null;
        }

        setState((s) => ({ ...s, snapshotCount: s.snapshotCount + 1 }));
        return fileName;
      } catch (err) {
        console.error("Snapshot error:", err);
        return null;
      }
    },
    [interviewId]
  );

  // Start periodic snapshots
  const startPeriodicSnapshots = useCallback(
    (videoElement: HTMLVideoElement, intervalMs: number = 30000) => {
      if (snapshotIntervalRef.current) return;

      // Take initial snapshot
      takeSnapshot(videoElement);

      snapshotIntervalRef.current = setInterval(() => {
        takeSnapshot(videoElement);
      }, intervalMs);
    },
    [takeSnapshot]
  );

  // Stop periodic snapshots
  const stopPeriodicSnapshots = useCallback(() => {
    if (snapshotIntervalRef.current) {
      clearInterval(snapshotIntervalRef.current);
      snapshotIntervalRef.current = null;
    }
  }, []);

  return {
    ...state,
    startRecording,
    stopRecording,
    takeSnapshot,
    startPeriodicSnapshots,
    stopPeriodicSnapshots,
  };
}
