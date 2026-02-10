import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Loader2, Check, Clock, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import type { Candidate, PipelineStage, Job, CandidatePipelineEntry } from "@/lib/types";

type StatusData = {
  candidate: Candidate;
  job: Pick<Job, "id" | "title"> & { organization: { name: string } };
  stages: PipelineStage[];
  history: CandidatePipelineEntry[];
};

function useStatusData(token: string | undefined) {
  return useQuery({
    queryKey: ["candidate-status", token],
    queryFn: async (): Promise<StatusData | null> => {
      if (!token) return null;

      const { data: candidate, error } = await supabase
        .from("candidates")
        .select("*, job:jobs(id, title, organization:organizations(name))")
        .eq("status_token", token)
        .single();

      if (error || !candidate) return null;

      const { data: stages } = await supabase
        .from("pipeline_stages")
        .select("*")
        .eq("job_id", candidate.job_id)
        .order("stage_order");

      const { data: history } = await supabase
        .from("candidate_pipeline")
        .select("*")
        .eq("candidate_id", candidate.id)
        .order("entered_at", { ascending: true });

      return {
        candidate: candidate as unknown as Candidate,
        job: (candidate as any).job as StatusData["job"],
        stages: (stages ?? []) as PipelineStage[],
        history: (history ?? []) as CandidatePipelineEntry[],
      };
    },
    enabled: !!token,
    refetchInterval: 30000,
  });
}

export default function CandidateStatusPage() {
  const { token } = useParams();
  const { data, isLoading, error } = useStatusData(token);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <h1 className="text-page-title text-foreground mb-3">Application not found</h1>
          <p className="text-body text-muted-foreground mb-6">
            This status link may be invalid or expired.
          </p>
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground underline">
            Go home
          </Link>
        </div>
      </div>
    );
  }

  const { candidate, job, stages, history } = data;

  const completedStageIds = new Set(history.map((h) => h.stage_id));
  const currentStageIndex = stages.findIndex((s) => s.id === candidate.current_stage_id);

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      <header className="bg-card border-b border-border">
        <div className="max-w-content mx-auto px-6 py-6">
          <p className="text-sm text-muted-foreground mb-1">{job.organization.name}</p>
          <h1 className="text-xl font-semibold text-foreground">{job.title}</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Application by {candidate.first_name} {candidate.last_name}
          </p>
        </div>
      </header>

      <main className="max-w-content mx-auto px-6 py-10">
        {/* Status badge */}
        <div className="mb-10">
          <span className={cn(
            "inline-block px-3 py-1 text-sm font-medium rounded-full",
            candidate.status === "applied" && "bg-blue-500/10 text-blue-600",
            candidate.status === "screening" && "bg-amber-500/10 text-amber-600",
            candidate.status === "interviewing" && "bg-purple-500/10 text-purple-600",
            candidate.status === "offered" && "bg-emerald-500/10 text-emerald-600",
            candidate.status === "hired" && "bg-emerald-500/10 text-emerald-600",
            candidate.status === "rejected" && "bg-red-500/10 text-red-600",
          )}>
            {candidate.status.charAt(0).toUpperCase() + candidate.status.slice(1)}
          </span>
          <p className="text-helper text-muted-foreground mt-2">
            Applied {formatDistanceToNow(new Date(candidate.applied_at), { addSuffix: true })}
          </p>
        </div>

        {/* Pipeline progress */}
        <section className="mb-10">
          <h2 className="text-section-title text-foreground mb-6">Application Progress</h2>
          <div className="space-y-0">
            {stages.filter(s => s.stage_type !== "rejected").map((stage, i) => {
              const isCompleted = i < currentStageIndex;
              const isCurrent = stage.id === candidate.current_stage_id;
              const isPending = i > currentStageIndex;

              const historyEntry = history.find((h) => h.stage_id === stage.id);

              return (
                <div key={stage.id} className="flex gap-4">
                  {/* Timeline line + dot */}
                  <div className="flex flex-col items-center">
                    <div className={cn(
                      "flex items-center justify-center w-8 h-8 rounded-full border-2 flex-shrink-0",
                      isCompleted && "bg-foreground border-foreground text-background",
                      isCurrent && "border-foreground bg-background text-foreground",
                      isPending && "border-border bg-background text-muted-foreground",
                    )}>
                      {isCompleted ? (
                        <Check className="h-4 w-4" />
                      ) : isCurrent ? (
                        <Clock className="h-4 w-4" />
                      ) : (
                        <Circle className="h-3 w-3" />
                      )}
                    </div>
                    {i < stages.filter(s => s.stage_type !== "rejected").length - 1 && (
                      <div className={cn(
                        "w-0.5 h-12",
                        isCompleted ? "bg-foreground" : "bg-border"
                      )} />
                    )}
                  </div>

                  {/* Content */}
                  <div className="pb-8">
                    <p className={cn(
                      "text-body font-medium",
                      isPending ? "text-muted-foreground" : "text-foreground"
                    )}>
                      {stage.name}
                    </p>
                    {historyEntry && (
                      <p className="text-helper text-muted-foreground mt-0.5">
                        {formatDistanceToNow(new Date(historyEntry.entered_at), { addSuffix: true })}
                      </p>
                    )}
                    {isCurrent && (
                      <p className="text-helper text-muted-foreground mt-0.5">In progress</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="border-t border-border pt-6">
          <p className="text-helper text-muted-foreground">
            This page updates automatically. Bookmark it to check back anytime.
          </p>
        </div>
      </main>
    </div>
  );
}
