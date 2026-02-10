import { useState, useMemo, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Share2, Pause, Play, MapPin, Clock, Briefcase, Loader2, Copy, Check, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useJob, useUpdateJob } from "@/hooks/use-jobs";
import { useCandidatesByStage, useMoveCandidate } from "@/hooks/use-pipeline";
import { useInterviews } from "@/hooks/use-interviews";
import { formatDistanceToNow } from "date-fns";
import type { Candidate } from "@/lib/types";
import CandidateSidePanel from "./CandidateSidePanel";
import SendInterviewInviteDialog from "@/components/recruiter/SendInterviewInviteDialog";
import PauseJobDialog from "@/components/recruiter/PauseJobDialog";
import { useTenant } from "@/contexts/TenantContext";

const EMP_LABELS: Record<string, string> = {
  full_time: "Full Time", part_time: "Part Time", contract: "Contract",
  internship: "Internship", freelance: "Freelance",
};

const EXP_LABELS: Record<string, string> = {
  entry: "Entry", mid: "Mid", senior: "Senior", lead: "Lead", executive: "Executive",
};

export default function RecruiterJobWorkspace() {
  const { id } = useParams();
  const { orgPath } = useTenant();
  const { data: job, isLoading: jobLoading } = useJob(id);
  const { data: pipelineData, isLoading: pipelineLoading } = useCandidatesByStage(id);
  const moveCandidate = useMoveCandidate();
  const updateJob = useUpdateJob();
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [copied, setCopied] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [showPauseDialog, setShowPauseDialog] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: existingInterviews } = useInterviews({ jobId: id });

  // Auto-open pause dialog when navigated with ?pause=1
  useEffect(() => {
    if (searchParams.get("pause") === "1" && job?.status === "open" && !pipelineLoading) {
      setShowPauseDialog(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, job?.status, pipelineLoading]);

  const isLoading = jobLoading || pipelineLoading;
  const stages = pipelineData?.stages ?? [];
  const candidatesByStage = pipelineData?.candidatesByStage ?? {};

  // Find AI Interview stage and candidates without existing interviews
  const aiInterviewStage = stages.find((s) => s.stage_type === "ai_interview");
  const aiStageCandidates = aiInterviewStage ? (candidatesByStage[aiInterviewStage.id] ?? []) : [];
  const interviewedCandidateIds = new Set((existingInterviews ?? []).map((i) => i.candidate?.id).filter(Boolean));
  const uninvitedCandidates = useMemo(() => {
    return aiStageCandidates.filter((c) => !interviewedCandidateIds.has(c.id));
  }, [aiStageCandidates, interviewedCandidateIds]);

  const applyUrl = job?.public_token
    ? `${window.location.origin}/apply/${job.public_token}`
    : null;

  const handleCopyLink = () => {
    if (!applyUrl) return;
    navigator.clipboard.writeText(applyUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const appliedStage = stages.find((s) => s.stage_type === "apply");
  const appliedCount = appliedStage ? (candidatesByStage[appliedStage.id] ?? []).length : 0;

  const handleTogglePause = async () => {
    if (!job) return;
    if (job.status === "open") {
      setShowPauseDialog(true);
      return;
    }
    await updateJob.mutateAsync({
      id: job.id,
      status: "open",
      published_at: new Date().toISOString(),
    });
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center">
        <p className="text-muted-foreground">Job not found</p>
        <Link to={orgPath("/r/jobs")} className="mt-2 text-sm underline">Back to Jobs</Link>
      </div>
    );
  }

  return (
    <div className="-m-6 flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Job Header */}
      <div className="border-b border-border bg-background px-6 py-4">
        <div className="flex items-start justify-between">
          <div>
            <Link to={orgPath("/r/jobs")} className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3 w-3" />
              Back to Jobs
            </Link>
            <h1 className="text-xl font-semibold tracking-tight">{job.title}</h1>
            <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
              {job.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {job.location}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {EXP_LABELS[job.experience_level] || job.experience_level}
              </span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3 w-3" /> {EMP_LABELS[job.employment_type] || job.employment_type}
              </span>
              <span className={cn(
                "px-2 py-0.5 text-xs font-medium",
                job.status === "open" && "bg-emerald-500/10 text-emerald-600",
                job.status === "draft" && "bg-muted text-muted-foreground",
                job.status === "paused" && "bg-amber-500/10 text-amber-600",
              )}>
                {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="gap-1.5"
              disabled={uninvitedCandidates.length === 0}
              onClick={() => setShowInviteDialog(true)}
            >
              <Send className="h-3.5 w-3.5" />
              Send Interview Invites
              {uninvitedCandidates.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-background text-foreground font-bold">
                  {uninvitedCandidates.length}
                </span>
              )}
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowShareDialog(true)}>
              <Share2 className="h-3.5 w-3.5" />
              Share Apply Link
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleTogglePause}>
              {job.status === "open" ? (
                <><Pause className="h-3.5 w-3.5" /> Pause</>
              ) : (
                <><Play className="h-3.5 w-3.5" /> Resume</>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Pipeline Board */}
      <div className="flex flex-1 overflow-hidden">
        <div className={cn(
          "flex-1 overflow-x-auto p-6 transition-all",
          selectedCandidate && "pr-0"
        )}>
          {stages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              No pipeline stages configured for this job.
            </div>
          ) : (
            <div className="flex h-full gap-4">
              {stages.map((stage) => {
                const stageCandidates = candidatesByStage[stage.id] ?? [];
                return (
                  <div key={stage.id} className="flex w-64 flex-shrink-0 flex-col">
                    <div className="mb-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium">{stage.name}</h3>
                        <span className="text-sm text-muted-foreground">{stageCandidates.length}{stage.max_candidates ? `/${stage.max_candidates}` : ""}</span>
                      </div>
                      {stage.max_candidates && (
                        <div className="mt-1 h-1 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              stageCandidates.length >= stage.max_candidates ? "bg-amber-500" : "bg-foreground/30"
                            )}
                            style={{ width: `${Math.min(100, (stageCandidates.length / stage.max_candidates) * 100)}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-2 overflow-y-auto">
                      {stageCandidates.map((candidate) => {
                        const rd = candidate.resume_data as { years_experience?: string } | null;
                        return (
                          <button
                            key={candidate.id}
                            onClick={() => setSelectedCandidate(candidate)}
                            className={cn(
                              "w-full border border-border bg-card p-3 text-left transition-colors hover:bg-accent/50 rounded",
                              selectedCandidate?.id === candidate.id && "border-foreground bg-accent"
                            )}
                          >
                            <div className="font-medium text-sm">{candidate.first_name} {candidate.last_name}</div>
                            {rd?.years_experience && (
                              <div className="mt-0.5 text-sm text-muted-foreground">{rd.years_experience} yrs</div>
                            )}
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                              {candidate.overall_score !== null ? (
                                <span>Score {candidate.overall_score}</span>
                              ) : <span />}
                              <span>{formatDistanceToNow(new Date(candidate.applied_at), { addSuffix: true })}</span>
                            </div>
                          </button>
                        );
                      })}
                      {stageCandidates.length === 0 && (
                        <div className="flex h-20 items-center justify-center border border-dashed border-border text-xs text-muted-foreground">
                          No candidates
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedCandidate && (
          <CandidateSidePanel
            candidate={selectedCandidate}
            stages={stages}
            jobId={id!}
            jobTitle={job?.title}
            onClose={() => setSelectedCandidate(null)}
            onMove={async (toStageId) => {
              await moveCandidate.mutateAsync({
                candidateId: selectedCandidate.id,
                fromStageId: selectedCandidate.current_stage_id,
                toStageId,
                jobId: id!,
              });
              setSelectedCandidate(null);
            }}
          />
        )}
      </div>

      {/* Share Apply Link Dialog */}
      {showShareDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50" onClick={() => setShowShareDialog(false)} />
          <div className="relative z-50 w-full max-w-md border border-border bg-background shadow-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Share Apply Link</h2>
              <button onClick={() => setShowShareDialog(false)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>

            {applyUrl ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Share this link with candidates so they can apply for <strong>{job.title}</strong>.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={applyUrl}
                    className="flex-1 border border-border bg-muted px-3 py-2 text-sm select-all"
                    onFocus={(e) => e.target.select()}
                  />
                  <Button size="sm" className="gap-1.5 flex-shrink-0" onClick={handleCopyLink}>
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <a
                    href={applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-muted-foreground hover:text-foreground underline"
                  >
                    Open in new tab →
                  </a>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                This job doesn't have a public apply link yet. Publish the job first to generate one.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Send Interview Invites Dialog */}
      {showInviteDialog && job && (
        <SendInterviewInviteDialog
          candidates={uninvitedCandidates.map((c) => ({
            id: c.id,
            first_name: c.first_name,
            last_name: c.last_name,
            email: c.email,
          }))}
          jobId={id!}
          jobTitle={job.title}
          onClose={() => setShowInviteDialog(false)}
        />
      )}

      {/* Pause & Auto-Filter Dialog */}
      {showPauseDialog && job && (
        <PauseJobDialog
          jobId={job.id}
          jobTitle={job.title}
          stages={stages}
          appliedCount={appliedCount}
          onClose={() => setShowPauseDialog(false)}
        />
      )}
    </div>
  );
}

