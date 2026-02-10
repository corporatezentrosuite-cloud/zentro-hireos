import { useState } from "react";
import { Search, Loader2, Users, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCandidates } from "@/hooks/use-candidates";
import { formatDistanceToNow } from "date-fns";
import type { CandidateWithJob } from "@/lib/types";

const STATUS_FILTERS = ["all", "applied", "screening", "interviewing", "shortlisted", "offered", "hired", "rejected"];

export default function RecruiterCandidates() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateWithJob | null>(null);

  const { data: candidates, isLoading } = useCandidates({
    status: statusFilter,
    search: debouncedSearch || undefined,
  });

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    // Simple debounce
    clearTimeout((window as unknown as Record<string, ReturnType<typeof setTimeout>>).__searchTimeout);
    (window as unknown as Record<string, ReturnType<typeof setTimeout>>).__searchTimeout = setTimeout(() => {
      setDebouncedSearch(value);
    }, 400);
  };

  return (
    <div className="-m-6 flex h-[calc(100vh-3.5rem)]">
      <div className={cn("flex-1 space-y-6 overflow-y-auto p-6", selectedCandidate && "pr-0")}>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Candidates</h1>
          <p className="text-sm text-muted-foreground">Search across all jobs</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
            <Input
              type="search"
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={cn(
                "border px-3 py-1.5 text-sm transition-colors capitalize",
                statusFilter === filter
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
              )}
            >
              {filter}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !candidates || candidates.length === 0 ? (
          <div className="flex flex-col items-center border border-dashed border-border py-20">
            <Users className="h-10 w-10 text-muted-foreground/50" strokeWidth={1} />
            <p className="mt-4 text-sm text-muted-foreground">No candidates found</p>
          </div>
        ) : (
          <div className="overflow-hidden border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Candidate</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Job</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Stage</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Score</th>
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Applied</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((candidate) => (
                  <tr
                    key={candidate.id}
                    onClick={() => setSelectedCandidate(candidate)}
                    className={cn(
                      "cursor-pointer border-b border-border last:border-0 hover:bg-accent/50",
                      selectedCandidate?.id === candidate.id && "bg-accent"
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{candidate.first_name} {candidate.last_name}</div>
                      <div className="text-xs text-muted-foreground">{candidate.email}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{candidate.job?.title ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{candidate.current_stage?.name ?? candidate.status}</td>
                    <td className="px-4 py-3 text-muted-foreground">{candidate.overall_score ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatDistanceToNow(new Date(candidate.applied_at), { addSuffix: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedCandidate && (
        <CandidateDetailPanel
          candidate={selectedCandidate}
          onClose={() => setSelectedCandidate(null)}
        />
      )}
    </div>
  );
}

type PanelTab = "summary" | "interview" | "evaluation" | "timeline" | "notes";

function CandidateDetailPanel({
  candidate,
  onClose,
}: {
  candidate: CandidateWithJob;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<PanelTab>("summary");

  const resumeData = candidate.resume_data as {
    current_title?: string;
    years_experience?: string;
    skills?: string[];
    current_employer?: string;
    experiences?: { company: string; title: string; duration: string }[];
    education?: { institution: string; degree: string; year: string }[];
    linkedin?: string;
    portfolio?: string;
  } | null;

  const filterResult = (candidate.metadata as {
    resume_filter?: {
      overall_score: number;
      passed: boolean;
      filtered_at: string;
      grades: Record<string, string>;
      recommendation: string;
      recommendation_reason: string;
      evaluation?: {
        quantitative?: {
          must_have_met?: { skill: string; met: boolean; evidence: string }[];
          good_to_have_met?: { skill: string; met: boolean; evidence: string }[];
          experience_years_match?: boolean;
        };
        qualitative?: {
          inferred_skills?: string[];
          project_quality?: string;
          ownership_initiative?: string;
          transferability?: string;
          summary?: string;
        };
        grades?: Record<string, string>;
        recommendation?: string;
        recommendation_reason?: string;
      };
    };
  } | null)?.resume_filter ?? null;

  const tabs: { id: PanelTab; label: string }[] = [
    { id: "summary", label: "Summary" },
    { id: "interview", label: "Interview" },
    { id: "evaluation", label: "Evaluation" },
    { id: "timeline", label: "Timeline" },
    { id: "notes", label: "Notes" },
  ];

  return (
    <div className="w-96 flex-shrink-0 border-l border-border bg-background overflow-y-auto">
      {/* Header */}
      <div className="border-b border-border px-6 py-5">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">{candidate.first_name} {candidate.last_name}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {resumeData?.years_experience ? `${resumeData.years_experience} yrs experience` : candidate.current_stage?.name ?? candidate.status}
            </p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground mt-1">
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 px-3 py-3 text-sm text-center transition-colors",
              activeTab === tab.id
                ? "border-b-2 border-foreground text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="px-6 py-6 space-y-8">
        {activeTab === "summary" && (
          <>
            {/* Professional Info */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-4">Professional Info</h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="font-medium text-foreground">{candidate.first_name} {candidate.last_name}</dd>
                </div>
                {resumeData?.years_experience && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Experience</dt>
                    <dd className="font-medium text-foreground">{resumeData.years_experience} yrs</dd>
                  </div>
                )}
                {resumeData?.current_employer && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Current Employer</dt>
                    <dd className="font-medium text-foreground">{resumeData.current_employer}</dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Skills */}
            {resumeData?.skills && resumeData.skills.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-4">Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {resumeData.skills.map((skill) => (
                    <span key={skill} className="px-3 py-1 border border-border text-foreground text-sm rounded-md">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Education */}
            {resumeData?.education && resumeData.education.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-foreground mb-4">Education</h3>
                <div className="space-y-2">
                  {resumeData.education.map((edu, i) => (
                    <div key={i}>
                      <p className="text-sm font-medium text-foreground">{edu.degree}</p>
                      <p className="text-sm text-muted-foreground">{edu.institution}, {edu.year}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resume */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-4">Resume</h3>
              {candidate.resume_url ? (
                <a
                  href={candidate.resume_url.startsWith("http") ? candidate.resume_url : `https://gqpzkprkjjxtlmzfwsot.supabase.co/storage/v1/object/public/resumes/${candidate.resume_url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full border border-border rounded-lg p-4 text-center text-sm text-muted-foreground hover:bg-accent/50 transition-colors"
                >
                  View Resume PDF
                </a>
              ) : (
                <p className="text-sm text-muted-foreground">No resume uploaded</p>
              )}
            </div>
          </>
        )}

        {activeTab === "interview" && (
          <div className="text-sm text-muted-foreground text-center py-12">
            No interview data yet
          </div>
        )}

        {activeTab === "evaluation" && (
          <>
            {filterResult ? (
              <div className="space-y-6">
                {/* Overall Score */}
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-3">AI Resume Score</h3>
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "text-3xl font-bold",
                      filterResult.passed ? "text-emerald-600" : "text-red-500"
                    )}>
                      {filterResult.overall_score}
                    </div>
                    <div className="flex-1">
                      <div className="w-full bg-muted rounded-full h-2.5">
                        <div
                          className={cn("h-2.5 rounded-full", filterResult.passed ? "bg-emerald-500" : "bg-red-400")}
                          style={{ width: `${filterResult.overall_score}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className={cn(
                          "text-xs font-medium px-2 py-0.5 rounded",
                          filterResult.passed ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-500"
                        )}>
                          {filterResult.recommendation?.replace("_", " ").toUpperCase()}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {filterResult.passed ? "Passed" : "Below threshold"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Grades */}
                {filterResult.grades && (
                  <div>
                    <h3 className="text-sm font-semibold text-foreground mb-3">Grades</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(filterResult.grades).map(([key, grade]) => (
                        <div key={key} className="border border-border rounded-lg p-2.5">
                          <div className="text-xs text-muted-foreground capitalize">{key.replace(/_/g, " ")}</div>
                          <div className={cn("text-lg font-bold mt-0.5", {
                            "text-emerald-600": grade === "A",
                            "text-blue-600": grade === "B",
                            "text-amber-600": grade === "C",
                            "text-orange-600": grade === "D",
                            "text-red-500": grade === "E",
                          })}>{grade}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Must-Have Requirements */}
                {filterResult.evaluation?.quantitative?.must_have_met && (
                  <div>
                    <h3 className="text-sm font-semibold text-foreground mb-3">Must-Have Requirements</h3>
                    <div className="space-y-2">
                      {filterResult.evaluation.quantitative.must_have_met.map((item, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm">
                          <span className={cn("mt-0.5 flex-shrink-0", item.met ? "text-emerald-500" : "text-red-400")}>
                            {item.met ? "✓" : "✗"}
                          </span>
                          <div>
                            <span className="font-medium">{item.skill}</span>
                            <p className="text-xs text-muted-foreground mt-0.5">{item.evidence}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Good-to-Have */}
                {filterResult.evaluation?.quantitative?.good_to_have_met &&
                  filterResult.evaluation.quantitative.good_to_have_met.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-foreground mb-3">Good-to-Have</h3>
                    <div className="space-y-2">
                      {filterResult.evaluation.quantitative.good_to_have_met.map((item, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm">
                          <span className={cn("mt-0.5 flex-shrink-0", item.met ? "text-emerald-500" : "text-muted-foreground")}>
                            {item.met ? "✓" : "—"}
                          </span>
                          <div>
                            <span className="font-medium">{item.skill}</span>
                            <p className="text-xs text-muted-foreground mt-0.5">{item.evidence}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* AI Summary */}
                {filterResult.evaluation?.qualitative?.summary && (
                  <div>
                    <h3 className="text-sm font-semibold text-foreground mb-3">AI Summary</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {filterResult.evaluation.qualitative.summary}
                    </p>
                  </div>
                )}

                {/* Recommendation Reason */}
                {filterResult.recommendation_reason && (
                  <div className="border-t border-border pt-4">
                    <h3 className="text-sm font-semibold text-foreground mb-2">Recommendation</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {filterResult.recommendation_reason}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground text-center py-12">
                No evaluation data yet
              </div>
            )}
          </>
        )}

        {activeTab === "timeline" && (
          <div className="space-y-4">
            <div className="text-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="font-medium">Applied</span>
                <span className="text-muted-foreground ml-auto">
                  {formatDistanceToNow(new Date(candidate.applied_at), { addSuffix: true })}
                </span>
              </div>
              <p className="text-muted-foreground ml-4">
                Applied via {candidate.source.replace("_", " ")}
              </p>
            </div>
          </div>
        )}

        {activeTab === "notes" && (
          <div className="text-sm text-muted-foreground text-center py-12">
            No notes yet
          </div>
        )}
      </div>
    </div>
  );
}
