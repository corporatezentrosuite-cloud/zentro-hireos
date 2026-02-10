import { useState } from "react";
import { Loader2, Filter, Users, MessageSquare, UserCheck, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useUpdateJob } from "@/hooks/use-jobs";
import { useQueryClient } from "@tanstack/react-query";
import type { PipelineStage } from "@/lib/types";

interface PauseJobDialogProps {
  jobId: string;
  jobTitle: string;
  stages: PipelineStage[];
  appliedCount: number;
  onClose: () => void;
}

const STAGE_ICONS: Record<string, { icon: typeof Filter; color: string }> = {
  resume_filter: { icon: Filter, color: "text-blue-500" },
  ai_interview: { icon: MessageSquare, color: "text-violet-500" },
  human_interview: { icon: UserCheck, color: "text-emerald-500" },
};

export default function PauseJobDialog({
  jobId,
  jobTitle,
  stages,
  appliedCount,
  onClose,
}: PauseJobDialogProps) {
  const { toast } = useToast();
  const updateJob = useUpdateJob();
  const queryClient = useQueryClient();
  const [isProcessing, setIsProcessing] = useState(false);
  const [editableQuotas, setEditableQuotas] = useState<Record<string, number>>(() => {
    const q: Record<string, number> = {};
    stages.forEach((s) => {
      if (s.max_candidates && s.stage_type !== "apply" && s.stage_type !== "offer") {
        q[s.id] = s.max_candidates;
      }
    });
    return q;
  });

  const quotaStages = stages.filter(
    (s) => s.stage_type !== "apply" && !s.is_terminal
  );

  const updateQuota = (stageId: string, value: string) => {
    const num = parseInt(value, 10);
    setEditableQuotas((prev) => ({
      ...prev,
      [stageId]: isNaN(num) || num < 1 ? 1 : num,
    }));
  };

  const handlePauseAndFilter = async () => {
    setIsProcessing(true);
    try {
      // 1. Save updated quotas to pipeline_stages
      for (const [stageId, maxCandidates] of Object.entries(editableQuotas)) {
        await supabase
          .from("pipeline_stages")
          .update({ max_candidates: maxCandidates })
          .eq("id", stageId);
      }

      // 2. Pause the job
      await updateJob.mutateAsync({ id: jobId, status: "paused" });

      // 3. Trigger the auto-filter edge function
      const supabaseUrl =
        import.meta.env.VITE_SUPABASE_URL ||
        "https://gqpzkprkjjxtlmzfwsot.supabase.co";

      const res = await fetch(
        `${supabaseUrl}/functions/v1/pipeline-auto-filter`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ job_id: jobId }),
        }
      );

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Auto-filter failed");
      }

      queryClient.invalidateQueries({ queryKey: ["candidates-by-stage", jobId] });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline-stages", jobId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });

      toast({
        title: "Job paused & auto-filter started",
        description: `Processed ${result.total_candidates ?? 0} candidates. ${result.advanced_to_resume_filter ?? 0} advanced to Resume Filter.`,
      });

      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-50 w-full max-w-lg border border-border bg-background shadow-lg">
        {/* Header */}
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold">Pause & Auto-Filter</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            {jobTitle}
          </p>
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-5 max-h-[65vh] overflow-y-auto">
          <div className="border border-amber-500/30 bg-amber-500/5 px-4 py-3 flex gap-3">
            <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-700 dark:text-amber-400">
                This will stop accepting new applications
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                The system will run AI resume filtering on all {appliedCount} applied
                candidate{appliedCount !== 1 ? "s" : ""}, rank them by score, and
                advance the top candidates based on the quotas below.
              </p>
            </div>
          </div>

          {/* Pipeline flow with editable quotas */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Stage Quotas</h3>

            <div className="border border-border p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Applied</span>
              </div>
              <span className="text-sm font-medium">{appliedCount} candidates</span>
            </div>

            {quotaStages.map((stage) => {
              const meta = STAGE_ICONS[stage.stage_type];
              const Icon = meta?.icon ?? Filter;
              const color = meta?.color ?? "text-muted-foreground";
              const quota = editableQuotas[stage.id];

              return (
                <div key={stage.id}>
                  <div className="flex items-center justify-center">
                    <div className="h-4 w-px bg-border" />
                  </div>
                  <div className="border border-border p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${color}`} />
                      <span className="text-sm">{stage.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Top</span>
                      <input
                        type="number"
                        min={1}
                        value={quota ?? ""}
                        onChange={(e) => updateQuota(stage.id, e.target.value)}
                        className="w-16 border border-border bg-background px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4">
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button onClick={handlePauseAndFilter} disabled={isProcessing || appliedCount === 0}>
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing {appliedCount} candidates...
              </>
            ) : (
              `Pause & Filter ${appliedCount} Candidates`
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
