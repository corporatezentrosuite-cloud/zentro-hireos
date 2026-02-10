import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, MoreHorizontal, Loader2, Trash2, Eye, Pause, Play, Briefcase, Copy, Check, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useJobsWithCounts, useUpdateJob, useDeleteJob } from "@/hooks/use-jobs";
import { CreateJobDialog } from "@/components/recruiter/CreateJobDialog";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useTenant } from "@/contexts/TenantContext";

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  open: "Open",
  paused: "Paused",
  closed: "Closed",
  archived: "Archived",
};

const STATUS_FILTERS = ["all", "draft", "open", "paused", "closed"];

export default function RecruiterJobs() {
  const { orgPath } = useTenant();
  const navigate = useNavigate();
  const [createOpen, setCreateOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [publishedLink, setPublishedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { data: jobs, isLoading } = useJobsWithCounts();
  const updateJob = useUpdateJob();
  const deleteJob = useDeleteJob();
  const { toast } = useToast();

  const filtered = statusFilter === "all"
    ? jobs
    : jobs?.filter(j => j.status === statusFilter);

  const handleStatusChange = async (jobId: string, newStatus: string) => {
    setMenuOpen(null);
    const result = await updateJob.mutateAsync({
      id: jobId,
      status: newStatus,
      ...(newStatus === "open" ? { published_at: new Date().toISOString() } : {}),
      ...(newStatus === "closed" ? { closed_at: new Date().toISOString() } : {}),
    });

    if (newStatus === "open" && result?.public_token) {
      const applyUrl = `${window.location.origin}/apply/${result.public_token}`;
      setPublishedLink(applyUrl);
      setCopied(false);
      toast({ title: "Job published!", description: "The public apply link is ready to share." });
    }
  };

  const copyLink = () => {
    if (publishedLink) {
      navigator.clipboard.writeText(publishedLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDelete = async (jobId: string) => {
    setMenuOpen(null);
    if (window.confirm("Are you sure you want to delete this job?")) {
      await deleteJob.mutateAsync(jobId);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
          <p className="text-sm text-muted-foreground">Manage open positions</p>
        </div>
        <Button className="gap-2" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Create Job
        </Button>
      </div>

      {/* Published link banner */}
      {publishedLink && (
        <div className="border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ExternalLink className="h-4 w-4 text-emerald-600 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Job published! Share this link with candidates:</p>
              <p className="text-sm text-muted-foreground truncate">{publishedLink}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={copyLink}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <button onClick={() => setPublishedLink(null)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Status Filters */}
      <div className="flex items-center gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={cn(
              "border px-3 py-1.5 text-sm transition-colors capitalize",
              statusFilter === f
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
            )}
          >
            {f === "all" ? "All" : STATUS_LABELS[f]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !filtered || filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-border py-20">
          <Briefcase className="h-10 w-10 text-muted-foreground/50" strokeWidth={1} />
          <p className="mt-4 text-sm text-muted-foreground">No jobs found</p>
          <Button variant="outline" className="mt-4 gap-2" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Create your first job
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary">
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Role</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Department</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Candidates</th>
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">Updated</th>
                <th className="px-4 py-3 text-right font-medium text-muted-foreground"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job.id} className="border-b border-border last:border-0 hover:bg-accent/50">
                  <td className="px-4 py-3">
                    <Link to={orgPath(`/r/jobs/${job.id}`)} className="font-medium hover:underline">
                      {job.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{job.department || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "inline-block px-2 py-0.5 text-xs font-medium",
                        job.status === "open" && "bg-emerald-500/10 text-emerald-600",
                        job.status === "draft" && "bg-muted text-muted-foreground",
                        job.status === "paused" && "bg-amber-500/10 text-amber-600",
                        job.status === "closed" && "bg-red-500/10 text-red-600",
                      )}>
                        {STATUS_LABELS[job.status] || job.status}
                      </span>
                      {job.status === "draft" && (
                        <button
                          onClick={() => handleStatusChange(job.id, "open")}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors"
                        >
                          <Play className="h-3 w-3" /> Publish
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{job.candidates_count}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {formatDistanceToNow(new Date(job.updated_at), { addSuffix: true })}
                  </td>
                  <td className="px-4 py-3 text-right relative">
                    <button
                      onClick={() => setMenuOpen(menuOpen === job.id ? null : job.id)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    {menuOpen === job.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                        <div className="absolute right-4 top-10 z-20 w-44 border border-border bg-background shadow-md">
                          <Link
                            to={orgPath(`/r/jobs/${job.id}`)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
                            onClick={() => setMenuOpen(null)}
                          >
                            <Eye className="h-3.5 w-3.5" /> View Pipeline
                          </Link>
                          {job.status === "draft" && (
                            <button
                              onClick={() => handleStatusChange(job.id, "open")}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
                            >
                              <Play className="h-3.5 w-3.5" /> Publish
                            </button>
                          )}
                          {job.status === "open" && (
                            <button
                              onClick={() => {
                                setMenuOpen(null);
                                navigate(orgPath(`/r/jobs/${job.id}?pause=1`));
                              }}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
                            >
                              <Pause className="h-3.5 w-3.5" /> Pause & Filter
                            </button>
                          )}
                          {job.status === "paused" && (
                            <button
                              onClick={() => handleStatusChange(job.id, "open")}
                              className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-accent"
                            >
                              <Play className="h-3.5 w-3.5" /> Resume
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(job.id)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-accent"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CreateJobDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
