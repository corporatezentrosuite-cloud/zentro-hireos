import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ArrowLeft, Play, Pause, CheckCircle2, XCircle, AlertTriangle, Clock, Shield, MessageSquare, BarChart3, Target, Brain, FileText } from "lucide-react";
import { useRef, useState } from "react";
import { ScoreGauge, SkillRadar, StatCard, SuspicionMeter, QuestionCard, ProctoringTimeline } from "./CandidateReportComponents";

interface DetailedReportData {
  candidate: any;
  job: any;
  interview: any;
  evaluation: any;
}

function useDetailedReport(candidateId: string | undefined) {
  return useQuery({
    queryKey: ["detailed-report", candidateId],
    queryFn: async (): Promise<DetailedReportData | null> => {
      if (!candidateId) return null;

      const { data: candidate } = await supabase
        .from("candidates")
        .select("*")
        .eq("id", candidateId)
        .single();

      if (!candidate) return null;

      const { data: job } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", candidate.job_id)
        .single();

      const { data: interview } = await supabase
        .from("interviews")
        .select("*")
        .eq("candidate_id", candidateId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: evaluation } = await supabase
        .from("evaluations")
        .select("*")
        .eq("candidate_id", candidateId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      return { candidate, job, interview, evaluation };
    },
    enabled: !!candidateId,
  });
}

export default function CandidateDetailedReport() {
  const { candidateId } = useParams<{ candidateId: string }>();
  const navigate = useNavigate();
  const { data, isLoading, error } = useDetailedReport(candidateId);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-foreground" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-muted-foreground">Failed to load report</p>
        <button onClick={() => navigate(-1)} className="text-sm text-blue-600 hover:underline">Go back</button>
      </div>
    );
  }

  const { candidate, job, interview, evaluation } = data;
  const detailedReport = evaluation?.detailed_report || {};
  const proctoring = detailedReport.proctoring || {};
  const interviewStats = detailedReport.interview_stats || {};
  const questionSet = interview?.question_set || [];
  const transcript = interview?.transcript || [];
  const skillScores = evaluation?.skill_scores || {};
  
  // Calculate answer stats from question evaluations
  const questionEvals = detailedReport.question_evaluations || [];
  const answeredCount = interviewStats.answered ?? questionEvals.filter((qe: any) => qe.has_answer !== false).length;
  const unansweredCount = interviewStats.unanswered ?? questionEvals.filter((qe: any) => qe.has_answer === false).length;
  const answerRate = interviewStats.answer_rate ?? (questionSet.length > 0 ? Math.round((answeredCount / questionSet.length) * 100) : 0);

  const recColors: Record<string, string> = {
    strong_yes: "text-emerald-600 bg-emerald-500/10 border-emerald-500/30",
    yes: "text-green-600 bg-green-500/10 border-green-500/30",
    maybe: "text-amber-600 bg-amber-500/10 border-amber-500/30",
    no: "text-red-500 bg-red-500/10 border-red-500/30",
    strong_no: "text-red-700 bg-red-600/10 border-red-600/30",
  };

  const toggleVideo = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate(-1)} className="p-2 hover:bg-accent rounded-lg transition-colors">
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-xl font-semibold">{candidate.first_name} {candidate.last_name}</h1>
                <p className="text-sm text-muted-foreground">{job?.title || "Unknown Position"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {evaluation?.recommendation && (
                <span className={cn("px-4 py-2 rounded-lg border text-sm font-medium", recColors[evaluation.recommendation])}>
                  {evaluation.recommendation.replace("_", " ").toUpperCase()}
                </span>
              )}
              <button className="px-4 py-2 bg-foreground text-background rounded-lg text-sm font-medium hover:bg-foreground/90 transition-colors">
                Move to Human Interview
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Overview Cards */}
        <div className="grid grid-cols-5 gap-4">
          <StatCard icon={Target} label="Overall Score" value={evaluation?.overall_score || 0} subValue={`${evaluation?.confidence || 0}% confidence`} color={evaluation?.overall_score >= 80 ? "text-emerald-600" : evaluation?.overall_score >= 60 ? "text-amber-600" : "text-red-500"} />
          <StatCard icon={CheckCircle2} label="Answer Rate" value={`${answerRate}%`} subValue={`${answeredCount}/${questionSet.length} answered`} color={answerRate >= 80 ? "text-emerald-600" : answerRate >= 50 ? "text-amber-600" : "text-red-500"} />
          <StatCard icon={Shield} label="Suspicion Score" value={proctoring.suspicion_score || 0} subValue={proctoring.suspicion_score >= 50 ? "High Risk" : proctoring.suspicion_score >= 25 ? "Moderate" : "Low Risk"} color={proctoring.suspicion_score >= 50 ? "text-red-500" : proctoring.suspicion_score >= 25 ? "text-amber-600" : "text-emerald-600"} />
          <StatCard icon={MessageSquare} label="Questions Asked" value={questionSet.length} subValue={`${transcript.filter((t: any) => t.role === "candidate").length} responses`} />
          <StatCard icon={Clock} label="Interview Duration" value={interview?.started_at && interview?.completed_at ? `${Math.round((new Date(interview.completed_at).getTime() - new Date(interview.started_at).getTime()) / 60000)} min` : "N/A"} subValue={interview?.completed_at ? format(new Date(interview.completed_at), "MMM d, yyyy") : ""} />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-3 gap-6">
          {/* Left Column - Scores & Skills */}
          <div className="space-y-6">
            {/* Score Gauges */}
            <div className="bg-card border border-border rounded-xl p-6">
              <h3 className="text-sm font-semibold mb-6">Performance Overview</h3>
              <div className="flex justify-around">
                <div className="relative">
                  <ScoreGauge score={evaluation?.overall_score || 0} label="Overall" />
                </div>
                <div className="relative">
                  <ScoreGauge score={evaluation?.confidence || 0} size={100} label="Confidence" />
                </div>
              </div>
            </div>

            {/* Skill Radar */}
            {Object.keys(skillScores).length > 0 && (
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-sm font-semibold mb-4">Skill Analysis</h3>
                <div className="flex justify-center">
                  <SkillRadar skills={skillScores} />
                </div>
                <div className="mt-4 space-y-2">
                  {Object.entries(skillScores).map(([key, val]) => (
                    <div key={key} className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground w-28 capitalize">{key.replace(/_/g, " ")}</span>
                      <div className="flex-1 bg-muted rounded-full h-2">
                        <div className={cn("h-2 rounded-full", (val as number) >= 80 ? "bg-emerald-500" : (val as number) >= 60 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${val}%` }} />
                      </div>
                      <span className="text-xs font-medium w-8 text-right">{val as number}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Strengths & Weaknesses */}
            <div className="bg-card border border-border rounded-xl p-6">
              <h3 className="text-sm font-semibold mb-4">Key Insights</h3>
              <div className="space-y-4">
                {evaluation?.strengths?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-medium text-emerald-600 mb-2 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Strengths
                    </h4>
                    <ul className="space-y-1">
                      {evaluation.strengths.map((s: string, i: number) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-emerald-500 mt-1">•</span> {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {evaluation?.weaknesses?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-medium text-red-500 mb-2 flex items-center gap-1">
                      <XCircle className="h-3 w-3" /> Areas for Improvement
                    </h4>
                    <ul className="space-y-1">
                      {evaluation.weaknesses.map((w: string, i: number) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-red-400 mt-1">•</span> {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Middle Column - Questions & Transcript */}
          <div className="col-span-2 space-y-6">
            {/* Low Answer Rate Warning */}
            {answerRate < 50 && (
              <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-semibold text-red-700 dark:text-red-400">Low Answer Rate Warning</h4>
                    <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                      The candidate only answered {answeredCount} of {questionSet.length} questions ({answerRate}%). 
                      {unansweredCount > 0 && ` ${unansweredCount} question${unansweredCount > 1 ? 's were' : ' was'} left unanswered.`}
                      {" "}The overall score has been adjusted to reflect incomplete responses.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* AI Summary */}
            {evaluation?.summary && (
              <div className="bg-card border border-border rounded-xl p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Brain className="h-5 w-5 text-blue-600" />
                  <h3 className="text-sm font-semibold">AI Summary</h3>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{evaluation.summary}</p>
              </div>
            )}

            {/* Per-Question Breakdown */}
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-purple-600" />
                  <h3 className="text-sm font-semibold">Question-by-Question Analysis</h3>
                </div>
                <span className="text-xs text-muted-foreground">{questionSet.length} questions</span>
              </div>
              <div className="space-y-3">
                {questionSet.map((q: any, i: number) => (
                  <QuestionCard key={i} question={q} index={i} evaluation={evaluation} transcript={transcript} />
                ))}
              </div>
            </div>

            {/* Behavioral Signals */}
            {evaluation?.behavioral_signals?.length > 0 && (
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-sm font-semibold mb-4">Behavioral Signals</h3>
                <div className="grid grid-cols-2 gap-3">
                  {evaluation.behavioral_signals.map((s: any, i: number) => (
                    <div key={i} className={cn("p-3 rounded-lg border", s.sentiment === "positive" ? "bg-emerald-500/5 border-emerald-500/20" : s.sentiment === "negative" ? "bg-red-500/5 border-red-500/20" : "bg-muted/50 border-border")}>
                      <div className="flex items-center gap-2">
                        {s.sentiment === "positive" ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : s.sentiment === "negative" ? <AlertTriangle className="h-4 w-4 text-red-500" /> : <div className="h-4 w-4 rounded-full bg-muted-foreground/30" />}
                        <span className="text-sm">{s.signal}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Proctoring Section */}
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <Shield className="h-5 w-5 text-amber-600" />
            <h3 className="text-lg font-semibold">Proctoring Report</h3>
          </div>

          <div className="grid grid-cols-3 gap-6">
            {/* Suspicion Meter */}
            <div className="space-y-6">
              <SuspicionMeter score={proctoring.suspicion_score || 0} />

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Tab Switches", value: proctoring.stats?.tab_switches || 0, severity: 25 },
                  { label: "Fullscreen Exits", value: proctoring.stats?.fullscreen_exits || 0, severity: 20 },
                  { label: "Face Issues", value: proctoring.stats?.face_not_detected || 0, severity: 15 },
                  { label: "Multiple Faces", value: proctoring.stats?.multiple_faces || 0, severity: 30 },
                  { label: "Clipboard", value: proctoring.stats?.clipboard_attempts || 0, severity: 10 },
                  { label: "DevTools", value: proctoring.stats?.devtools_attempts || 0, severity: 35 },
                ].map((stat, i) => (
                  <div key={i} className="bg-muted/50 rounded-lg p-3 text-center">
                    <div className={cn("text-2xl font-bold", stat.value > 0 ? (stat.value * stat.severity >= 30 ? "text-red-500" : "text-amber-600") : "text-muted-foreground")}>{stat.value}</div>
                    <div className="text-xs text-muted-foreground">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Video Playback */}
            <div>
              <h4 className="text-sm font-semibold mb-3">Session Recording</h4>
              {proctoring.recording_url ? (
                <div className="relative rounded-lg overflow-hidden bg-black aspect-video">
                  <video ref={videoRef} src={proctoring.recording_url} className="w-full h-full object-cover" onEnded={() => setIsPlaying(false)} />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <button onClick={toggleVideo} className="p-4 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur transition-colors">
                      {isPlaying ? <Pause className="h-8 w-8 text-white" /> : <Play className="h-8 w-8 text-white" />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-40 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">No recording available</p>
                </div>
              )}
            </div>

            {/* Event Timeline */}
            <div>
              <h4 className="text-sm font-semibold mb-3">Event Timeline</h4>
              <div className="max-h-64 overflow-y-auto">
                <ProctoringTimeline events={proctoring.events || []} />
              </div>
            </div>
          </div>
        </div>

        {/* Full Transcript */}
        <div className="bg-card border border-border rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-semibold">Full Interview Transcript</h3>
            <span className="text-xs text-muted-foreground ml-auto">{transcript.filter((t: any) => t.role !== "system").length} messages</span>
          </div>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {transcript.filter((t: any) => t.role !== "system").map((msg: any, i: number) => (
              <div key={i} className={cn("p-4 rounded-lg", msg.role === "interviewer" ? "bg-blue-500/5 border border-blue-500/20" : "bg-muted/50 ml-8")}>
                <div className="flex items-center justify-between mb-2">
                  <span className={cn("text-xs font-semibold", msg.role === "interviewer" ? "text-blue-600" : "text-foreground")}>
                    {msg.role === "interviewer" ? "AI Interviewer" : "Candidate"}
                  </span>
                  <span className="text-xs text-muted-foreground">{msg.timestamp ? format(new Date(msg.timestamp), "HH:mm:ss") : ""}</span>
                </div>
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content?.replace(/\*\*/g, "")}</p>
                {msg.score && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Score:</span>
                    <span className={cn("text-xs font-medium px-1.5 py-0.5 rounded", msg.score >= 4 ? "bg-emerald-500/10 text-emerald-600" : msg.score >= 3 ? "bg-amber-500/10 text-amber-600" : "bg-red-500/10 text-red-500")}>{msg.score}/5</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Risk Indicators */}
        {evaluation?.risk_indicators?.length > 0 && (
          <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              <h3 className="text-lg font-semibold text-red-500">Risk Indicators</h3>
            </div>
            <ul className="space-y-2">
              {evaluation.risk_indicators.map((r: string, i: number) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <XCircle className="h-4 w-4 text-red-400 mt-0.5 flex-shrink-0" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
