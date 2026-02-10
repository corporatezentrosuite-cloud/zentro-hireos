import { TopBar } from "@/components/TopBar";
import { GripVertical, Zap, User, Filter, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOrgSettings, useUpdateOrgSettings } from "@/hooks/use-org-owner";
import { useState, useEffect } from "react";
import { toast } from "sonner";

interface PipelineStage {
  name: string;
  type: string;
  order: number;
}

const stageTypeIcons: Record<string, typeof Zap> = {
  ai_interview: Zap,
  apply: User,
  resume_filter: Filter,
  human_interview: User,
  offer: User,
};

const stageTypeLabels: Record<string, string> = {
  apply: "Manual",
  resume_filter: "Auto Filter",
  ai_interview: "AI Automated",
  human_interview: "Manual",
  offer: "Manual",
};

const stageDescriptions: Record<string, string> = {
  apply: "Candidates submit application",
  resume_filter: "Automatic resume screening",
  ai_interview: "Automated AI-powered interview",
  human_interview: "Panel or 1:1 interview",
  offer: "Final offer stage",
};

export default function WorkflowPage() {
  const { data: settings, isLoading } = useOrgSettings();
  const updateSettings = useUpdateOrgSettings();
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (settings?.default_pipeline) {
      setStages([...settings.default_pipeline].sort((a, b) => a.order - b.order));
    } else {
      // Default pipeline if none exists
      setStages([
        { name: "Applied", type: "apply", order: 0 },
        { name: "Resume Filter", type: "resume_filter", order: 1 },
        { name: "AI Interview", type: "ai_interview", order: 2 },
        { name: "Human Interview", type: "human_interview", order: 3 },
        { name: "Offer", type: "offer", order: 4 },
      ]);
    }
  }, [settings]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateSettings.mutateAsync({
        default_pipeline: stages.map((s, i) => ({ ...s, order: i })),
      });
      toast.success("Workflow saved successfully");
    } catch (error) {
      toast.error("Failed to save workflow");
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <TopBar title="Workflow" />
        <main className="p-6 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar title="Workflow" />
      <main className="p-6">
        <div className="flex items-center justify-between mb-6">
          <p className="text-sm text-muted-foreground">
            Configure your default hiring pipeline stages. This template will be applied to new jobs.
          </p>
          <Button onClick={handleSave} disabled={isSaving} className="gap-2">
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </Button>
        </div>

        <div className="max-w-xl space-y-px bg-border rounded-md overflow-hidden">
          {stages.map((stage, i) => {
            const Icon = stageTypeIcons[stage.type] || User;
            return (
              <div
                key={stage.type}
                className="flex items-center gap-4 bg-background px-5 py-4 group"
              >
                <GripVertical className="h-4 w-4 text-muted-foreground/40 cursor-grab" />
                <div className="flex h-8 w-8 items-center justify-center border rounded">
                  <span className="text-xs font-medium text-muted-foreground">{i + 1}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{stage.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {stageDescriptions[stage.type] || "Custom stage"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {stageTypeLabels[stage.type] || "Custom"}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground mt-4 max-w-xl">
          Note: Drag and drop reordering coming soon. Changes to the default pipeline will only affect new jobs.
        </p>
      </main>
    </>
  );
}
