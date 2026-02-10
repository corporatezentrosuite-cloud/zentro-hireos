import { useState } from "react";
import { MapPin, Clock, Briefcase, ChevronRight, DollarSign, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Job, PipelineStage } from "@/lib/types";

const EMP_LABELS: Record<string, string> = {
  full_time: "Full-time", part_time: "Part-time", contract: "Contract",
  internship: "Internship", freelance: "Freelance",
};

const EXP_LABELS: Record<string, string> = {
  entry: "0-2 years", mid: "2-5 years", senior: "5-8 years",
  lead: "8+ years", executive: "10+ years",
};

interface PublicJobPageProps {
  job: Job & { organization: { name: string; logo_url: string | null } };
  stages: Pick<PipelineStage, "id" | "name" | "stage_order" | "stage_type">[];
  onApply: () => void;
}

export default function PublicJobPage({ job, stages, onApply }: PublicJobPageProps) {
  const [isHovered, setIsHovered] = useState(false);

  const skills = Array.isArray(job.skills) ? (job.skills as string[]) : [];
  const description = job.description ?? "";

  // Parse description into sections if it contains markdown-like headers
  const sections = parseDescription(description);

  // Build hiring process steps from pipeline stages
  const hiringSteps = stages
    .filter(s => !["apply", "rejected"].includes(s.stage_type))
    .map((s, i) => ({
      step: i + 1,
      title: s.name,
      time: getStageEstimate(s.stage_type),
    }));

  // Add the initial "Submit application" step
  hiringSteps.unshift({ step: 0, title: "Submit application", time: "2 minutes" });
  hiringSteps.forEach((s, i) => (s.step = i + 1));

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border">
        <div className="max-w-content mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">{job.title}</h1>
            <p className="text-sm text-muted-foreground">{job.organization.name}</p>
          </div>
          <Button
            onClick={onApply}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="hidden md:flex animate-press"
          >
            Apply Now
            <ChevronRight className={`ml-1 h-4 w-4 transition-transform duration-200 ${isHovered ? "translate-x-0.5" : ""}`} />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-content mx-auto px-6 py-10">
        {/* Role Summary */}
        <section className="mb-10">
          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            {job.location && (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                <span>{job.location}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              <span>{EXP_LABELS[job.experience_level] || job.experience_level} experience</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Briefcase className="h-4 w-4" />
              <span>{EMP_LABELS[job.employment_type] || job.employment_type}</span>
            </div>
            {(job.salary_min || job.salary_max) && (
              <div className="flex items-center gap-1.5">
                <DollarSign className="h-4 w-4" />
                <span>{formatSalary(job.salary_min, job.salary_max, job.salary_currency)}</span>
              </div>
            )}
          </div>
        </section>

        {/* Description sections */}
        {sections.length > 0 ? (
          sections.map((section, i) => (
            <section key={i} className="mb-10">
              {section.title && (
                <h2 className="text-section-title text-foreground mb-4">{section.title}</h2>
              )}
              {section.items.length > 0 ? (
                <ul className="space-y-3">
                  {section.items.map((item, j) => (
                    <li key={j} className="flex items-start gap-3 text-body text-muted-foreground">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-foreground flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body text-muted-foreground leading-relaxed whitespace-pre-line">
                  {section.text}
                </p>
              )}
            </section>
          ))
        ) : (
          description && (
            <section className="mb-10">
              <h2 className="text-section-title text-foreground mb-4">About the Role</h2>
              <p className="text-body text-muted-foreground leading-relaxed whitespace-pre-line">
                {description}
              </p>
            </section>
          )
        )}

        {/* Skills */}
        {skills.length > 0 && (
          <section className="mb-10">
            <h2 className="text-section-title text-foreground mb-4">Skills</h2>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill, i) => (
                <span key={i} className="px-3 py-1.5 bg-muted text-sm text-foreground rounded-full">
                  {skill}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Hiring Process */}
        {hiringSteps.length > 0 && (
          <section className="mb-16">
            <h2 className="text-section-title text-foreground mb-4">Hiring Process</h2>
            <div className="space-y-4">
              {hiringSteps.map((item) => (
                <div key={item.step} className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-medium">
                    {item.step}
                  </div>
                  <div>
                    <p className="text-body text-foreground">{item.title}</p>
                    <p className="text-helper text-muted-foreground">{item.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Mobile Sticky Button */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-card border-t border-border p-4">
        <Button onClick={onApply} className="w-full animate-press">
          Apply Now
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ── Helpers ──

function formatSalary(min: number | null, max: number | null, currency: string | null) {
  const c = currency || "USD";
  const fmt = (n: number) => {
    if (n >= 1000) return `${Math.round(n / 1000)}k`;
    return n.toString();
  };
  if (min && max) return `${c} ${fmt(min)} – ${fmt(max)}`;
  if (min) return `${c} ${fmt(min)}+`;
  if (max) return `Up to ${c} ${fmt(max)}`;
  return "";
}

function getStageEstimate(stageType: string): string {
  switch (stageType) {
    case "resume_filter": return "Automated review";
    case "ai_interview": return "15-20 minutes";
    case "human_interview": return "30-45 minutes";
    case "offer": return "Final step";
    default: return "~15 minutes";
  }
}

interface DescSection {
  title: string | null;
  text: string;
  items: string[];
}

function parseDescription(desc: string): DescSection[] {
  if (!desc.trim()) return [];

  const lines = desc.split("\n");
  const sections: DescSection[] = [];
  let current: DescSection = { title: null, text: "", items: [] };

  for (const line of lines) {
    const trimmed = line.trim();
    // Detect markdown-style headers
    if (trimmed.startsWith("## ") || trimmed.startsWith("### ")) {
      if (current.text || current.items.length > 0 || current.title) {
        sections.push(current);
      }
      current = { title: trimmed.replace(/^#{2,3}\s+/, ""), text: "", items: [] };
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      current.items.push(trimmed.replace(/^[-*]\s+/, ""));
    } else if (trimmed) {
      if (current.items.length > 0) {
        // If we already have items, start a new text block
        current.text += (current.text ? "\n" : "") + trimmed;
      } else {
        current.text += (current.text ? "\n" : "") + trimmed;
      }
    }
  }

  if (current.text || current.items.length > 0 || current.title) {
    sections.push(current);
  }

  return sections;
}
