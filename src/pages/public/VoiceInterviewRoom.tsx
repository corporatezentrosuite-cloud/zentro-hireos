import { useState, useEffect, useRef, useCallback } from "react";
import { Mic, MicOff, PhoneOff, Loader2, Volume2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://gqpzkprkjjxtlmzfwsot.supabase.co";
const DEEPGRAM_API_KEY = "7f724751845efb57e2269b85d4df764cb7d2424b";

interface TranscriptEntry {
  role: "interviewer" | "candidate" | "system";
  content: string;
  timestamp: string;
}

interface VoiceInterviewRoomProps {
  sessionToken: string;
  candidateName: string;
  jobTitle: string;
  onComplete: () => void;
}

type VoiceState = "connecting" | "ai_speaking" | "listening" | "processing" | "completed";

export default function VoiceInterviewRoom({
  sessionToken,
  candidateName,
  jobTitle,
  onComplete,
}: VoiceInterviewRoomProps) {
  const [voiceState, setVoiceState] = useState<VoiceState>("connecting");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [currentSpeech, setCurrentSpeech] = useState("");
  const [questionInfo, setQuestionInfo] = useState({ current: 0, total: 0 });
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [hasSpeech, setHasSpeech] = useState(false);

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const deepgramSocketRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const finalTranscriptRef = useRef("");
  const animFrameRef = useRef<number>(0);
  const cachedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  const scrollToBottom = () => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [transcript, currentSpeech]);

  // Preload browser voices on mount (they load async in most browsers)
  useEffect(() => {
    function loadVoices() {
      const voices = speechSynthesis.getVoices();
      if (voices.length > 0) {
        const female = voices.find((v) =>
          /zira|samantha|karen|victoria|google.*female|microsoft.*zira|female/i.test(v.name)
        ) || voices.find((v) => v.lang.startsWith("en") && /woman|girl|female/i.test(v.name))
          || voices.find((v) => v.lang.startsWith("en-"));
        cachedVoiceRef.current = female || null;
      }
    }
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
    return () => { speechSynthesis.onvoiceschanged = null; };
  }, []);

  // Start the interview on mount
  useEffect(() => {
    startInterview();
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cleanup = useCallback(() => {
    deepgramSocketRef.current?.close();
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close();
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    cancelAnimationFrame(animFrameRef.current);
  }, []);

  // ── 1. Start interview via ai-interview Edge Function ──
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

      // Speak the intro + first question
      await speakText(data.message);
      // After speaking, start listening
      await startListening();
    } catch (err: any) {
      setError(err.message);
    }
  }

  // ── 2. ElevenLabs TTS via voice-tts Edge Function ──
  async function speakText(text: string) {
    setVoiceState("ai_speaking");
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/voice-tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!res.ok) {
        console.error("TTS failed, falling back to browser speech");
        await fallbackSpeak(text);
        return;
      }

      const audioBlob = await res.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      await new Promise<void>((resolve) => {
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          resolve();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(audioUrl);
          resolve();
        };
        audio.play().catch(() => resolve());
      });
    } catch {
      await fallbackSpeak(text);
    }
  }

  async function fallbackSpeak(text: string): Promise<void> {
    return new Promise((resolve) => {
      const clean = text.replace(/\*\*/g, "").replace(/\n/g, " ");
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 0.95;
      utterance.pitch = 1.1;
      // Use preloaded female voice
      if (cachedVoiceRef.current) {
        utterance.voice = cachedVoiceRef.current;
      } else {
        // Last-resort: try loading voices now
        const voices = speechSynthesis.getVoices();
        const female = voices.find((v) =>
          /zira|samantha|karen|victoria|google.*female|female/i.test(v.name)
        ) || voices.find((v) => v.lang.startsWith("en-"));
        if (female) {
          utterance.voice = female;
          cachedVoiceRef.current = female;
        }
      }
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      speechSynthesis.speak(utterance);
    });
  }

  // ── 3. Deepgram WebSocket STT ──
  async function startListening() {
    setVoiceState("listening");
    setCurrentSpeech("");
    finalTranscriptRef.current = "";
    setHasSpeech(false);

    try {
      // Get microphone access
      if (!mediaStreamRef.current) {
        mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 },
        });
      }

      // Set up audio level monitoring
      setupAudioAnalyser();

      // Connect to Deepgram
      const dgSocket = new WebSocket(
        `wss://api.deepgram.com/v1/listen?model=nova-2&language=en&smart_format=true&interim_results=true&endpointing=5000&utterance_end_ms=4000`,
        ["token", DEEPGRAM_API_KEY]
      );

      deepgramSocketRef.current = dgSocket;

      dgSocket.onopen = () => {
        // Start sending audio data
        const mediaRecorder = new MediaRecorder(mediaStreamRef.current!, {
          mimeType: "audio/webm;codecs=opus",
        });
        mediaRecorder.ondataavailable = (e) => {
          if (dgSocket.readyState === WebSocket.OPEN && e.data.size > 0) {
            dgSocket.send(e.data);
          }
        };
        mediaRecorder.start(100); // Send chunks every 100ms

        // Store recorder ref for cleanup
        (dgSocket as any)._recorder = mediaRecorder;
      };

      dgSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "Results" && data.channel?.alternatives?.[0]) {
          const alt = data.channel.alternatives[0];
          const text = alt.transcript;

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

        // Deepgram utterance end — only reset the silence timer, don't auto-submit
        if (data.type === "UtteranceEnd" && finalTranscriptRef.current.trim()) {
          resetSilenceTimer();
        }
      };

      dgSocket.onerror = (err) => {
        console.error("Deepgram error:", err);
      };

      dgSocket.onclose = () => {
        const recorder = (dgSocket as any)._recorder as MediaRecorder | undefined;
        if (recorder && recorder.state !== "inactive") recorder.stop();
      };
    } catch (err: any) {
      setError("Microphone access denied. Please allow microphone access.");
    }
  }

  function setupAudioAnalyser() {
    if (!mediaStreamRef.current) return;
    const ctx = new AudioContext();
    audioContextRef.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyserRef.current = analyser;
    const source = ctx.createMediaStreamSource(mediaStreamRef.current);
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const updateLevel = () => {
      analyser.getByteFrequencyData(dataArray);
      const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
      setAudioLevel(avg / 255);
      animFrameRef.current = requestAnimationFrame(updateLevel);
    };
    updateLevel();
  }

  function resetSilenceTimer() {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    silenceTimerRef.current = setTimeout(() => {
      if (finalTranscriptRef.current.trim()) {
        handleCandidateFinished();
      }
    }, 8000); // 8 seconds of silence = done speaking (gives candidate time to think)
  }

  // ── 4. Process candidate response ──
  async function handleCandidateFinished() {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    const candidateText = finalTranscriptRef.current.trim();
    if (!candidateText) return;

    // Stop listening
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
        body: JSON.stringify({
          action: "respond",
          session_token: sessionToken,
          message: candidateText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to get response");

      setQuestionInfo({ current: data.question_index + 1, total: data.total_questions });
      addTranscript("interviewer", data.message);

      if (data.status === "completed") {
        setVoiceState("completed");
        await speakText(data.message);
        setTimeout(onComplete, 3000);
        return;
      }

      // Speak AI response, then resume listening
      await speakText(data.message);
      await startListening();
    } catch (err: any) {
      setError(err.message);
    }
  }

  function stopListening() {
    const socket = deepgramSocketRef.current;
    if (socket) {
      const recorder = (socket as any)._recorder as MediaRecorder | undefined;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      socket.close();
      deepgramSocketRef.current = null;
    }
    cancelAnimationFrame(animFrameRef.current);
  }

  function addTranscript(role: TranscriptEntry["role"], content: string) {
    setTranscript((prev) => [...prev, { role, content, timestamp: new Date().toISOString() }]);
  }

  function handleMuteToggle() {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = isMuted; // toggle
      });
      setIsMuted(!isMuted);
    }
  }

  async function handleEndInterview() {
    stopListening();
    setVoiceState("processing");
    try {
      await fetch(`${SUPABASE_URL}/functions/v1/ai-interview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end", session_token: sessionToken }),
      });
    } catch { /* ignore */ }
    setVoiceState("completed");
    setTimeout(onComplete, 2000);
  }

  // ── Render ──
  const stateLabels: Record<VoiceState, string> = {
    connecting: "Starting interview...",
    ai_speaking: "AI Interviewer is speaking...",
    listening: "Listening to you...",
    processing: "Processing your response...",
    completed: "Interview complete!",
  };

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
        <div className="max-w-md text-center space-y-4">
          <div className="text-4xl">🎤</div>
          <h2 className="text-xl font-semibold text-foreground">Voice Interview Error</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={() => { setError(null); startInterview(); }}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col">
      {/* Header */}
      <div className="border-b border-border bg-background/80 backdrop-blur-sm px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Voice Interview</h1>
            <p className="text-sm text-muted-foreground">{jobTitle}</p>
          </div>
          <div className="flex items-center gap-3">
            {questionInfo.total > 0 && (
              <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                Q {questionInfo.current} / {questionInfo.total}
              </span>
            )}
            <Button variant="destructive" size="sm" onClick={handleEndInterview} disabled={voiceState === "completed"}>
              <PhoneOff className="h-4 w-4 mr-1" /> End
            </Button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full px-4 py-6 gap-6">
        {/* Voice visualizer */}
        <div className="flex flex-col items-center gap-4 py-8">
          <VoiceOrb state={voiceState} audioLevel={audioLevel} />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">
            {stateLabels[voiceState]}
          </p>
        </div>

        {/* Live speech preview */}
        {currentSpeech && voiceState === "listening" && (
          <div className="bg-muted/50 border border-border rounded-xl px-4 py-3 mx-auto max-w-lg">
            <p className="text-sm text-muted-foreground italic">"{currentSpeech}"</p>
          </div>
        )}

        {/* Transcript */}
        <div className="flex-1 overflow-y-auto space-y-3 max-h-[40vh]">
          {transcript.map((entry, i) => (
            <div key={i} className={`flex ${entry.role === "candidate" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                entry.role === "interviewer"
                  ? "bg-muted text-foreground"
                  : "bg-foreground text-background"
              }`}>
                <div className="flex items-center gap-2 mb-1">
                  {entry.role === "interviewer" && <Volume2 className="h-3 w-3 text-muted-foreground" />}
                  <span className="text-xs font-medium opacity-70">
                    {entry.role === "interviewer" ? "AI Interviewer" : candidateName}
                  </span>
                </div>
                <p className="leading-relaxed whitespace-pre-wrap">{entry.content.replace(/\*\*/g, "")}</p>
              </div>
            </div>
          ))}
          <div ref={transcriptEndRef} />
        </div>

        {/* Controls */}
        <div className="flex justify-center items-center gap-4 py-4">
          <Button
            variant={isMuted ? "destructive" : "outline"}
            size="lg"
            className="rounded-full h-14 w-14"
            onClick={handleMuteToggle}
            disabled={voiceState !== "listening"}
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </Button>
          {voiceState === "listening" && hasSpeech && (
            <Button
              size="lg"
              className="rounded-full px-6 h-14 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => handleCandidateFinished()}
            >
              <Send className="h-4 w-4" /> Done Speaking
            </Button>
          )}
          {voiceState === "listening" && !hasSpeech && (
            <p className="text-xs text-muted-foreground max-w-[200px] text-center">
              Take your time. Click "Done Speaking" when you've finished your answer.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Voice Orb Visualizer ──
function VoiceOrb({ state, audioLevel }: { state: VoiceState; audioLevel: number }) {
  const baseSize = 120;
  const pulse = state === "listening" ? audioLevel * 40 : 0;
  const size = baseSize + pulse;

  const colors: Record<VoiceState, string> = {
    connecting: "from-amber-400/30 to-amber-600/30",
    ai_speaking: "from-blue-400/40 to-indigo-600/40",
    listening: "from-emerald-400/40 to-green-600/40",
    processing: "from-purple-400/30 to-violet-600/30",
    completed: "from-emerald-400/30 to-emerald-600/30",
  };

  const ringColors: Record<VoiceState, string> = {
    connecting: "border-amber-400/40",
    ai_speaking: "border-blue-400/50",
    listening: "border-emerald-400/50",
    processing: "border-purple-400/40",
    completed: "border-emerald-400/40",
  };

  const iconMap: Record<VoiceState, React.ReactNode> = {
    connecting: <Loader2 className="h-8 w-8 text-amber-500 animate-spin" />,
    ai_speaking: <Volume2 className="h-8 w-8 text-blue-500 animate-pulse" />,
    listening: <Mic className="h-8 w-8 text-emerald-500" />,
    processing: <Loader2 className="h-8 w-8 text-purple-500 animate-spin" />,
    completed: <span className="text-3xl">✓</span>,
  };

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer ring */}
      <div
        className={`absolute rounded-full border-2 ${ringColors[state]} transition-all duration-200`}
        style={{ width: size + 30, height: size + 30 }}
      />
      {/* Inner orb */}
      <div
        className={`rounded-full bg-gradient-to-br ${colors[state]} flex items-center justify-center transition-all duration-200 shadow-lg`}
        style={{ width: size, height: size }}
      >
        {iconMap[state]}
      </div>
    </div>
  );
}
