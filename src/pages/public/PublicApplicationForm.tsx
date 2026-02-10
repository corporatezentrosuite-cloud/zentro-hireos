import { useState } from "react";
import { ArrowLeft, Check, Upload, X, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";
import type { Job } from "@/lib/types";

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface PublicApplicationFormProps {
  job: Job & { organization: { name: string; logo_url: string | null } };
  onBack: () => void;
  onSubmit: (statusToken: string) => void;
}

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  currentTitle: string;
  yearsExperience: string;
  skills: string[];
  currentEmployer: string;
  experiences: Experience[];
  education: Education[];
  resumeFile: File | null;
  linkedin: string;
  portfolio: string;
  additionalNotes: string;
}

interface Experience {
  id: string;
  company: string;
  title: string;
  duration: string;
}

interface Education {
  id: string;
  institution: string;
  degree: string;
  year: string;
}

const TOTAL_STEPS = 5;

export default function PublicApplicationForm({ job, onBack, onSubmit }: PublicApplicationFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skillInput, setSkillInput] = useState("");
  const [formData, setFormData] = useState<FormData>({
    firstName: "", lastName: "", email: "", phone: "",
    currentTitle: "", yearsExperience: "", skills: [],
    currentEmployer: "", experiences: [], education: [],
    resumeFile: null, linkedin: "", portfolio: "", additionalNotes: "",
  });

  const updateField = (field: keyof FormData, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addSkill = (skill: string) => {
    if (skill.trim() && !formData.skills.includes(skill.trim())) {
      updateField("skills", [...formData.skills, skill.trim()]);
      setSkillInput("");
    }
  };

  const removeSkill = (s: string) => {
    updateField("skills", formData.skills.filter((x) => x !== s));
  };

  const addExperience = () => {
    updateField("experiences", [
      ...formData.experiences,
      { id: generateId(), company: "", title: "", duration: "" },
    ]);
  };

  const updateExperience = (id: string, field: keyof Experience, value: string) => {
    updateField("experiences", formData.experiences.map((e) =>
      e.id === id ? { ...e, [field]: value } : e
    ));
  };

  const removeExperience = (id: string) => {
    updateField("experiences", formData.experiences.filter((e) => e.id !== id));
  };

  const addEducation = () => {
    updateField("education", [
      ...formData.education,
      { id: generateId(), institution: "", degree: "", year: "" },
    ]);
  };

  const updateEducation = (id: string, field: keyof Education, value: string) => {
    updateField("education", formData.education.map((e) =>
      e.id === id ? { ...e, [field]: value } : e
    ));
  };

  const removeEducation = (id: string) => {
    updateField("education", formData.education.filter((e) => e.id !== id));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      updateField("resumeFile", e.target.files[0]);
    }
  };

  const handleSubmit = async () => {
    if (!formData.firstName || !formData.lastName || !formData.email) {
      setError("Please fill in all required fields.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let resumeUrl: string | null = null;

      // Upload resume if provided
      if (formData.resumeFile) {
        const ext = formData.resumeFile.name.split(".").pop();
        const path = `${job.organization_id}/${job.id}/${generateId()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("resumes")
          .upload(path, formData.resumeFile);

        if (uploadError) throw new Error("Resume upload failed: " + uploadError.message);
        resumeUrl = path;
      }

      const statusToken = generateId().replace(/-/g, "").slice(0, 20);

      // Get the first pipeline stage (Applied)
      const { data: stages } = await supabase
        .from("pipeline_stages")
        .select("id")
        .eq("job_id", job.id)
        .order("stage_order")
        .limit(1);

      const firstStageId = stages?.[0]?.id ?? null;

      // Build resume_data JSON
      const resumeData = {
        current_title: formData.currentTitle,
        years_experience: formData.yearsExperience,
        skills: formData.skills,
        current_employer: formData.currentEmployer,
        experiences: formData.experiences.map(({ id, ...rest }) => rest),
        education: formData.education.map(({ id, ...rest }) => rest),
        linkedin: formData.linkedin,
        portfolio: formData.portfolio,
        additional_notes: formData.additionalNotes,
      };

      // Create candidate
      const { data: candidate, error: candidateError } = await supabase
        .from("candidates")
        .insert({
          organization_id: job.organization_id,
          job_id: job.id,
          first_name: formData.firstName,
          last_name: formData.lastName,
          email: formData.email,
          phone: formData.phone || null,
          resume_url: resumeUrl,
          resume_data: resumeData,
          source: "public_application",
          status: "applied",
          current_stage_id: firstStageId,
          status_token: statusToken,
        })
        .select("id")
        .single();

      if (candidateError) throw candidateError;

      // Create candidate_pipeline entry for the first stage
      if (firstStageId && candidate) {
        await supabase.from("candidate_pipeline").insert({
          candidate_id: candidate.id,
          stage_id: firstStageId,
          organization_id: job.organization_id,
          entered_at: new Date().toISOString(),
        });
      }

      // Resume filter is now triggered in batch when the recruiter pauses the job
      // (via pipeline-auto-filter edge function), not per-application

      onSubmit(statusToken);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => { if (currentStep < TOTAL_STEPS) setCurrentStep(currentStep + 1); };
  const prevStep = () => { if (currentStep > 1) setCurrentStep(currentStep - 1); };
  const progressPercentage = (currentStep / TOTAL_STEPS) * 100;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border">
        <div className="max-w-form mx-auto px-6 py-4">
          <button
            onClick={currentStep === 1 ? onBack : prevStep}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3"
          >
            <ArrowLeft className="h-4 w-4" />
            {currentStep === 1 ? "Back to job" : "Previous step"}
          </button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">{job.title}</h1>
            <p className="text-sm text-muted-foreground">
              {job.organization.name} · Takes about 2-3 minutes
            </p>
          </div>
        </div>
        <div className="h-0.5 bg-muted">
          <div
            className="h-full bg-foreground transition-all duration-300 ease-out"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </header>

      {/* Main */}
      <main className="max-w-form mx-auto px-6 py-8">
        <div className="animate-slide-in" key={currentStep}>
          {currentStep === 1 && <StepPersonal formData={formData} updateField={updateField} />}
          {currentStep === 2 && (
            <StepProfessional
              formData={formData} updateField={updateField}
              skillInput={skillInput} setSkillInput={setSkillInput}
              addSkill={addSkill} removeSkill={removeSkill}
            />
          )}
          {currentStep === 3 && (
            <StepExperience
              formData={formData}
              addExperience={addExperience} updateExperience={updateExperience} removeExperience={removeExperience}
              addEducation={addEducation} updateEducation={updateEducation} removeEducation={removeEducation}
            />
          )}
          {currentStep === 4 && (
            <StepAttachments formData={formData} updateField={updateField} handleFileUpload={handleFileUpload} />
          )}
          {currentStep === 5 && <StepReview formData={formData} />}
        </div>

        {error && (
          <div className="mt-4 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}
      </main>

      {/* Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border p-4">
        <div className="max-w-form mx-auto flex justify-between items-center">
          <p className="text-sm text-muted-foreground">Step {currentStep} of {TOTAL_STEPS}</p>
          {currentStep < TOTAL_STEPS ? (
            <Button onClick={nextStep} className="animate-press">Continue</Button>
          ) : (
            <Button onClick={handleSubmit} disabled={isSubmitting} className="animate-press">
              {isSubmitting ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting...</>
              ) : (
                "Submit Application"
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Step Components ──

function StepPersonal({ formData, updateField }: { formData: FormData; updateField: (f: keyof FormData, v: unknown) => void }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-section-title text-foreground mb-1">Personal Information</h2>
        <p className="text-helper text-muted-foreground">Let's start with your basic details</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="First name *" value={formData.firstName} onChange={(v) => updateField("firstName", v)} placeholder="John" />
        <Field label="Last name *" value={formData.lastName} onChange={(v) => updateField("lastName", v)} placeholder="Doe" />
      </div>
      <Field label="Email *" type="email" value={formData.email} onChange={(v) => updateField("email", v)} placeholder="john@example.com" />
      <Field label="Phone" type="tel" value={formData.phone} onChange={(v) => updateField("phone", v)} placeholder="+1 (555) 000-0000" />
    </div>
  );
}

function StepProfessional({ formData, updateField, skillInput, setSkillInput, addSkill, removeSkill }: {
  formData: FormData; updateField: (f: keyof FormData, v: unknown) => void;
  skillInput: string; setSkillInput: (v: string) => void;
  addSkill: (s: string) => void; removeSkill: (s: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-section-title text-foreground mb-1">Professional Information</h2>
        <p className="text-helper text-muted-foreground">Tell us about your current role</p>
      </div>
      <Field label="Current job title" value={formData.currentTitle} onChange={(v) => updateField("currentTitle", v)} placeholder="Senior Backend Engineer" />
      <Field label="Years of experience" type="number" value={formData.yearsExperience} onChange={(v) => updateField("yearsExperience", v)} placeholder="5" />
      <div className="space-y-2">
        <Label className="text-label uppercase text-muted-foreground">Skills</Label>
        <div className="flex gap-2">
          <Input value={skillInput} onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(skillInput); } }}
            placeholder="Type a skill and press Enter" className="flex-1" />
          <Button type="button" variant="outline" onClick={() => addSkill(skillInput)}>Add</Button>
        </div>
        {formData.skills.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {formData.skills.map((skill) => (
              <span key={skill} className="inline-flex items-center gap-1 px-3 py-1 bg-muted text-foreground text-sm rounded-full">
                {skill}
                <button onClick={() => removeSkill(skill)} className="hover:text-destructive"><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
        )}
      </div>
      <Field label="Current employer" value={formData.currentEmployer} onChange={(v) => updateField("currentEmployer", v)} placeholder="Company Inc." />
    </div>
  );
}

function StepExperience({ formData, addExperience, updateExperience, removeExperience, addEducation, updateEducation, removeEducation }: {
  formData: FormData;
  addExperience: () => void; updateExperience: (id: string, f: keyof Experience, v: string) => void; removeExperience: (id: string) => void;
  addEducation: () => void; updateEducation: (id: string, f: keyof Education, v: string) => void; removeEducation: (id: string) => void;
}) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-section-title text-foreground mb-1">Experience & Education</h2>
        <p className="text-helper text-muted-foreground">Add your relevant background</p>
      </div>
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-foreground">Experience</h3>
        {formData.experiences.map((exp) => (
          <div key={exp.id} className="p-4 border border-border rounded-lg space-y-3 animate-fade-in">
            <div className="flex justify-between items-start">
              <p className="text-sm font-medium text-muted-foreground">Work Experience</p>
              <button onClick={() => removeExperience(exp.id)} className="text-muted-foreground hover:text-destructive"><X className="h-4 w-4" /></button>
            </div>
            <Input placeholder="Company" value={exp.company} onChange={(e) => updateExperience(exp.id, "company", e.target.value)} />
            <Input placeholder="Job Title" value={exp.title} onChange={(e) => updateExperience(exp.id, "title", e.target.value)} />
            <Input placeholder="Duration (e.g., 2020-2023)" value={exp.duration} onChange={(e) => updateExperience(exp.id, "duration", e.target.value)} />
          </div>
        ))}
        <button onClick={addExperience} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <Plus className="h-4 w-4" /> Add Experience
        </button>
      </div>
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-foreground">Education</h3>
        {formData.education.map((edu) => (
          <div key={edu.id} className="p-4 border border-border rounded-lg space-y-3 animate-fade-in">
            <div className="flex justify-between items-start">
              <p className="text-sm font-medium text-muted-foreground">Education</p>
              <button onClick={() => removeEducation(edu.id)} className="text-muted-foreground hover:text-destructive"><X className="h-4 w-4" /></button>
            </div>
            <Input placeholder="Institution" value={edu.institution} onChange={(e) => updateEducation(edu.id, "institution", e.target.value)} />
            <Input placeholder="Degree" value={edu.degree} onChange={(e) => updateEducation(edu.id, "degree", e.target.value)} />
            <Input placeholder="Year" value={edu.year} onChange={(e) => updateEducation(edu.id, "year", e.target.value)} />
          </div>
        ))}
        <button onClick={addEducation} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <Plus className="h-4 w-4" /> Add Education
        </button>
      </div>
    </div>
  );
}

function StepAttachments({ formData, updateField, handleFileUpload }: {
  formData: FormData; updateField: (f: keyof FormData, v: unknown) => void;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-section-title text-foreground mb-1">Attachments</h2>
        <p className="text-helper text-muted-foreground">Upload your resume and add links</p>
      </div>
      <div className="space-y-2">
        <Label className="text-label uppercase text-muted-foreground">Resume</Label>
        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-foreground transition-colors">
          {formData.resumeFile ? (
            <div className="flex items-center gap-2 text-foreground">
              <Check className="h-5 w-5" />
              <span className="text-sm">{formData.resumeFile.name}</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Upload className="h-6 w-6" />
              <span className="text-sm">Drop your resume here or click to upload</span>
              <span className="text-xs">PDF, DOC, DOCX (max 10MB)</span>
            </div>
          )}
          <input type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={handleFileUpload} />
        </label>
      </div>
      <Field label="LinkedIn profile" value={formData.linkedin} onChange={(v) => updateField("linkedin", v)} placeholder="https://linkedin.com/in/yourprofile" />
      <Field label="Portfolio / Website" value={formData.portfolio} onChange={(v) => updateField("portfolio", v)} placeholder="https://yourportfolio.com" />
      <div className="space-y-2">
        <Label className="text-label uppercase text-muted-foreground">Additional notes</Label>
        <Textarea value={formData.additionalNotes} onChange={(e) => updateField("additionalNotes", e.target.value)}
          placeholder="Anything else you'd like us to know?" className="min-h-[100px] resize-none" />
      </div>
    </div>
  );
}

function StepReview({ formData }: { formData: FormData }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-section-title text-foreground mb-1">Review Your Application</h2>
        <p className="text-helper text-muted-foreground">Please confirm your details before submitting</p>
      </div>
      <div className="bg-card border border-border rounded-lg divide-y divide-border">
        <ReviewSection title="Personal Information">
          <ReviewItem label="Name" value={`${formData.firstName} ${formData.lastName}`} />
          <ReviewItem label="Email" value={formData.email} />
          <ReviewItem label="Phone" value={formData.phone} />
        </ReviewSection>
        <ReviewSection title="Professional Information">
          <ReviewItem label="Current Title" value={formData.currentTitle} />
          <ReviewItem label="Experience" value={formData.yearsExperience ? `${formData.yearsExperience} years` : ""} />
          <ReviewItem label="Skills" value={formData.skills.join(", ") || "—"} />
          <ReviewItem label="Current Employer" value={formData.currentEmployer} />
        </ReviewSection>
        <ReviewSection title="Experience & Education">
          <ReviewItem label="Experience" value={formData.experiences.length ? `${formData.experiences.length} position(s)` : "—"} />
          <ReviewItem label="Education" value={formData.education.length ? `${formData.education.length} entry(ies)` : "—"} />
        </ReviewSection>
        <ReviewSection title="Attachments">
          <ReviewItem label="Resume" value={formData.resumeFile?.name || "Not uploaded"} />
          <ReviewItem label="LinkedIn" value={formData.linkedin || "—"} />
          <ReviewItem label="Portfolio" value={formData.portfolio || "—"} />
        </ReviewSection>
      </div>
    </div>
  );
}

// ── Shared helpers ──

function Field({ label, value, onChange, placeholder, type = "text" }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-label uppercase text-muted-foreground">{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

function ReviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="p-4">
      <h3 className="text-sm font-medium text-foreground mb-3">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground font-medium">{value || "—"}</span>
    </div>
  );
}
