import { TopBar } from "@/components/TopBar";
import { Progress } from "@/components/ui/progress";
import { Loader2 } from "lucide-react";
import { useUsageStats, useTeamMembers } from "@/hooks/use-org-owner";

export default function UsagePage() {
  const { data: stats, isLoading: statsLoading } = useUsageStats();
  const { data: teamMembers, isLoading: teamLoading } = useTeamMembers();

  const hiringActivity = [
    { label: "Applications received", value: stats?.totalCandidates ?? 0 },
    { label: "AI interviews conducted", value: stats?.totalInterviews ?? 0 },
    { label: "Reports generated", value: stats?.totalEvaluations ?? 0 },
    { label: "Active jobs", value: stats?.activeJobs ?? 0 },
  ];

  // Calculate interview completion rate
  const completionRate = stats?.totalInterviews && stats.totalInterviews > 0
    ? Math.round((stats.totalEvaluations / stats.totalInterviews) * 100)
    : 0;

  const activeRecruiters = teamMembers?.filter(m => m.status === "active" && m.role === "recruiter").length ?? 0;

  const teamActivity = [
    { label: "Active recruiters", value: String(activeRecruiters) },
    { label: "Total team members", value: String(teamMembers?.length ?? 0) },
    { label: "Interview completion rate", value: `${completionRate}%` },
  ];

  // Mock credits for now - will be replaced with Stripe integration
  const creditsUsed = stats?.totalInterviews ?? 0;
  const creditsTotal = 500;
  const creditsPercent = Math.min(100, Math.round((creditsUsed / creditsTotal) * 100));

  return (
    <>
      <TopBar title="Usage" />
      <main className="p-6 space-y-10">
        {/* Hiring Activity */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Hiring Activity
          </h2>
          {statsLoading ? (
            <div className="flex items-center justify-center py-8 border rounded-md">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px border rounded-md bg-border">
              {hiringActivity.map((item) => (
                <div key={item.label} className="bg-background p-5">
                  <p className="text-2xl font-semibold tracking-tight">{item.value}</p>
                  <p className="text-xs text-muted-foreground mt-1">{item.label}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Consumption Meter */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Consumption
          </h2>
          <div className="border rounded-md p-5">
            <div className="flex items-baseline justify-between mb-3">
              <span className="text-sm font-medium">AI Interview Credits</span>
              <span className="text-sm text-muted-foreground">
                {creditsUsed} / {creditsTotal}
              </span>
            </div>
            <Progress value={creditsPercent} className="h-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {creditsTotal - creditsUsed} credits remaining this billing cycle
            </p>
          </div>
        </section>

        {/* Team Activity */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Team Activity
          </h2>
          {teamLoading ? (
            <div className="flex items-center justify-center py-8 border rounded-md">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="border rounded-md divide-y">
              {teamActivity.map((item) => (
                <div key={item.label} className="flex items-center justify-between px-4 py-3.5">
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="text-sm text-muted-foreground">{item.value}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
