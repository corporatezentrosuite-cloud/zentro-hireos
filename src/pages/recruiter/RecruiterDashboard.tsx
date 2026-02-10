import { Link } from "react-router-dom";
import { ArrowRight, Clock, Calendar, CheckCircle, Loader2, Briefcase } from "lucide-react";
import { useDashboardStats, usePipelineSnapshots, useRecentActivity } from "@/hooks/use-dashboard";
import { useTodaysInterviews } from "@/hooks/use-interviews";
import { useDashboardRealtime } from "@/hooks/use-realtime";
import { useTenant } from "@/contexts/TenantContext";
import { formatDistanceToNow, format } from "date-fns";

export default function RecruiterDashboard() {
  // Enable real-time updates for dashboard data
  useDashboardRealtime();
  const { orgPath } = useTenant();
  
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: snapshots, isLoading: snapshotsLoading } = usePipelineSnapshots();
  const { data: activity, isLoading: activityLoading } = useRecentActivity(8);
  const { data: todaysInterviews, isLoading: interviewsLoading } = useTodaysInterviews();

  const attentionItems = [
    { label: "candidates waiting review", count: stats?.candidatesAwaitingReview ?? 0, href: orgPath("/r/candidates") },
    { label: "interviews completed today", count: stats?.interviewsCompletedToday ?? 0, href: orgPath("/r/interviews") },
    { label: "active jobs", count: stats?.activeJobs ?? 0, href: orgPath("/r/jobs") },
    { label: "pending decisions", count: stats?.pendingDecisions ?? 0, href: orgPath("/r/candidates") },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">What needs your attention today</p>
      </div>

      {/* Attention Required */}
      <section>
        <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Attention Required
        </h2>
        {statsLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {attentionItems.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className="group border border-border bg-card p-4 transition-colors hover:bg-accent"
              >
                <div className="text-3xl font-semibold tracking-tight">{item.count}</div>
                <div className="mt-1 text-sm text-muted-foreground">{item.label}</div>
                <ArrowRight className="mt-3 h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={1.5} />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Today's Interviews */}
      <section>
        <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Today's Interviews
        </h2>
        {interviewsLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : !todaysInterviews || todaysInterviews.length === 0 ? (
          <div className="border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            No interviews scheduled for today
          </div>
        ) : (
          <div className="overflow-hidden border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Candidate</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Role</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Time</th>
                </tr>
              </thead>
              <tbody>
                {todaysInterviews.map((interview) => (
                  <tr key={interview.id} className="border-b border-border last:border-0 hover:bg-accent/50">
                    <td className="px-4 py-3 font-medium">
                      {interview.candidate
                        ? `${interview.candidate.first_name} ${interview.candidate.last_name}`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{interview.job?.title ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        {interview.status === "in_progress" && <Clock className="h-3 w-3" />}
                        {interview.status === "completed" && <CheckCircle className="h-3 w-3" />}
                        {(interview.status === "pending" || interview.status === "invited") && <Calendar className="h-3 w-3" />}
                        {interview.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {interview.scheduled_at ? format(new Date(interview.scheduled_at), "h:mm a") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Two Column Layout */}
      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Hiring Pipeline Snapshot
          </h2>
          {snapshotsLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : !snapshots || snapshots.length === 0 ? (
            <div className="flex flex-col items-center border border-dashed border-border py-10">
              <Briefcase className="h-8 w-8 text-muted-foreground/50" strokeWidth={1} />
              <p className="mt-3 text-sm text-muted-foreground">No active jobs yet</p>
              <Link to={orgPath("/r/jobs")} className="mt-2 text-sm underline">Create a job</Link>
            </div>
          ) : (
            <div className="space-y-3">
              {snapshots.map((job) => (
                <Link
                  key={job.id}
                  to={orgPath(`/r/jobs/${job.id}`)}
                  className="block border border-border p-4 transition-colors hover:bg-accent/50"
                >
                  <div className="mb-3 font-medium">{job.title}</div>
                  <div className="flex gap-4 text-sm text-muted-foreground">
                    <span>Applied <span className="font-medium text-foreground">{job.applied}</span></span>
                    <span>Screened <span className="font-medium text-foreground">{job.screened}</span></span>
                    <span>AI Round <span className="font-medium text-foreground">{job.aiInterview}</span></span>
                    <span>Human <span className="font-medium text-foreground">{job.humanInterview}</span></span>
                    <span>Offer <span className="font-medium text-foreground">{job.offer}</span></span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Recent Activity
          </h2>
          {activityLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : !activity || activity.length === 0 ? (
            <div className="border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
              No recent activity
            </div>
          ) : (
            <div className="border border-border">
              {activity.map((item, idx) => (
                <div
                  key={item.id}
                  className={`px-4 py-3 ${idx !== activity.length - 1 ? "border-b border-border" : ""}`}
                >
                  <div className="text-sm">{item.description || item.action}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
