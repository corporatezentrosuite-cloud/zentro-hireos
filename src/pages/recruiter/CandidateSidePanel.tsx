import { useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import type { Candidate } from "@/lib/types";
import { useCandidateInterview, useCandidateEvaluation } from "@/hooks/use-interviews";
import { InterviewTabContent, ResumeFilterEvaluation } from "./CandidateEvalPanels";
import type { FilterResult } from "./CandidateEvalPanels";
import { FileText, Shield, Target, ChevronRight } from "lucide-react";
import { useTenant } from "@/contexts/TenantContext";

type WorkspacePanelTab = "summary" | "interview" | "evaluation" | "timeline" | "notes";

export default function CandidateSidePanel({
  candidate,
  stages,
  jobId,
  jobTitle,
  onClose,
  onMove,
}: {
  candidate: Candidate;
  stages: { id: string; name: string }[];
  jobId: string;
  jobTitle?: string;
  onClose: () => void;
  onMove: (toStageId: string) => Promise<void>;
}) {
  const { orgPath } = useTenant();
  const [activeTab, setActiveTab] = useState<WorkspacePanelTab>("summary");
  const [moving, setMoving] = useState(false);
  const { data: interviewData } = useCandidateInterview(candidate.id);
  const { data: evalData } = useCandidateEvaluation(candidate.id);

  const handleMove = async (toStageId: string) => {
    setMoving(true);
    try { await onMove(toStageId); } finally { setMoving(false); }
  };

  const resumeData = candidate.resume_data as {
    current_title?: string;
    years_experience?: string;
    skills?: string[];
    current_employer?: string;
    experiences?: { company: string; title: string; duration: string }[];
    education?: { institution: string; degree: string; year: string }[];
    linkedin?: string;
    portfolio?: string;
  } | null;

  const filterResult = (candidate.metadata as {
    resume_filter?: FilterResult;
  } | null)?.resume_filter ?? null;

  const tabs: { id: WorkspacePanelTab; label: string }[] = [
    { id: "summary", label: "Summary" },
    { id: "interview", label: "Interview" },
    { id: "evaluation", label: "Evaluation" },
    { id: "timeline", label: "Timeline" },
    { id: "notes", label: "Notes" },
  ];

  return (
    <div className="w-96 flex-shrink-0 border-l border-border bg-background overflow-y-auto">
      {/* Header */}
      <div className="border-b border-border px-6 py-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">{candidate.first_name} {candidate.last_name}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {resumeData?.years_experience ? `${resumeData.years_experience} yrs experience` : candidate.source.replace("_", " ")}
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground mt-1">
            <span className="sr-only">Close</span>✕
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 px-3 py-3 text-sm text-center transition-colors",
              activeTab === tab.id
                ? "border-b-2 border-foreground text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="px-6 py-6 space-y-8">
        {activeTab === "summary" && (
          <>
            {/* Professional Info */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-4">Professional Info</h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="font-medium text-foreground">{candidate.first_name} {candidate.last_name}</dd>
                </div>
                {resumeData?.years_experience && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Experience</dt>
                    <dd className="font-medium text-foreground">{resumeData.years_experience} yrs</dd>
                  </div>
                )}
                {resumeData?.current_employer && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Current Employer</dt>
                    <dd className="font-medium text-foreground">{resumeData.current_employer}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Skills */}
            {resumeData?.skills && resumeData.skills.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-4">Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {resumeData.skills.map((skill) => (
                    <span key={skill} className="px-3 py-1 border border-border text-foreground text-sm rounded-md">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {resumeData?.education && resumeData.education.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-4">Education</h3>
                <div className="space-y-2">
                  {resumeData.education.map((edu, i) => (
                    <div key={i}>
                      <p className="text-sm font-medium text-foreground">{edu.degree}</p>
                      <p className="text-sm text-muted-foreground">{edu.institution}, {edu.year}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resume */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-4">Resume</h3>
              {candidate.resume_url ? (
                <a
                  href={candidate.resume_url.startsWith("http") ? candidate.resume_url : `https://gqpzkprkjjxtlmzfwsot.supabase.co/storage/v1/object/public/resumes/${candidate.resume_url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full border border-border rounded-lg p-4 text-center text-sm text-muted-foreground hover:bg-accent/50 transition-colors"
                >
                  View Resume PDF
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">No resume uploaded</p>
              )}
            </div>
          </>
        )}

        {activeTab === "interview" && (
          <InterviewTabContent interview={interviewData} />
        )}

        {activeTab === "evaluation" && (
          <>
            {evalData && (
              <div className="space-y-6">
                {/* Quick Score Overview */}
                <div className="bg-card border border-border rounded-xl p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold">AI Interview Score</h3>
                    <span className={cn(
                      "text-xs font-medium px-2 py-1 rounded",
                      evalData.recommendation === "strong_yes" || evalData.recommendation === "yes" ? "bg-emerald-500/10 text-emerald-600" :
                      evalData.recommendation === "maybe" ? "bg-amber-500/10 text-amber-600" :
                      "bg-red-500/10 text-red-500"
                    )}>
                      {evalData.recommendation?.replace("_", " ").toUpperCase()}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16">
                      <svg className="w-16 h-16 transform -rotate-90">
                        <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/30" />
                        <circle cx="32" cy="32" r="28" fill="none" stroke={evalData.overall_score >= 80 ? "#10b981" : evalData.overall_score >= 60 ? "#f59e0b" : "#ef4444"} strokeWidth="4" strokeDasharray={176} strokeDashoffset={176 - (evalData.overall_score / 100) * 176} strokeLinecap="round" />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-bold">{Math.round(evalData.overall_score)}</span>
                      </div>
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <Target className="h-3 w-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Confidence:</span>
                        <span className="font-medium">{Math.round(evalData.confidence)}%</span>
                      </div>
                      {evalData.detailed_report?.proctoring && (
                        <div className="flex items-center gap-2 text-xs">
                          <Shield className={cn("h-3 w-3", evalData.detailed_report.proctoring.suspicion_score >= 50 ? "text-red-500" : evalData.detailed_report.proctoring.suspicion_score >= 25 ? "text-amber-600" : "text-emerald-600")} />
                          <span className="text-muted-foreground">Suspicion:</span>
                          <span className={cn("font-medium", evalData.detailed_report.proctoring.suspicion_score >= 50 ? "text-red-500" : evalData.detailed_report.proctoring.suspicion_score >= 25 ? "text-amber-600" : "text-emerald-600")}>
                            {evalData.detailed_report.proctoring.suspicion_score}/100
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Summary */}
                {evalData.summary && (
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground mb-2">AI Summary</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3">{evalData.summary}</p>
                  </div>
                )}

                {/* Top Strengths & Weaknesses */}
                <div className="grid grid-cols-2 gap-3">
                  {evalData.strengths?.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-emerald-600 mb-2">Top Strength</h4>
                      <p className="text-xs text-muted-foreground">{evalData.strengths[0]}</p>
                    </div>
                  )}
                  {evalData.weaknesses?.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-red-500 mb-2">Area to Probe</h4>
                      <p className="text-xs text-muted-foreground">{evalData.weaknesses[0]}</p>
                    </div>
                  )}
                </div>

                {/* Detailed Report Button */}
                <Link
                  to={orgPath(`/r/candidates/${candidate.id}/report`)}
                  className="flex items-center justify-between w-full px-4 py-3 bg-foreground text-background rounded-lg hover:bg-foreground/90 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5" />
                    <div className="text-left">
                      <span className="text-sm font-medium block">View Detailed Report</span>
                      <span className="text-xs opacity-70">Full analysis, proctoring, transcript</span>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Link>

                <div className="border-b border-border" />
              </div>
            )}
            
            {filterResult && <ResumeFilterEvaluation filterResult={filterResult} />}
            
            {!evalData && !filterResult && (
              <div className="text-sm text-muted-foreground text-center py-12">
                No evaluation data yet
              </div>
            )}
          </>
        )}

        {activeTab === "timeline" && (
          <div className="space-y-6">
            <div className="text-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="font-medium">Applied</span>
                <span className="text-muted-foreground ml-auto">
                  {formatDistanceToNow(new Date(candidate.applied_at), { addSuffix: true })}
                </span>
              </div>
              <p className="text-muted-foreground ml-4">
                Applied via {candidate.source.replace("_", " ")}
              </p>
            </div>

            {/* Move to Stage */}
            <div className="pt-4 border-t border-border">
              <h3 className="text-sm font-semibold text-foreground mb-3">Move to Stage</h3>
              <div className="space-y-1">
                {stages.map((stage) => (
                  <button
                    key={stage.id}
                    disabled={stage.id === candidate.current_stage_id || moving}
                    onClick={() => handleMove(stage.id)}
                    className={cn(
                      "w-full px-3 py-2 text-left text-sm transition-colors rounded",
                      stage.id === candidate.current_stage_id
                        ? "bg-accent font-medium text-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                    )}
                  >
                    {stage.name}
                    {stage.id === candidate.current_stage_id && " (current)"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "notes" && (
          <div className="text-sm text-muted-foreground text-center py-12">
            No notes yet
          </div>
        )}
      </div>
    </div>
  );
}
