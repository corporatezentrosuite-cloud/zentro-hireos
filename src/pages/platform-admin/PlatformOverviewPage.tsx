import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { AlertCircle, Loader2, Building2, Users, Briefcase, Video } from "lucide-react";
import { usePlatformStats, usePlatformActivityLogs, usePlatformOrganizations } from "@/hooks/use-platform-admin";
import { formatDistanceToNow } from "date-fns";
import { Link } from "react-router-dom";

export default function PlatformOverviewPage() {
  const { data: stats, isLoading: statsLoading } = usePlatformStats();
  const { data: activity, isLoading: activityLoading } = usePlatformActivityLogs(10);
  const { data: orgs } = usePlatformOrganizations();

  const systemMetrics = [
    { label: "Active Organizations", value: stats?.activeOrganizations ?? 0, icon: Building2 },
    { label: "Total Users", value: stats?.totalUsers ?? 0, icon: Users },
    { label: "Total Jobs", value: stats?.totalJobs ?? 0, icon: Briefcase },
    { label: "Interviews Today", value: stats?.interviewsToday ?? 0, icon: Video },
  ];

  const attentionItems = [
    ...(stats?.suspendedOrganizations ? [{ text: `${stats.suspendedOrganizations} suspended organization(s)`, type: "warning" }] : []),
    ...(stats?.interviewsThisWeek === 0 ? [{ text: "No interviews conducted this week", type: "info" }] : []),
  ].filter(Boolean);

  return (
    <>
      <PlatformTopBar title="Overview" />
      <main className="p-6 space-y-8">
        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Platform Status
          </h2>
          {statsLoading ? (
            <div className="flex justify-center py-8 border">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-px bg-border border">
              {systemMetrics.map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.label} className="bg-background p-6">
                    <div className="flex items-center gap-3">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                      <p className="text-3xl font-semibold tracking-tight">{m.value}</p>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{m.label}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="grid grid-cols-4 gap-px bg-border border">
          <div className="bg-background p-6">
            <p className="text-2xl font-semibold">{stats?.totalCandidates ?? 0}</p>
            <p className="text-sm text-muted-foreground mt-1">Total Candidates</p>
          </div>
          <div className="bg-background p-6">
            <p className="text-2xl font-semibold">{stats?.totalInterviews ?? 0}</p>
            <p className="text-sm text-muted-foreground mt-1">Total Interviews</p>
          </div>
          <div className="bg-background p-6">
            <p className="text-2xl font-semibold">{stats?.interviewsThisWeek ?? 0}</p>
            <p className="text-sm text-muted-foreground mt-1">Interviews This Week</p>
          </div>
          <div className="bg-background p-6">
            <p className="text-2xl font-semibold">{stats?.totalOrganizations ?? 0}</p>
            <p className="text-sm text-muted-foreground mt-1">Total Organizations</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6">
          <section className="col-span-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
              Recent Activity
            </h2>
            {activityLoading ? (
              <div className="flex justify-center py-8 border">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="border divide-y">
                {!activity || activity.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No recent activity
                  </div>
                ) : (
                  activity.map((a) => (
                    <div key={a.id} className="flex items-center justify-between px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">
                          {a.description || `${a.action} ${a.entity_type}`}
                        </p>
                        {a.organization && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {a.organization.name}
                          </p>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground shrink-0 ml-4">
                        {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
              Attention Required
            </h2>
            <div className="border divide-y">
              {attentionItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No issues detected
                </div>
              ) : (
                attentionItems.map((a, i) => (
                  <div key={i} className="flex items-start gap-3 px-4 py-3">
                    <AlertCircle 
                      className={`h-4 w-4 mt-0.5 shrink-0 ${a.type === "warning" ? "text-amber-500" : "text-muted-foreground"}`} 
                      strokeWidth={1.5} 
                    />
                    <p className="text-sm">{a.text}</p>
                  </div>
                ))
              )}
            </div>

            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4 mt-6">
              Top Organizations
            </h2>
            <div className="border divide-y">
              {!orgs || orgs.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                  No organizations yet
                </div>
              ) : (
                orgs.slice(0, 5).map((org) => (
                  <Link
                    key={org.id}
                    to={`/platform-admin/organizations/${org.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-accent/50 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium">{org.name}</p>
                      <p className="text-xs text-muted-foreground">{org.subdomain}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm">{org.interviewCount} interviews</p>
                      <p className="text-xs text-muted-foreground">{org.memberCount} members</p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
