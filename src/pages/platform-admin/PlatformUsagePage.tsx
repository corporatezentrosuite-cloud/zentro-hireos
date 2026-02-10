import { PlatformTopBar } from "@/components/platform-admin/PlatformTopBar";
import { usePlatformStats, usePlatformUsageByOrg } from "@/hooks/use-platform-admin";
import { Loader2, Building2, Users, Briefcase, Video, FileText, BarChart3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";

export default function PlatformUsagePage() {
  const { data: stats, isLoading: statsLoading } = usePlatformStats();
  const { data: orgUsage, isLoading: usageLoading } = usePlatformUsageByOrg();

  const usageMetrics = [
    { label: "Total Organizations", value: stats?.totalOrganizations ?? 0, icon: Building2 },
    { label: "Total Users", value: stats?.totalUsers ?? 0, icon: Users },
    { label: "Total Jobs", value: stats?.totalJobs ?? 0, icon: Briefcase },
    { label: "Total Candidates", value: stats?.totalCandidates ?? 0, icon: FileText },
    { label: "Total Interviews", value: stats?.totalInterviews ?? 0, icon: Video },
    { label: "Interviews This Week", value: stats?.interviewsThisWeek ?? 0, icon: BarChart3 },
  ];

  return (
    <>
      <PlatformTopBar title="Usage" />
      <main className="p-6 space-y-8">
        <p className="text-sm text-muted-foreground">
          Global platform consumption metrics
        </p>

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Platform Totals
          </h2>
          {statsLoading ? (
            <div className="flex justify-center py-8 border">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-px bg-border border">
              {usageMetrics.map((m) => {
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

        <section>
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
            Usage by Organization
          </h2>
          {usageLoading ? (
            <div className="flex justify-center py-8 border">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="border">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-secondary">
                    <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Organization</th>
                    <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">Jobs</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">Candidates</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">Interviews</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">Evaluations</th>
                    <th className="px-4 py-2.5 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">Recruiters</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {!orgUsage || orgUsage.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        No organizations yet
                      </td>
                    </tr>
                  ) : (
                    orgUsage.map((org) => (
                      <tr key={org.orgId} className="hover:bg-accent/50 transition-colors">
                        <td className="px-4 py-3">
                          <Link 
                            to={`/platform-admin/organizations/${org.orgId}`}
                            className="text-sm font-medium hover:underline"
                          >
                            {org.orgName}
                          </Link>
                          <p className="text-xs text-muted-foreground">{org.subdomain}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={org.status === "active" ? "default" : "destructive"}>
                            {org.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-sm text-right">{org.jobs}</td>
                        <td className="px-4 py-3 text-sm text-right">{org.candidates}</td>
                        <td className="px-4 py-3 text-sm text-right">{org.interviews}</td>
                        <td className="px-4 py-3 text-sm text-right">{org.evaluations}</td>
                        <td className="px-4 py-3 text-sm text-right">{org.recruiters}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                {orgUsage && orgUsage.length > 0 && (
                  <tfoot>
                    <tr className="border-t bg-secondary">
                      <td className="px-4 py-2.5 text-sm font-medium">Total</td>
                      <td className="px-4 py-2.5"></td>
                      <td className="px-4 py-2.5 text-sm text-right font-medium">
                        {orgUsage.reduce((sum, o) => sum + o.jobs, 0)}
                      </td>
                      <td className="px-4 py-2.5 text-sm text-right font-medium">
                        {orgUsage.reduce((sum, o) => sum + o.candidates, 0)}
                      </td>
                      <td className="px-4 py-2.5 text-sm text-right font-medium">
                        {orgUsage.reduce((sum, o) => sum + o.interviews, 0)}
                      </td>
                      <td className="px-4 py-2.5 text-sm text-right font-medium">
                        {orgUsage.reduce((sum, o) => sum + o.evaluations, 0)}
                      </td>
                      <td className="px-4 py-2.5 text-sm text-right font-medium">
                        {orgUsage.reduce((sum, o) => sum + o.recruiters, 0)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
