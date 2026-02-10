import { useState } from "react";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, MoreHorizontal, Loader2, Briefcase } from "lucide-react";
import { Link } from "react-router-dom";
import { useJobsWithCounts } from "@/hooks/use-jobs";
import { formatDistanceToNow } from "date-fns";

const statusColors: Record<string, string> = {
  open: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
  draft: "bg-gray-500/10 text-gray-600 border-gray-200",
  paused: "bg-amber-500/10 text-amber-600 border-amber-200",
  closed: "bg-red-500/10 text-red-600 border-red-200",
};

export default function JobsPage() {
  const { data: jobs, isLoading } = useJobsWithCounts();
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredJobs = statusFilter === "all"
    ? jobs
    : jobs?.filter((j) => j.status === statusFilter);

  return (
    <>
      <TopBar title="Jobs" />
      <main className="p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <p className="text-sm text-muted-foreground">
              {filteredJobs?.length ?? 0} position{(filteredJobs?.length ?? 0) !== 1 ? "s" : ""}
            </p>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border bg-background px-3 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
              <option value="closed">Closed</option>
            </select>
          </div>
          <Button size="sm" className="h-8 gap-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" />
            New Job
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12 border rounded-md">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !filteredJobs || filteredJobs.length === 0 ? (
          <div className="border rounded-md p-12 text-center">
            <Briefcase className="h-10 w-10 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">
              {statusFilter === "all" ? "No jobs created yet." : `No ${statusFilter} jobs.`}
            </p>
          </div>
        ) : (
          <div className="border">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-secondary">
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Role</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Department</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Candidates</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Location</th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Updated</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-accent/50 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/r/jobs/${job.id}`} className="text-sm font-medium hover:underline">
                        {job.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {job.department || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={`text-xs ${statusColors[job.status] || ""}`}>
                        {job.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm">{job.candidates_count}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {job.location || "Remote"}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(job.updated_at), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/r/jobs/${job.id}`}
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