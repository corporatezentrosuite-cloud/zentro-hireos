import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { useState } from "react";

export function ScoreGauge({ score, size = 120, label }: { score: number; size?: number; label: string }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 100) * circumference;
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} className="transform -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/30" />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth="8" strokeDasharray={circumference} strokeDashoffset={circumference - progress} strokeLinecap="round" className="transition-all duration-1000" />
      </svg>
      <div className="absolute flex flex-col items-center justify-center" style={{ width: size, height: size }}>
        <span className="text-3xl font-bold" style={{ color }}>{Math.round(score)}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
      <span className="text-sm font-medium text-muted-foreground mt-2">{label}</span>
    </div>
  );
}

export function SkillRadar({ skills }: { skills: Record<string, number> }) {
  const entries = Object.entries(skills);
  if (entries.length === 0) return null;

  const svgSize = 280;
  const center = svgSize / 2;
  const maxRadius = 90;
  const levels = [20, 40, 60, 80, 100];
  const angleStep = (2 * Math.PI) / entries.length;

  const getPoint = (value: number, i: number) => {
    const angle = i * angleStep - Math.PI / 2;
    const r = (value / 100) * maxRadius;
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) };
  };

  const points = entries.map(([_, value], i) => getPoint(value, i));
  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  const formatLabel = (key: string) => {
    const words = key.replace(/_/g, " ").split(" ");
    if (words.length <= 1) return [key.replace(/_/g, " ")];
    return [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")];
  };

  return (
    <svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`} className="mx-auto">
      {levels.map((level) => {
        const r = (level / 100) * maxRadius;
        const gridPoints = entries.map((_, i) => {
          const angle = i * angleStep - Math.PI / 2;
          return `${center + r * Math.cos(angle)},${center + r * Math.sin(angle)}`;
        }).join(" ");
        return <polygon key={level} points={gridPoints} fill="none" stroke="hsl(var(--border))" strokeWidth="1" opacity={0.4} />;
      })}
      {entries.map(([key], i) => {
        const angle = i * angleStep - Math.PI / 2;
        const x = center + maxRadius * Math.cos(angle);
        const y = center + maxRadius * Math.sin(angle);
        const labelR = maxRadius + 28;
        const lx = center + labelR * Math.cos(angle);
        const ly = center + labelR * Math.sin(angle);
        const lines = formatLabel(key);
        return (
          <g key={key}>
            <line x1={center} y1={center} x2={x} y2={y} stroke="hsl(var(--border))" strokeWidth="1" opacity={0.5} />
            {lines.map((line, li) => (
              <text key={li} x={lx} y={ly + (li - (lines.length - 1) / 2) * 13} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="500" fill="hsl(var(--muted-foreground))" className="capitalize">
                {line}
              </text>
            ))}
          </g>
        );
      })}
      <polygon points={polyPoints} fill="rgba(59, 130, 246, 0.15)" stroke="rgb(59, 130, 246)" strokeWidth="2" />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="4" fill="rgb(59, 130, 246)" stroke="white" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

export function StatCard({ icon: Icon, label, value, subValue, color }: { icon: any; label: string; value: string | number; subValue?: string; color?: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <div className={cn("text-2xl font-bold", color || "text-foreground")}>{value}</div>
      {subValue && <p className="text-xs text-muted-foreground mt-1">{subValue}</p>}
    </div>
  );
}

export function SuspicionMeter({ score }: { score: number }) {
  const segments = [
    { max: 25, color: "bg-emerald-500", label: "Low Risk" },
    { max: 50, color: "bg-amber-500", label: "Moderate" },
    { max: 75, color: "bg-orange-500", label: "High" },
    { max: 100, color: "bg-red-500", label: "Critical" },
  ];
  const currentSegment = segments.find((s) => score <= s.max) || segments[3];

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-sm font-medium">Suspicion Level</span>
        <span className={cn("text-lg font-bold", score >= 50 ? "text-red-500" : score >= 25 ? "text-amber-600" : "text-emerald-600")}>{score}/100</span>
      </div>
      <div className="h-3 bg-muted rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-500", currentSegment.color)} style={{ width: `${score}%` }} />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Low</span>
        <span>Moderate</span>
        <span>High</span>
        <span>Critical</span>
      </div>
      <p className={cn("text-sm font-medium text-center mt-2", score >= 50 ? "text-red-500" : score >= 25 ? "text-amber-600" : "text-emerald-600")}>{currentSegment.label}</p>
    </div>
  );
}

export function QuestionCard({ question, index, evaluation, transcript }: { question: any; index: number; evaluation: any; transcript: any[] }) {
  const [expanded, setExpanded] = useState(false);
  const qEval = evaluation?.detailed_report?.question_evaluations?.find((qe: any) => qe.question_index === index);
  const answers = transcript?.filter((t: any) => t.role === "candidate" && t.question_index === index) || [];
  const interviewerMsgs = transcript?.filter((t: any) => t.role === "interviewer" && t.question_index === index) || [];

  const score = qEval?.score || 0;
  const rtScore = qEval?.realtime_score;
  const starAnalysis = qEval?.star_analysis;
  const hasAnswer = qEval?.has_answer !== false && answers.length > 0;

  return (
    <div className={cn("border rounded-xl overflow-hidden", hasAnswer ? "border-border" : "border-red-300 bg-red-50/30 dark:bg-red-950/10")}>
      <div className="p-4 bg-card cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", question.category === "technical" ? "bg-blue-500/10 text-blue-600" : question.category === "behavioral" ? "bg-purple-500/10 text-purple-600" : "bg-amber-500/10 text-amber-600")}>
                {question.category}
              </span>
              <span className="text-xs text-muted-foreground">{question.difficulty}</span>
              {!hasAnswer && (
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-500/10 text-red-600 flex items-center gap-1">
                  <XCircle className="h-3 w-3" /> Not Answered
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-foreground">Q{index + 1}: {question.question_text}</p>
          </div>
          <div className="flex items-center gap-3">
            {hasAnswer && rtScore !== null && rtScore !== undefined && (
              <div className="text-center">
                <div className="text-lg font-bold text-blue-600">{rtScore}</div>
                <div className="text-xs text-muted-foreground">RT Score</div>
              </div>
            )}
            <div className="text-center">
              <div className={cn("text-lg font-bold", !hasAnswer ? "text-red-500" : score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-red-500")}>{score}</div>
              <div className="text-xs text-muted-foreground">{hasAnswer ? "LLM Score" : "No Answer"}</div>
            </div>
            <span className="text-muted-foreground">{expanded ? "▲" : "▼"}</span>
          </div>
        </div>

        {starAnalysis && question.category === "behavioral" && (
          <div className="flex items-center gap-2 mt-3">
            <span className="text-xs text-muted-foreground">STAR Analysis:</span>
            {["S", "T", "A", "R"].map((letter) => (
              <div key={letter} className={cn("flex items-center gap-1 text-xs px-2 py-0.5 rounded", starAnalysis[letter] ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground")}>
                {starAnalysis[letter] ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                {letter === "S" ? "Situation" : letter === "T" ? "Task" : letter === "A" ? "Action" : "Result"}
              </div>
            ))}
          </div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-border p-4 bg-muted/30 space-y-4">
          {qEval?.notes && (
            <div>
              <h5 className="text-xs font-semibold text-muted-foreground mb-1">AI Assessment</h5>
              <p className="text-sm text-foreground">{qEval.notes}</p>
            </div>
          )}

          <div>
            <h5 className="text-xs font-semibold text-muted-foreground mb-2">Conversation</h5>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {[...interviewerMsgs, ...answers].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()).map((msg, i) => (
                <div key={i} className={cn("text-sm p-2 rounded-lg", msg.role === "interviewer" ? "bg-blue-500/10 text-blue-900 dark:text-blue-100" : "bg-muted ml-4")}>
                  <span className="text-xs font-medium block mb-1">{msg.role === "interviewer" ? "AI Interviewer" : "Candidate"}</span>
                  <p className="whitespace-pre-wrap">{msg.content?.replace(/\*\*/g, "")}</p>
                </div>
              ))}
            </div>
          </div>

          {qEval?.follow_ups_used > 0 && (
            <p className="text-xs text-muted-foreground">{qEval.follow_ups_used} follow-up question{qEval.follow_ups_used > 1 ? "s" : ""} asked</p>
          )}
        </div>
      )}
    </div>
  );
}

export function ProctoringTimeline({ events }: { events: any[] }) {
  if (!events || events.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">No proctoring events recorded</p>;
  }

  const severityColors: Record<string, string> = {
    critical: "bg-red-500",
    high: "bg-amber-500",
    medium: "bg-yellow-500",
    low: "bg-blue-500",
    info: "bg-gray-400",
  };

  const eventIcons: Record<string, string> = {
    tab_switch: "🔄",
    fullscreen_exit: "⬜",
    face_not_detected: "👤",
    multiple_faces: "👥",
    clipboard_attempt: "📋",
    devtools_attempt: "🔧",
    window_blur: "🪟",
    interview_started: "▶️",
    interview_ended: "⏹️",
  };

  return (
    <div className="space-y-2 max-h-80 overflow-y-auto">
      {events.slice(0, 30).map((event, i) => (
        <div key={i} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50">
          <div className={cn("w-2 h-2 rounded-full mt-2", severityColors[event.severity] || "bg-gray-400")} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm">{eventIcons[event.event_type] || "📌"}</span>
              <span className="text-sm font-medium capitalize">{event.event_type?.replace(/_/g, " ")}</span>
              <span className={cn("text-xs px-1.5 py-0.5 rounded", event.severity === "critical" ? "bg-red-500/10 text-red-600" : event.severity === "high" ? "bg-amber-500/10 text-amber-600" : "bg-muted text-muted-foreground")}>
                {event.severity}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {new Date(event.created_at).toLocaleTimeString()}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
