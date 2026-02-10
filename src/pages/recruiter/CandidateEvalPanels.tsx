import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

export interface FilterResult {
  overall_score: number;
  passed: boolean;
  filtered_at: string;
  grades: Record<string, string>;
  recommendation: string;
  recommendation_reason: string;
  evaluation?: {
    quantitative?: {
      must_have_met?: { skill: string; met: boolean; evidence: string }[];
      good_to_have_met?: { skill: string; met: boolean; evidence: string }[];
      experience_years_match?: boolean;
    };
    qualitative?: {
      inferred_skills?: string[];
      project_quality?: string;
      ownership_initiative?: string;
      transferability?: string;
      summary?: string;
    };
    grades?: Record<string, string>;
    recommendation?: string;
    recommendation_reason?: string;
  };
}

export function InterviewTabContent({ interview }: { interview: any }) {
  if (!interview) {
    return <div className="text-sm text-muted-foreground text-center py-12">No interview data yet</div>;
  }

  const transcript = (interview.transcript as any[]) || [];
  const chatMessages = transcript.filter((t: any) => t.role === "interviewer" || t.role === "candidate");

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">Interview Status</h3>
        <div className="flex items-center gap-3">
          <span className={cn(
            "text-xs font-medium px-2.5 py-1 rounded-full",
            interview.status === "completed" ? "bg-emerald-500/10 text-emerald-600" :
            interview.status === "in_progress" ? "bg-blue-500/10 text-blue-600" :
            "bg-amber-500/10 text-amber-600"
          )}>
            {interview.status.replace("_", " ").toUpperCase()}
          </span>
          <span className="text-xs text-muted-foreground">{interview.interview_type} interview</span>
        </div>
        {interview.started_at && (
          <p className="text-xs text-muted-foreground mt-2">
            Started {formatDistanceToNow(new Date(interview.started_at), { addSuffix: true })}
          </p>
        )}
      </div>

      {chatMessages.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">
            Transcript ({chatMessages.length} messages)
          </h3>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {chatMessages.map((msg: any, i: number) => (
              <div key={i} className={cn("text-sm", msg.role === "candidate" ? "pl-4 border-l-2 border-foreground/20" : "")}>
                <span className={cn("text-xs font-medium", msg.role === "interviewer" ? "text-blue-600" : "text-foreground")}>
                  {msg.role === "interviewer" ? "AI Interviewer" : "Candidate"}
                </span>
                <p className="text-muted-foreground mt-0.5 leading-relaxed whitespace-pre-wrap text-xs">
                  {msg.content?.replace(/\*\*/g, "")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AIInterviewEvaluation({ evalData }: { evalData: any }) {
  const skillScores = evalData.skill_scores || {};
  const strengths = evalData.strengths || [];
  const weaknesses = evalData.weaknesses || [];
  const signals = evalData.behavioral_signals || [];
  const recColors: Record<string, string> = {
    strong_yes: "text-emerald-600 bg-emerald-500/10",
    yes: "text-green-600 bg-green-500/10",
    maybe: "text-amber-600 bg-amber-500/10",
    no: "text-red-500 bg-red-500/10",
    strong_no: "text-red-700 bg-red-500/10",
  };

  return (
    <div className="space-y-6 mb-8">
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">AI Interview Score</h3>
        <div className="flex items-center gap-4">
          <div className="text-3xl font-bold text-foreground">{Math.round(evalData.overall_score)}</div>
          <div className="flex-1">
            <div className="w-full bg-muted rounded-full h-2.5">
              <div className="h-2.5 rounded-full bg-foreground/70" style={{ width: `${evalData.overall_score}%` }} />
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <span className={cn("text-xs font-medium px-2 py-0.5 rounded", recColors[evalData.recommendation] || "text-muted-foreground bg-muted")}>
                {evalData.recommendation?.replace("_", " ").toUpperCase()}
              </span>
              <span className="text-xs text-muted-foreground">Confidence: {Math.round(evalData.confidence)}%</span>
            </div>
          </div>
        </div>
      </div>

      {Object.keys(skillScores).length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Skill Breakdown</h3>
          <div className="space-y-2">
            {Object.entries(skillScores).map(([key, val]) => (
              <div key={key} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-28 capitalize">{key.replace(/_/g, " ")}</span>
                <div className="flex-1 bg-muted rounded-full h-1.5">
                  <div className="h-1.5 rounded-full bg-foreground/60" style={{ width: `${val as number}%` }} />
                </div>
                <span className="text-xs font-medium text-foreground w-8 text-right">{val as number}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {evalData.summary && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-2">AI Summary</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{evalData.summary}</p>
        </div>
      )}

      {(strengths.length > 0 || weaknesses.length > 0) && (
        <div className="grid grid-cols-2 gap-4">
          {strengths.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-emerald-600 mb-2">Strengths</h4>
              <ul className="space-y-1">
                {strengths.map((s: string, i: number) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                    <span className="text-emerald-500 mt-0.5">+</span> {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {weaknesses.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-red-500 mb-2">Weaknesses</h4>
              <ul className="space-y-1">
                {weaknesses.map((w: string, i: number) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                    <span className="text-red-400 mt-0.5">-</span> {w}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {signals.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-2">Behavioral Signals</h3>
          <div className="space-y-1.5">
            {signals.map((s: any, i: number) => (
              <div key={i} className="flex items-start gap-2 text-xs">
                <span className={cn("mt-0.5", s.sentiment === "positive" ? "text-emerald-500" : s.sentiment === "negative" ? "text-red-400" : "text-muted-foreground")}>
                  {s.sentiment === "positive" ? "▲" : s.sentiment === "negative" ? "▼" : "●"}
                </span>
                <span className="text-muted-foreground">{s.signal}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border-b border-border" />
    </div>
  );
}

export function QuestionEvaluations({ questionEvals }: { questionEvals: any[] }) {
  if (!questionEvals || questionEvals.length === 0) return null;

  return (
    <div className="space-y-4 mb-8">
      <h3 className="text-sm font-semibold text-foreground">Per-Question Breakdown</h3>
      <div className="space-y-3">
        {questionEvals.map((qe: any, i: number) => (
          <div key={i} className="border border-border rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-foreground">Question {qe.question_index + 1}</span>
              <div className="flex items-center gap-2">
                {qe.realtime_score !== null && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600">
                    RT: {qe.realtime_score}
                  </span>
                )}
                <span className={cn(
                  "text-xs font-medium px-1.5 py-0.5 rounded",
                  qe.score >= 80 ? "bg-emerald-500/10 text-emerald-600" :
                  qe.score >= 60 ? "bg-amber-500/10 text-amber-600" :
                  "bg-red-500/10 text-red-500"
                )}>
                  {qe.score}/100
                </span>
              </div>
            </div>
            {qe.notes && <p className="text-xs text-muted-foreground">{qe.notes}</p>}
            {qe.star_analysis && (
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs text-muted-foreground">STAR:</span>
                {['S', 'T', 'A', 'R'].map((letter) => (
                  <span key={letter} className={cn(
                    "text-xs px-1 rounded",
                    qe.star_analysis[letter] ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"
                  )}>
                    {letter}
                  </span>
                ))}
              </div>
            )}
            {qe.follow_ups_used > 0 && (
              <span className="text-xs text-muted-foreground mt-1 block">
                {qe.follow_ups_used} follow-up{qe.follow_ups_used > 1 ? 's' : ''} used
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="border-b border-border" />
    </div>
  );
}

export function ProctoringReport({ proctoring }: { proctoring: any }) {
  if (!proctoring) return null;

  const { suspicion_score, stats, events, recording_url } = proctoring;
  const hasIssues = suspicion_score > 0;

  const severityColor = suspicion_score >= 50 ? "text-red-500 bg-red-500/10" :
    suspicion_score >= 25 ? "text-amber-600 bg-amber-500/10" :
    suspicion_score > 0 ? "text-yellow-600 bg-yellow-500/10" :
    "text-emerald-600 bg-emerald-500/10";

  const statItems = [
    { label: "Tab Switches", value: stats?.tab_switches || 0, severity: 25 },
    { label: "Fullscreen Exits", value: stats?.fullscreen_exits || 0, severity: 20 },
    { label: "Face Not Detected", value: stats?.face_not_detected || 0, severity: 15 },
    { label: "Multiple Faces", value: stats?.multiple_faces || 0, severity: 30 },
    { label: "Clipboard Attempts", value: stats?.clipboard_attempts || 0, severity: 10 },
    { label: "DevTools Attempts", value: stats?.devtools_attempts || 0, severity: 35 },
    { label: "Window Blurs", value: stats?.window_blurs || 0, severity: 5 },
  ];

  return (
    <div className="space-y-4 mb-8">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Proctoring Report</h3>
        <div className={cn("text-xs font-medium px-2 py-1 rounded", severityColor)}>
          Suspicion: {suspicion_score}/100
        </div>
      </div>

      {hasIssues ? (
        <div className="grid grid-cols-2 gap-2">
          {statItems.filter(s => s.value > 0).map((stat, i) => (
            <div key={i} className="border border-border rounded-lg p-2">
              <div className="text-xs text-muted-foreground">{stat.label}</div>
              <div className={cn(
                "text-lg font-bold",
                stat.value * stat.severity >= 30 ? "text-red-500" :
                stat.value * stat.severity >= 15 ? "text-amber-600" : "text-foreground"
              )}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-sm text-emerald-600 bg-emerald-500/10 rounded-lg p-3 text-center">
          No proctoring violations detected
        </div>
      )}

      {recording_url && (
        <div>
          <h4 className="text-xs font-semibold text-foreground mb-2">Session Recording</h4>
          <video
            src={recording_url}
            controls
            className="w-full rounded-lg border border-border"
            style={{ maxHeight: '200px' }}
          />
        </div>
      )}

      {events && events.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            View {events.length} proctoring events
          </summary>
          <div className="mt-2 max-h-40 overflow-y-auto space-y-1">
            {events.map((evt: any, i: number) => (
              <div key={i} className={cn(
                "flex items-center justify-between p-1.5 rounded",
                evt.severity === 'critical' ? "bg-red-500/10" :
                evt.severity === 'high' ? "bg-amber-500/10" : "bg-muted"
              )}>
                <span className="capitalize">{evt.event_type.replace(/_/g, ' ')}</span>
                <span className="text-muted-foreground">
                  {new Date(evt.created_at).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </details>
      )}

      <div className="border-b border-border" />
    </div>
  );
}

export function ResumeFilterEvaluation({ filterResult }: { filterResult: FilterResult }) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold text-foreground mb-3">AI Resume Score</h3>
        <div className="flex items-center gap-4">
          <div className={cn("text-3xl font-bold", filterResult.passed ? "text-emerald-600" : "text-red-500")}>
            {filterResult.overall_score}
          </div>
          <div className="flex-1">
            <div className="w-full bg-muted rounded-full h-2.5">
              <div className={cn("h-2.5 rounded-full", filterResult.passed ? "bg-emerald-500" : "bg-red-400")} style={{ width: `${filterResult.overall_score}%` }} />
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <span className={cn("text-xs font-medium px-2 py-0.5 rounded", filterResult.passed ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-500")}>
                {filterResult.recommendation?.replace("_", " ").toUpperCase()}
              </span>
              <span className="text-xs text-muted-foreground">{filterResult.passed ? "Passed" : "Below threshold"}</span>
            </div>
          </div>
        </div>
      </div>

      {filterResult.grades && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Grades</h3>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(filterResult.grades).map(([key, grade]) => (
              <div key={key} className="border border-border rounded-lg p-2.5">
                <div className="text-xs text-muted-foreground capitalize">{key.replace(/_/g, " ")}</div>
                <div className={cn("text-lg font-bold mt-0.5", {
                  "text-emerald-600": grade === "A", "text-blue-600": grade === "B",
                  "text-amber-600": grade === "C", "text-orange-600": grade === "D", "text-red-500": grade === "E",
                })}>{grade}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {filterResult.evaluation?.quantitative?.must_have_met && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Must-Have Requirements</h3>
          <div className="space-y-2">
            {filterResult.evaluation.quantitative.must_have_met.map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm">
                <span className={cn("mt-0.5 flex-shrink-0", item.met ? "text-emerald-500" : "text-red-400")}>{item.met ? "✓" : "✗"}</span>
                <div>
                  <span className="font-medium">{item.skill}</span>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.evidence}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {filterResult.evaluation?.quantitative?.good_to_have_met && filterResult.evaluation.quantitative.good_to_have_met.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Good-to-Have</h3>
          <div className="space-y-2">
            {filterResult.evaluation.quantitative.good_to_have_met.map((item, i) => (
              <div key={i} className="flex items-start gap-2 text-sm">
                <span className={cn("mt-0.5 flex-shrink-0", item.met ? "text-emerald-500" : "text-muted-foreground")}>{item.met ? "✓" : "—"}</span>
                <div>
                  <span className="font-medium">{item.skill}</span>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.evidence}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {filterResult.evaluation?.qualitative?.summary && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">AI Summary</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{filterResult.evaluation.qualitative.summary}</p>
        </div>
      )}

      {filterResult.recommendation_reason && (
        <div className="border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground mb-2">Recommendation</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">{filterResult.recommendation_reason}</p>
        </div>
      )}
    </div>
  );
}
