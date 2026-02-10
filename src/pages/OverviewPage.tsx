import { TopBar } from "@/components/TopBar";
import { ArrowRight, AlertCircle, Loader2 } from "lucide-react";
import { useOrgStats, usePipelineSnapshot, useRecentActivity } from "@/hooks/use-org-owner";

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffHours < 24) return `${diffHours} hr ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  return date.toLocaleDateString();
}

function formatActivityDescription(activity: { action: string; entity_type: string; description: string | null }): string {
  if (activity.description) return activity.description;
  const actionMap: Record<string, string> = {
    created: "created",
    updated: "updated",
    deleted: "deleted",
    moved: "moved",
    completed: "completed",
    started: "started",
  };
  const action = actionMap[activity.action] || activity.action;
  return `${action} ${activity.entity_type}`;
}

export default function OverviewPage() {
  const { data: stats, isLoading: statsLoading } = useOrgStats();
  const { data: pipeline, isLoading: pipelineLoading } = usePipelineSnapshot();
  const { data: activity, isLoading: activityLoading } = useRecentActivity(5);

  const metrics = [
    { label: "Active Jobs", value: stats?.activeJobs ?? 0 },
    { label: "Candidates This Week", value: stats?.candidatesThisWeek ?? 0 },
    { label: "Interviews Today", value: stats?.interviewsToday ?? 0 },
    { label: "Shortlisted", value: stats?.shortlisted ?? 0 },
  ];

  const attentionItems = [
    { text: `${stats?.pendingReview ?? 0} evaluations to review`, urgent: (stats?.pendingReview ?? 0) > 0 },
    { text: `${stats?.interviewsThisWeek ?? 0} interviews this week`, urgent: false },
    { text: `${stats?.completedInterviews ?? 0} completed interviews`, urgent: false },
  ];

  return (
    <>
      <TopBar title="Overview" />
      <main className="p-6 space-y-8">
        {/* Hiring Health */}
        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Hiring Health
          </h2>
          {statsLoading ? (
            <div className="flex items-center justify-center py-8 border">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-px bg-border">
              {metrics.map((m) => (
                <div key={m.label} className="bg-background p-6">
                  <p className="text-3xl font-semibold tracking-tight">{m.value}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{m.label}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pipeline Snapshot */}
        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Pipeline Snapshot
          </h2>
          {pipelineLoading ? (
            <div className="flex items-center justify-center py-8 border">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : pipeline && pipeline.length > 0 ? (
            <div className="flex items-stretch gap-px bg-border">
              {pipeline.map((s, i) => (
                <button
                  key={s.stageType}
                  className="flex-1 bg-background p-5 text-left hover:bg-accent transition-colors group"
                >
                  <p className="text-2xl font-semibold tracking-tight">{s.count}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <p className="text-sm text-muted-foreground">{s.stage}</p>
                    {i < pipeline.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-muted-foreground/40 opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="border p-6 text-center text-sm text-muted-foreground">
              No pipeline data yet. Create a job to get started.
            </div>
          )}
        </section>

        <div className="grid grid-cols-3 gap-6">
          {/* Recent Activity */}
          <section className="col-span-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
              Recent Activity
            </h2>
            {activityLoading ? (
              <div className="flex items-center justify-center py-8 border">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : activity && activity.length > 0 ? (
              <div className="border divide-y">
                {activity.map((a) => (
                  <div key={a.id} className="flex items-center justify-between px-4 py-3">
                    <p className="text-sm">{formatActivityDescription(a)}</p>
                    <p className="text-xs text-muted-foreground shrink-0 ml-4">
                      {formatTimeAgo(a.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border p-6 text-center text-sm text-muted-foreground">
                No recent activity yet.
              </div>
            )}
          </section>

          {/* Attention Required */}
          <section>
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
              Quick Stats
            </h2>
            <div className="border divide-y">
              {attentionItems.map((a, i) => (
                <div key={i} className="flex items-start gap-3 px-4 py-3">
                  <AlertCircle
                    className={`h-4 w-4 mt-0.5 shrink-0 ${a.urgent ? "text-amber-500" : "text-muted-foreground"}`}
                    strokeWidth={1.5}
                  />
                  <p className="text-sm">{a.text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
