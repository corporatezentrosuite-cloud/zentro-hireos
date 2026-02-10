import { useState, useEffect, useRef, useCallback } from "react";
import { Mic, MicOff, PhoneOff, MessageSquareText, ChevronDown, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProctoring } from "@/hooks/use-proctoring";
import { useFaceDetection } from "@/hooks/use-face-detection";
import { useVideoRecording } from "@/hooks/use-video-recording";
import { ToolbarButton, AIOrb, TranscriptPanel } from "./VideoInterviewParts";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://gqpzkprkjjxtlmzfwsot.supabase.co";
const DEEPGRAM_API_KEY = "7f724751845efb57e2269b85d4df764cb7d2424b";

interface TranscriptEntry {
  role: "interviewer" | "candidate" | "system";
  content: string;
  timestamp: string;
}

interface VideoInterviewRoomProps {
  sessionToken: string;
  interviewId: string;
  candidateName: string;
  jobTitle: string;
  onComplete: () => void;
}

type VoiceState = "connecting" | "ai_speaking" | "listening" | "processing" | "completed";

export default function VideoInterviewRoom({
  sessionToken,
  interviewId,
  candidateName,
  jobTitle,
  onComplete,
}: VideoInterviewRoomProps) {
  const [voiceState, setVoiceState] = useState<VoiceState>("connecting");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [currentSpeech, setCurrentSpeech] = useState("");
  const [questionInfo, setQuestionInfo] = useState({ current: 0, total: 0 });
  const [isMuted, setIsMuted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [hasSpeech, setHasSpeech] = useState(false);
  const [violation, setViolation] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const deepgramSocketRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const finalTranscriptRef = useRef("");
  const animFrameRef = useRef<number>(0);
  const cachedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const autoEndingRef = useRef(false);
  const faceAlertCountRef = useRef({ noFace: 0, multiFace: 0 });

  // ── Video Recording ──
  const { startRecording, stopRecording, startPeriodicSnapshots, stopPeriodicSnapshots } = useVideoRecording({
    interviewId,
    mediaStream: mediaStreamRef.current,
  });

  // ── Face Detection ──
  const { faceCount, isReady: faceDetectionReady } = useFaceDetection({
    videoElement: videoRef.current,
    enabled: voiceState !== "connecting" && voiceState !== "completed",
    detectionIntervalMs: 500,
    noFaceThresholdMs: 3000,
    onNoFace: () => {
      faceAlertCountRef.current.noFace++;
      const count = faceAlertCountRef.current.noFace;
      logProctoringEvent("face_not_detected", count >= 3 ? "critical" : "high", { count });
      if (count >= 3) {
        setViolation("Interview terminated: Face not visible for too long.");
        setTimeout(() => handleEndInterview(), 2000);
      } else {
        setViolation(`⚠ Warning: Your face is not visible! (${count}/3)`);
        setTimeout(() => setViolation(null), 4000);
      }
    },
    onMultipleFaces: (count) => {
      faceAlertCountRef.current.multiFace++;
      const alertCount = faceAlertCountRef.current.multiFace;
      logProctoringEvent("multiple_faces", alertCount >= 2 ? "critical" : "high", { faces: count, alertCount });
      if (alertCount >= 2) {
        setViolation("Interview terminated: Multiple faces detected repeatedly.");
        setTimeout(() => handleEndInterview(), 2000);
      } else {
        setViolation(`⚠ Warning: ${count} faces detected! Only you should be visible.`);
        setTimeout(() => setViolation(null), 4000);
      }
    },
    onFaceRestored: () => {
      setViolation(null);
    },
  });

  // ── Proctoring ──
  const { requestFullscreen, logEvent: logProctoringEvent } = useProctoring({
    interviewId,
    enabled: voiceState !== "connecting" && voiceState !== "completed",
    onViolation: (type, stats) => {
      const warnings: Record<string, string> = {
        tab_switch: stats.tabSwitches === 1
          ? "⚠ Warning: Tab switching detected! If you switch tabs again, the interview will be terminated."
          : "Interview terminated due to repeated tab switching.",
        fullscreen_exit: stats.fullscreenExits === 1
          ? "⚠ Warning: You exited fullscreen! If you exit again, the interview will be terminated."
          : "Interview terminated due to repeated fullscreen exit.",
        clipboard_attempt: "Copy/paste is not allowed during the interview",
        devtools_attempt: "Developer tools are not allowed during the interview",
        window_blur: "Please stay focused on the interview window",
        right_click: "Right-click is disabled during the interview",
      };
      setViolation(warnings[type] || "Proctoring violation detected");
      setTimeout(() => setViolation(null), 5000);
    },
    onAutoEnd: (reason) => {
      if (autoEndingRef.current) return;
      autoEndingRef.current = true;
      setViolation(reason);
      setTimeout(() => handleEndInterview(), 2000);
    },
  });

  const scrollToBottom = () => transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  useEffect(scrollToBottom, [transcript, currentSpeech]);

  // ── Timer ──
  useEffect(() => {
    if (voiceState !== "connecting" && voiceState !== "completed") {
      timerRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [voiceState]);

  // ── Preload browser voices - select a consistent female voice ──
  useEffect(() => {
    function loadVoices() {
      const voices = speechSynthesis.getVoices();
      if (voices.length > 0 && !cachedVoiceRef.current) {
        // Priority order for consistent female voice
        const preferredVoices = [
          "Microsoft Zira",
          "Google US English Female",
          "Samantha",
          "Karen",
          "Victoria",
          "Moira",
          "Fiona",
        ];
        let selected: SpeechSynthesisVoice | null = null;
        
        // Try preferred voices first
        for (const name of preferredVoices) {
          const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
          if (match) { selected = match; break; }
        }
        
        // Fallback: any English female-sounding voice
        if (!selected) {
          selected = voices.find((v) => v.lang.startsWith("en") && /female|woman/i.test(v.name))
            || voices.find((v) => v.lang.startsWith("en-US"))
            || voices.find((v) => v.lang.startsWith("en"));
        }
        
        cachedVoiceRef.current = selected || voices[0];
        console.log("Selected TTS fallback voice:", cachedVoiceRef.current?.name);
      }
    }
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
    return () => { speechSynthesis.onvoiceschanged = null; };
  }, []);

  // ── Start interview + webcam on mount ──
  useEffect(() => {
    initWebcam();
    startInterview();
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cleanup = useCallback(() => {
    deepgramSocketRef.current?.close();
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close();
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    cancelAnimationFrame(animFrameRef.current);
  }, []);

  // ── Webcam ──
  async function initWebcam() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      setError("Camera/microphone access denied. Please allow access and reload.");
    }
  }

  // ── 1. Start interview ──
  async function startInterview() {
    try {
      setVoiceState("connecting");
      const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-interview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", session_token: sessionToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start");

      setQuestionInfo({ current: data.question_index + 1, total: data.total_questions });
      addTranscript("interviewer", data.message);
      logProctoringEvent("interview_started", "info", { question_count: data.total_questions });

      // Start recording and periodic snapshots
      if (mediaStreamRef.current) {
        startRecording();
        if (videoRef.current) startPeriodicSnapshots(videoRef.current, 30000);
      }

      await speakText(data.message);
      await startListening();
    } catch (err: any) {
      setError(err.message);
    }
  }

  // ── 2. TTS ──
  async function speakText(text: string) {
    setVoiceState("ai_speaking");
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/voice-tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) { await fallbackSpeak(text); return; }
      const audioBlob = await res.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      await new Promise<void>((resolve) => {
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.onended = () => { URL.revokeObjectURL(audioUrl); resolve(); };
        audio.onerror = () => { URL.revokeObjectURL(audioUrl); resolve(); };
        audio.play().catch(() => resolve());
      });
    } catch { await fallbackSpeak(text); }
  }

  async function fallbackSpeak(text: string): Promise<void> {
    return new Promise((resolve) => {
      const clean = text.replace(/\*\*/g, "").replace(/\n/g, " ");
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 0.95;
      utterance.pitch = 1.1;
      // Always use the cached voice for consistency
      if (cachedVoiceRef.current) {
        utterance.voice = cachedVoiceRef.current;
      }
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      speechSynthesis.speak(utterance);
    });
  }

  // ── 3. Deepgram STT ──
  async function startListening() {
    setVoiceState("listening");
    setCurrentSpeech("");
    finalTranscriptRef.current = "";
    setHasSpeech(false);
    try {
      if (!mediaStreamRef.current) return;
      const audioStream = new MediaStream(mediaStreamRef.current.getAudioTracks());
      const dgSocket = new WebSocket(
        `wss://api.deepgram.com/v1/listen?model=nova-2&language=en&smart_format=true&interim_results=true&endpointing=5000&utterance_end_ms=4000`,
        ["token", DEEPGRAM_API_KEY]
      );
      deepgramSocketRef.current = dgSocket;
      dgSocket.onopen = () => {
        const recorder = new MediaRecorder(audioStream, { mimeType: "audio/webm;codecs=opus" });
        recorder.ondataavailable = (e) => {
          if (dgSocket.readyState === WebSocket.OPEN && e.data.size > 0) dgSocket.send(e.data);
        };
        recorder.start(100);
        (dgSocket as any)._recorder = recorder;
      };
      dgSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "Results" && data.channel?.alternatives?.[0]) {
          const text = data.channel.alternatives[0].transcript;
          if (text) {
            if (data.is_final) {
              finalTranscriptRef.current += (finalTranscriptRef.current ? " " : "") + text;
              setCurrentSpeech(finalTranscriptRef.current);
              setHasSpeech(true);
              resetSilenceTimer();
            } else {
              setCurrentSpeech(finalTranscriptRef.current + (finalTranscriptRef.current ? " " : "") + text);
            }
          }
        }
        if (data.type === "UtteranceEnd" && finalTranscriptRef.current.trim()) resetSilenceTimer();
      };
      dgSocket.onerror = (err) => console.error("Deepgram error:", err);
      dgSocket.onclose = () => {
        const rec = (dgSocket as any)._recorder as MediaRecorder | undefined;
        if (rec && rec.state !== "inactive") rec.stop();
      };
    } catch { setError("Microphone access failed."); }
  }

  function resetSilenceTimer() {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(() => {
      if (finalTranscriptRef.current.trim()) handleCandidateFinished();
    }, 8000);
  }

  // ── 4. Process response ──
  async function handleCandidateFinished() {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    const candidateText = finalTranscriptRef.current.trim();
    if (!candidateText) return;
    stopListening();
    setVoiceState("processing");
    addTranscript("candidate", candidateText);
    setCurrentSpeech("");
    finalTranscriptRef.current = "";
    setHasSpeech(false);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-interview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "respond", session_token: sessionToken, message: candidateText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setQuestionInfo({ current: data.question_index + 1, total: data.total_questions });
      addTranscript("interviewer", data.message);
      if (data.status === "completed") {
        setVoiceState("completed");
        await speakText(data.message);
        logProctoringEvent("interview_ended", "info");
        setTimeout(onComplete, 3000);
        return;
      }
      await speakText(data.message);
      await startListening();
    } catch (err: any) { setError(err.message); }
  }

  function stopListening() {
    const socket = deepgramSocketRef.current;
    if (socket) {
      const rec = (socket as any)._recorder as MediaRecorder | undefined;
      if (rec && rec.state !== "inactive") rec.stop();
      socket.close();
      deepgramSocketRef.current = null;
    }
    cancelAnimationFrame(animFrameRef.current);
  }

  function addTranscript(role: TranscriptEntry["role"], content: string) {
    setTranscript((prev) => [...prev, { role, content, timestamp: new Date().toISOString() }]);
  }

  function handleMuteToggle() {
    if (!mediaStreamRef.current) return;
    mediaStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = isMuted; });
    setIsMuted(!isMuted);
  }

  async function handleEndInterview() {
    stopListening();
    stopPeriodicSnapshots();
    const recordingPath = await stopRecording();
    setVoiceState("processing");

    // Calculate suspicion score based on violations
    const stats = faceAlertCountRef.current;
    const proctoringStats = {
      tab_switches: 0, fullscreen_exits: 0, face_not_detected: stats.noFace,
      multiple_faces: stats.multiFace, clipboard_attempts: 0, window_blurs: 0,
    };
    // Suspicion score: 0 = clean, 100 = highly suspicious
    const suspicionScore = Math.min(100,
      proctoringStats.tab_switches * 25 +
      proctoringStats.fullscreen_exits * 25 +
      proctoringStats.face_not_detected * 15 +
      proctoringStats.multiple_faces * 30 +
      proctoringStats.clipboard_attempts * 10 +
      proctoringStats.window_blurs * 5
    );
    const proctoringSummary = {
      suspicion_score: suspicionScore,
      recording_path: recordingPath,
      duration_seconds: elapsedSeconds,
      ...proctoringStats,
      calculated_at: new Date().toISOString(),
    };

    logProctoringEvent("interview_ended", "info", { recording_path: recordingPath, suspicion_score: suspicionScore });

    // Save proctoring score to interview record
    try {
      const { supabase } = await import("@/lib/supabase");
      await supabase.from("interviews").update({ proctoring_score: proctoringSummary }).eq("id", interviewId);
    } catch (err) { console.error("Failed to save proctoring score:", err); }

    try {
      await fetch(`${SUPABASE_URL}/functions/v1/ai-interview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end", session_token: sessionToken }),
      });
    } catch { /* ignore */ }
    setVoiceState("completed");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setTimeout(onComplete, 2000);
  }

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  // ── Error screen ──
  if (error) {
    return (
      <div className="min-h-screen bg-slate-700 flex items-center justify-center p-4">
        <div className="max-w-md text-center space-y-4">
          <div className="text-4xl">🎥</div>
          <h2 className="text-xl font-semibold text-white">Interview Error</h2>
          <p className="text-sm text-slate-300">{error}</p>
          <Button onClick={() => { setError(null); initWebcam(); startInterview(); }}>Retry</Button>
        </div>
      </div>
    );
  }

  // ── Main Layout (matching reference image) ──
  return (
    <div className="h-screen w-screen bg-slate-700 flex flex-col overflow-hidden select-none">
      {/* Violation banner */}
      {violation && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-6 py-2 rounded-lg shadow-lg text-sm font-medium animate-pulse">
          ⚠ {violation}
        </div>
      )}

      {/* Timer — top right */}
      <div className="absolute top-4 right-4 z-30">
        <div className="flex items-center gap-1.5 bg-slate-800/80 backdrop-blur-sm text-white text-sm font-mono px-3 py-1.5 rounded-lg">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          {formatTime(elapsedSeconds)}
        </div>
      </div>

      {/* Face detection indicator — top center */}
      {faceDetectionReady && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
            faceCount === 1 ? "bg-emerald-600/80 text-white" :
            faceCount === 0 ? "bg-amber-500/80 text-white" :
            "bg-red-500/80 text-white"
          }`}>
            <div className={`w-2 h-2 rounded-full ${
              faceCount === 1 ? "bg-emerald-300" : faceCount === 0 ? "bg-amber-200" : "bg-red-200"
            }`} />
            {faceCount === 1 ? "Face detected" : faceCount === 0 ? "No face" : `${faceCount} faces`}
          </div>
        </div>
      )}

      {/* Question counter — top left */}
      {questionInfo.total > 0 && (
        <div className="absolute top-4 left-4 z-30">
          <div className="bg-slate-800/80 backdrop-blur-sm text-white text-sm px-3 py-1.5 rounded-lg">
            Q {questionInfo.current} / {questionInfo.total}
          </div>
        </div>
      )}

      {/* Video panels — center */}
      <div className="flex-1 flex items-center justify-center gap-4 px-6 py-16">
        {/* Candidate webcam — left */}
        <div className="relative w-1/2 max-w-[520px] aspect-[4/3] bg-slate-900 rounded-2xl overflow-hidden shadow-xl">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover mirror"
            style={{ transform: "scaleX(-1)" }}
          />
          {/* Candidate name overlay */}
          <div className="absolute bottom-3 left-3 bg-black/50 backdrop-blur-sm text-white text-xs px-2 py-1 rounded">
            {candidateName}
          </div>
        </div>

        {/* AI Agent — right */}
        <div className="relative w-1/2 max-w-[520px] aspect-[4/3] bg-black rounded-2xl overflow-hidden shadow-xl border-2 border-transparent"
          style={{
            borderColor: voiceState === "ai_speaking" ? "rgba(168, 85, 247, 0.5)" : "transparent",
            boxShadow: voiceState === "ai_speaking" ? "0 0 30px rgba(168, 85, 247, 0.3)" : "none",
            transition: "all 0.3s ease",
          }}
        >
          <div className="w-full h-full flex flex-col items-center justify-center">
            <AIOrb state={voiceState} />
          </div>
          {/* Agent label */}
          <div className="absolute bottom-3 left-3 text-white text-xs">
            <span className="font-medium">Elena</span>
            <span className="text-slate-400 ml-1">(AI agent)</span>
          </div>
          {/* Speaking status */}
          <div className="absolute bottom-3 right-3 text-xs text-slate-400">
            {voiceState === "ai_speaking" && "Speaking..."}
            {voiceState === "listening" && "Listening..."}
            {voiceState === "processing" && "Thinking..."}
            {voiceState === "connecting" && "Connecting..."}
            {voiceState === "completed" && "Done"}
          </div>
        </div>
      </div>

      {/* Live speech preview */}
      {currentSpeech && voiceState === "listening" && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 max-w-lg">
          <div className="bg-slate-800/90 backdrop-blur-sm border border-slate-600 rounded-xl px-4 py-2">
            <p className="text-sm text-slate-300 italic">"{currentSpeech}"</p>
          </div>
        </div>
      )}

      {/* Transcript panel */}
      {showTranscript && (
        <TranscriptPanel
          transcript={transcript}
          candidateName={candidateName}
          onClose={() => setShowTranscript(false)}
          transcriptEndRef={transcriptEndRef}
        />
      )}

      {/* Bottom toolbar */}
      <div className="h-16 bg-slate-800/80 backdrop-blur-sm border-t border-slate-600 flex items-center justify-between px-4">
        {/* Left controls */}
        <div className="flex items-center gap-2">
          <ToolbarButton
            active={!isMuted}
            icon={isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            onClick={handleMuteToggle}
            disabled={voiceState !== "listening"}
          />
          <button
            onClick={() => setShowTranscript(!showTranscript)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              showTranscript ? "bg-slate-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Interviewer transcript
          </button>
        </div>

        {/* Center — Done Speaking */}
        {voiceState === "listening" && hasSpeech && (
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            onClick={() => handleCandidateFinished()}
          >
            <Send className="h-3.5 w-3.5" /> Done Speaking
          </Button>
        )}

        {/* Right controls */}
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-rose-400/50 text-rose-300 hover:bg-rose-500/20">
            Troubleshoot issues
            <ChevronDown className="h-3 w-3" />
          </button>
          <Button
            variant="destructive"
            size="sm"
            className="gap-1.5"
            onClick={handleEndInterview}
            disabled={voiceState === "completed"}
          >
            <PhoneOff className="h-3.5 w-3.5" /> End interview
          </Button>
        </div>
      </div>
    </div>
  );
}

