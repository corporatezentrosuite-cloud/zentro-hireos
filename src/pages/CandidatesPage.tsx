import { useState } from "react";
import { TopBar } from "@/components/TopBar";
import { Link } from "react-router-dom";
import { MoreHorizontal, Loader2, Users, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useCandidates } from "@/hooks/use-candidates";
import { useJobs } from "@/hooks/use-jobs";
import { formatDistanceToNow } from "date-fns";

const statusColors: Record<string, string> = {
  applied: "bg-blue-500/10 text-blue-600 border-blue-200",
  screening: "bg-amber-500/10 text-amber-600 border-amber-200",
  interviewing: "bg-purple-500/10 text-purple-600 border-purple-200",
  shortlisted: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
  hired: "bg-green-500/10 text-green-700 border-green-200",
  rejected: "bg-red-500/10 text-red-600 border-red-200",
};

export default function CandidatesPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [jobFilter, setJobFilter] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");

  const { data: candidates, isLoading } = useCandidates({
    status: statusFilter !== "all" ? statusFilter : undefined,
    jobId: jobFilter,
    search: search || undefined,
  });
  const { data: jobs } = useJobs();

  return (
    <>
      <TopBar title="Candidates" />
      <main className="p-6">
        <div className="flex items-center justify-between mb-6">
          <p className="text-sm text-muted-foreground">
            {candidates?.length ?? 0} candidate{(candidates?.length ?? 0) !== 1 ? "s" : ""}
          </p>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search candidates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-48 pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border bg-background px-3 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="applied">Applied</option>
              <option value="screening">Screening</option>
              <option value="interviewing">Interviewing</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="hired">Hired</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              value={jobFilter || ""}
              onChange={(e) => setJobFilter(e.target.value || undefined)}
              className="h-8 rounded-md border bg-background px-3 text-xs"
            >
              <option value="">All Roles</option>
              {jobs?.map((j) => (
                <option key={j.id} value={j.id}>{j.title}</option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12 border rounded-md">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !candidates || candidates.length === 0 ? (
          <div className="border rounded-md p-12 text-center">
            <Users className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              {search ? "No candidates match your search." : "No candidates yet."}
            </p>
          </div>
        ) : (
          <div className="border">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-secondary">
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Name</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Role</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Stage</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Score</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Applied</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Source</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {candidates.map((c) => (
                  <tr key={c.id} className="hover:bg-accent/50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/r/candidates/${c.id}/report`} className="text-sm font-medium hover:underline">
                        {c.first_name} {c.last_name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{c.email}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {c.job?.title || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {c.current_stage ? (
                        <span className="text-sm">{c.current_stage.name}</span>
                      ) : (
                        <Badge variant="outline" className={`text-xs ${statusColors[c.status] || ""}`}>
                          {c.status}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium">
                      {c.overall_score ? c.overall_score : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {c.applied_at
                        ? formatDistanceToNow(new Date(c.applied_at), { addSuffix: true })
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {c.source || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/r/candidates/${c.id}/report`}
                        className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
