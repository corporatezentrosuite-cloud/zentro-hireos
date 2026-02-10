import { useState } from "react";
import { Clock, CheckCircle, Play, AlertCircle, Loader2, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { useInterviews } from "@/hooks/use-interviews";

const STATUS_FILTERS = ["all", "in_progress", "completed", "pending", "invited", "expired", "cancelled"];
const STATUS_LABELS: Record<string, string> = {
  all: "All", in_progress: "In Progress", completed: "Completed",
  pending: "Pending", invited: "Invited", expired: "Expired", cancelled: "Cancelled",
};

const RECOMMENDATION_LABELS: Record<string, string> = {
  strong_yes: "Strong Yes", yes: "Yes", maybe: "Maybe",
  no: "No", strong_no: "Strong No", pending: "Pending",
};

export default function RecruiterInterviews() {
  const [activeFilter, setActiveFilter] = useState("all");
  const { data: interviews, isLoading } = useInterviews({
    status: activeFilter,
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "in_progress": return <Play className="h-3 w-3" />;
      case "completed": return <CheckCircle className="h-3 w-3" />;
      case "pending": case "invited": return <Clock className="h-3 w-3" />;
      case "expired": case "cancelled": return <AlertCircle className="h-3 w-3" />;
      default: return null;
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "—";
    const mins = Math.floor(seconds / 60);
    return `${mins} min`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Interviews</h1>
        <p className="text-sm text-muted-foreground">Monitor running and completed sessions</p>
      </div>

      <div className="flex items-center gap-2">
        {STATUS_FILTERS.map((filter) => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={cn(
              "border px-3 py-1.5 text-sm transition-colors",
              activeFilter === filter
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
            )}
          >
            {STATUS_LABELS[filter] || filter}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !interviews || interviews.length === 0 ? (
        <div className="flex flex-col items-center border border-dashed border-border py-20">
          <Video className="h-10 w-10 text-muted-foreground/50" strokeWidth={1} />
          <p className="mt-4 text-sm text-muted-foreground">No interviews found</p>
        </div>
      ) : (
        <div className="overflow-hidden border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Candidate</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Job</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Type</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Duration</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Result</th>
              </tr>
            </thead>
            <tbody>
              {interviews.map((interview) => (
                <tr key={interview.id} className="border-b border-border last:border-0 hover:bg-accent/50">
                  <td className="px-4 py-3 font-medium">
                    {interview.candidate
                      ? `${interview.candidate.first_name} ${interview.candidate.last_name}`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{interview.job?.title ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground capitalize">{interview.interview_type}</td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "inline-flex items-center gap-1.5",
                      interview.status === "in_progress" && "text-foreground",
                      interview.status === "completed" && "text-muted-foreground",
                      (interview.status === "expired" || interview.status === "cancelled") && "text-destructive"
                    )}>
                      {getStatusIcon(interview.status)}
                      {STATUS_LABELS[interview.status] || interview.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDuration(interview.duration_seconds)}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {interview.evaluation
                      ? RECOMMENDATION_LABELS[interview.evaluation.recommendation] || interview.evaluation.recommendation
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
