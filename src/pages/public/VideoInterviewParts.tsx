import { Loader2 } from "lucide-react";
import { RefObject } from "react";

type VoiceState = "connecting" | "ai_speaking" | "listening" | "processing" | "completed";

interface TranscriptEntry {
  role: "interviewer" | "candidate" | "system";
  content: string;
  timestamp: string;
}

// ── Transcript Panel ──
export function TranscriptPanel({
  transcript, candidateName, onClose, transcriptEndRef,
}: {
  transcript: TranscriptEntry[];
  candidateName: string;
  onClose: () => void;
  transcriptEndRef: RefObject<HTMLDivElement>;
}) {
  return (
    <div className="absolute bottom-20 left-4 right-4 z-20 max-h-[40vh] bg-slate-900/95 backdrop-blur-sm rounded-xl border border-slate-600 overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-700 flex items-center justify-between">
        <span className="text-sm font-medium text-white">Interview Transcript</span>
        <button onClick={onClose} className="text-slate-400 hover:text-white text-xs">Close</button>
      </div>
      <div className="overflow-y-auto max-h-[35vh] p-4 space-y-3">
        {transcript.map((entry, i) => (
          <div key={i} className={`flex ${entry.role === "candidate" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
              entry.role === "interviewer" ? "bg-slate-800 text-slate-200" : "bg-indigo-600 text-white"
            }`}>
              <span className="text-xs font-medium opacity-60 block mb-1">
                {entry.role === "interviewer" ? "Elena (AI)" : candidateName}
              </span>
              <p className="leading-relaxed whitespace-pre-wrap">{entry.content.replace(/\*\*/g, "")}</p>
            </div>
          </div>
        ))}
        <div ref={transcriptEndRef} />
      </div>
    </div>
  );
}

// ── Toolbar Button ──
export function ToolbarButton({ active, icon, onClick, disabled }: {
  active: boolean; icon: React.ReactNode; onClick: () => void; disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
        active
          ? "bg-slate-600 text-white hover:bg-slate-500"
          : "bg-red-500/80 text-white hover:bg-red-500"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      {icon}
    </button>
  );
}

// ── AI Orb (gradient sphere matching reference) ──
export function AIOrb({ state }: { state: VoiceState }) {
  const isSpeaking = state === "ai_speaking";
  const isListening = state === "listening";
  const isProcessing = state === "processing";

  return (
    <div className="relative flex items-center justify-center">
      {/* Glow */}
      <div
        className="absolute rounded-full transition-all duration-500"
        style={{
          width: isSpeaking ? 180 : 140,
          height: isSpeaking ? 180 : 140,
          background: "radial-gradient(circle, rgba(168,85,247,0.15) 0%, transparent 70%)",
        }}
      />
      {/* Orb */}
      <div
        className="rounded-full transition-all duration-300"
        style={{
          width: isSpeaking ? 130 : isListening ? 110 : 100,
          height: isSpeaking ? 130 : isListening ? 110 : 100,
          background: "radial-gradient(circle at 40% 35%, #a78bfa 0%, #6366f1 30%, #4338ca 60%, #312e81 100%)",
          boxShadow: isSpeaking
            ? "0 0 60px rgba(139, 92, 246, 0.5), 0 0 120px rgba(99, 102, 241, 0.2)"
            : isListening
            ? "0 0 40px rgba(139, 92, 246, 0.3)"
            : "0 0 20px rgba(139, 92, 246, 0.2)",
          animation: isSpeaking ? "pulse 1.5s ease-in-out infinite" : isProcessing ? "pulse 2s ease-in-out infinite" : "none",
        }}
      />
      {/* Loading spinner for connecting/processing */}
      {(state === "connecting" || state === "processing") && (
        <Loader2 className="absolute h-8 w-8 text-purple-300 animate-spin" />
      )}
    </div>
  );
}
