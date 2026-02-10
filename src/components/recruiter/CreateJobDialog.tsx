import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateJob } from "@/hooks/use-jobs";
import { createJobSchema, type CreateJobInput } from "@/lib/validations";
import { useToast } from "@/hooks/use-toast";

interface CreateJobDialogProps {
  open: boolean;
  onClose: () => void;
}

const EMPLOYMENT_TYPES = [
  { value: "full_time", label: "Full Time" },
  { value: "part_time", label: "Part Time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
  { value: "freelance", label: "Freelance" },
];

const EXPERIENCE_LEVELS = [
  { value: "entry", label: "Entry Level" },
  { value: "mid", label: "Mid Level" },
  { value: "senior", label: "Senior" },
  { value: "lead", label: "Lead" },
  { value: "executive", label: "Executive" },
];

interface DescSection {
  id: string;
  title: string;
  items: string[];
}

const DEFAULT_SECTIONS: DescSection[] = [
  { id: "about", title: "About the Role", items: [""] },
  { id: "resp", title: "Responsibilities", items: ["", "", ""] },
  { id: "req", title: "Requirements", items: ["", "", ""] },
  { id: "nice", title: "Nice to Have", items: ["", ""] },
];

function buildMarkdown(sections: DescSection[]): string {
  return sections
    .filter(s => s.items.some(i => i.trim()))
    .map(s => {
      const heading = `## ${s.title}`;
      if (s.id === "about") {
        return `${heading}\n${s.items[0]?.trim() || ""}`;
      }
      const bullets = s.items
        .filter(i => i.trim())
        .map(i => `- ${i.trim()}`)
        .join("\n");
      return `${heading}\n${bullets}`;
    })
    .join("\n\n");
}

export function CreateJobDialog({ open, onClose }: CreateJobDialogProps) {
  const createJob = useCreateJob();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [sections, setSections] = useState<DescSection[]>(
    DEFAULT_SECTIONS.map(s => ({ ...s, items: [...s.items] }))
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
    setValue,
  } = useForm<CreateJobInput>({
    resolver: zodResolver(createJobSchema),
    defaultValues: {
      employment_type: "full_time",
      experience_level: "mid",
      salary_currency: "USD",
    },
  });

  const updateItem = (sectionId: string, index: number, value: string) => {
    setSections(prev =>
      prev.map(s =>
        s.id === sectionId
          ? { ...s, items: s.items.map((item, i) => (i === index ? value : item)) }
          : s
      )
    );
  };

  const addItem = (sectionId: string) => {
    setSections(prev =>
      prev.map(s => (s.id === sectionId ? { ...s, items: [...s.items, ""] } : s))
    );
  };

  const removeItem = (sectionId: string, index: number) => {
    setSections(prev =>
      prev.map(s =>
        s.id === sectionId && s.items.length > 1
          ? { ...s, items: s.items.filter((_, i) => i !== index) }
          : s
      )
    );
  };

  const goToStep = (target: number) => {
    if (step === 2 && target > 2) {
      setValue("description", buildMarkdown(sections));
    }
    setStep(target);
  };

  const onSubmit = async (data: CreateJobInput) => {
    try {
      const desc = buildMarkdown(sections);
      const skillsArray = data.skills
        ? data.skills.split(",").map(s => s.trim()).filter(Boolean)
        : [];

      await createJob.mutateAsync({
        title: data.title,
        description: desc || null,
        department: data.department || null,
        location: data.location || null,
        employment_type: data.employment_type,
        experience_level: data.experience_level,
        skills: skillsArray,
        salary_min: data.salary_min ?? null,
        salary_max: data.salary_max ?? null,
        salary_currency: data.salary_currency,
        status: "draft",
      });

      toast({ title: "Job created", description: "Your job has been created as a draft." });
      reset();
      setStep(1);
      setSections(DEFAULT_SECTIONS.map(s => ({ ...s, items: [...s.items] })));
      onClose();
    } catch (err) {
      toast({ title: "Error", description: "Failed to create job. Please try again.", variant: "destructive" });
    }
  };

  const handleClose = () => {
    reset();
    setStep(1);
    setSections(DEFAULT_SECTIONS.map(s => ({ ...s, items: [...s.items] })));
    onClose();
  };

  if (!open) return null;

  const descPreview = buildMarkdown(sections);
  const sectionsFilled = sections.filter(s => s.items.some(i => i.trim())).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={handleClose} />
      <div className="relative z-50 w-full max-w-2xl border border-border bg-background shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold">Create New Job</h2>
            <p className="text-sm text-muted-foreground">
              {step === 1 ? "Job details" : step === 2 ? "Describe the role" : "Review & create"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Step indicators */}
            <div className="flex gap-1.5">
              {[1, 2, 3].map(s => (
                <div
                  key={s}
                  className={`h-1.5 w-6 rounded-full transition-colors ${
                    s <= step ? "bg-foreground" : "bg-border"
                  }`}
                />
              ))}
            </div>
            <button onClick={handleClose} className="text-muted-foreground hover:text-foreground">
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit, (errs) => {
          console.error("Form validation errors:", errs);
          if (errs.title) {
            toast({ title: "Validation error", description: errs.title.message || "Job title is required", variant: "destructive" });
            setStep(1);
          }
        })}>
          <div className="max-h-[65vh] overflow-y-auto px-6 py-5 space-y-5">
            <div className={step === 1 ? "space-y-5" : "hidden"}>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Job Title *</label>
                  <Input {...register("title")} placeholder="e.g. Backend Engineer" />
                  {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Department</label>
                    <Input {...register("department")} placeholder="e.g. Engineering" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Location</label>
                    <Input {...register("location")} placeholder="e.g. Remote, San Francisco" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Employment Type</label>
                    <select
                      {...register("employment_type")}
                      className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {EMPLOYMENT_TYPES.map(t => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Experience Level</label>
                    <select
                      {...register("experience_level")}
                      className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {EXPERIENCE_LEVELS.map(l => (
                        <option key={l.value} value={l.value}>{l.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Skills</label>
                  <Input {...register("skills")} placeholder="e.g. React, Node.js, PostgreSQL (comma separated)" />
                  <p className="text-xs text-muted-foreground">Shown as tags on the public job page</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Salary Range (optional)</label>
                  <div className="grid grid-cols-3 gap-3">
                    <Input {...register("salary_min")} type="number" placeholder="Min" />
                    <Input {...register("salary_max")} type="number" placeholder="Max" />
                    <select
                      {...register("salary_currency")}
                      className="border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="INR">INR</option>
                    </select>
                  </div>
                </div>
            </div>

            <div className={step === 2 ? "space-y-5" : "hidden"}>
                <p className="text-xs text-muted-foreground">
                  Fill in each section below. This is exactly what candidates will see on the public job page.
                </p>

                {sections.map(section => (
                  <div key={section.id} className="space-y-2">
                    <label className="text-sm font-medium">{section.title}</label>

                    {section.id === "about" ? (
                      <textarea
                        value={section.items[0] || ""}
                        onChange={e => updateItem(section.id, 0, e.target.value)}
                        rows={3}
                        placeholder="Describe what this role is about and why it matters..."
                        className="w-full border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
                      />
                    ) : (
                      <div className="space-y-2">
                        {section.items.map((item, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <span className="text-muted-foreground text-xs mt-0.5">•</span>
                            <Input
                              value={item}
                              onChange={e => updateItem(section.id, i, e.target.value)}
                              placeholder={
                                section.id === "resp"
                                  ? "e.g. Design and implement scalable APIs"
                                  : section.id === "req"
                                  ? "e.g. 3+ years of backend experience"
                                  : "e.g. Experience with cloud platforms"
                              }
                              className="flex-1"
                            />
                            {section.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItem(section.id, i)}
                                className="text-muted-foreground hover:text-destructive p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => addItem(section.id)}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors pt-1"
                        >
                          <Plus className="h-3 w-3" />
                          Add item
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>

            <div className={step === 3 ? "space-y-5" : "hidden"}>
                <div className="border border-border bg-secondary p-4 space-y-3">
                  <h3 className="text-sm font-medium">Review before creating</h3>
                  <dl className="space-y-2 text-sm">
                    <SummaryRow label="Title" value={watch("title")} />
                    <SummaryRow label="Department" value={watch("department")} />
                    <SummaryRow label="Location" value={watch("location")} />
                    <SummaryRow
                      label="Type"
                      value={EMPLOYMENT_TYPES.find(t => t.value === watch("employment_type"))?.label}
                    />
                    <SummaryRow
                      label="Experience"
                      value={EXPERIENCE_LEVELS.find(l => l.value === watch("experience_level"))?.label}
                    />
                    <SummaryRow label="Skills" value={watch("skills")} truncate />
                    {(watch("salary_min") || watch("salary_max")) && (
                      <SummaryRow
                        label="Salary"
                        value={`${watch("salary_currency")} ${watch("salary_min") || "?"} – ${watch("salary_max") || "?"}`}
                      />
                    )}
                    <SummaryRow label="Description" value={`${sectionsFilled} of ${sections.length} sections filled`} />
                    <SummaryRow label="Pipeline" value="Default (5 stages)" />
                  </dl>
                </div>

                {descPreview && (
                  <div className="border border-border p-4 space-y-3">
                    <h3 className="text-sm font-medium">Job description preview</h3>
                    <div className="text-sm text-muted-foreground space-y-3">
                      {sections
                        .filter(s => s.items.some(i => i.trim()))
                        .map(s => (
                          <div key={s.id}>
                            <p className="font-medium text-foreground text-xs uppercase tracking-wide mb-1">{s.title}</p>
                            {s.id === "about" ? (
                              <p className="text-sm leading-relaxed">{s.items[0]}</p>
                            ) : (
                              <ul className="space-y-0.5">
                                {s.items.filter(i => i.trim()).map((item, i) => (
                                  <li key={i} className="flex items-start gap-2 text-sm">
                                    <span className="mt-1.5 h-1 w-1 rounded-full bg-muted-foreground flex-shrink-0" />
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  The job will be created as a <strong>draft</strong>. You can edit and publish it from the Jobs page.
                </p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-border px-6 py-4">
            {step === 1 && (
              <>
                <Button type="button" variant="outline" onClick={handleClose}>Cancel</Button>
                <Button type="button" onClick={() => goToStep(2)}>Next</Button>
              </>
            )}
            {step === 2 && (
              <>
                <Button type="button" variant="outline" onClick={() => goToStep(1)}>Back</Button>
                <Button type="button" onClick={() => goToStep(3)}>Next</Button>
              </>
            )}
            {step === 3 && (
              <>
                <Button type="button" variant="outline" onClick={() => goToStep(2)}>Back</Button>
                <Button type="submit" disabled={createJob.isPending}>
                  {createJob.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Job
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function SummaryRow({ label, value, truncate }: { label: string; value?: string | null; truncate?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`font-medium ${truncate ? "text-right max-w-[60%] truncate" : ""}`}>
        {value || "—"}
      </dd>
    </div>
  );
}
