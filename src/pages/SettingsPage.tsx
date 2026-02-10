import { useState, useEffect } from "react";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Save, Upload } from "lucide-react";
import { useOrgSettings, useUpdateOrgSettings, useOrganization, useUpdateOrganization } from "@/hooks/use-org-owner";
import { useTenant } from "@/contexts/TenantContext";
import { toast } from "sonner";

function SettingsRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 py-3.5 border-b last:border-b-0">
      <span className="text-sm font-medium">{label}</span>
      <div className="w-64">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  const { organization } = useTenant();
  const { data: settings, isLoading: settingsLoading } = useOrgSettings();
  const { data: orgData } = useOrganization();
  const updateSettings = useUpdateOrgSettings();
  const updateOrg = useUpdateOrganization();

  // Local state for form
  const [companyName, setCompanyName] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [defaultInterviewType, setDefaultInterviewType] = useState<"text" | "voice" | "video">("text");
  const [interviewDuration, setInterviewDuration] = useState(30);
  const [autoSchedule, setAutoSchedule] = useState(false);
  const [emailOnApplication, setEmailOnApplication] = useState(true);
  const [emailOnComplete, setEmailOnComplete] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [rejectionTemplate, setRejectionTemplate] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Initialize form with data
  useEffect(() => {
    if (organization) setCompanyName(organization.name);
    if (settings) {
      setCompanyDescription(settings.branding?.company_description || "");
      setTimezone(settings.timezone || "UTC");
      setDefaultInterviewType(settings.interview_config?.default_type || "text");
      setInterviewDuration(settings.interview_config?.max_duration_minutes || 30);
      setAutoSchedule(settings.interview_config?.auto_schedule || false);
      setEmailOnApplication(settings.notification_prefs?.email_on_application ?? true);
      setEmailOnComplete(settings.notification_prefs?.email_on_interview_complete ?? true);
      setWeeklyDigest(settings.notification_prefs?.weekly_digest ?? true);
      setRejectionTemplate(settings.rejection_email_template || "");
    }
  }, [organization, settings]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Update organization name if changed
      if (companyName !== organization?.name) {
        await updateOrg.mutateAsync({ name: companyName });
      }

      // Update settings
      await updateSettings.mutateAsync({
        branding: {
          logo_url: settings?.branding?.logo_url || null,
          primary_color: settings?.branding?.primary_color || "#000000",
          company_description: companyDescription || null,
        },
        timezone,
        interview_config: {
          default_type: defaultInterviewType,
          expiry_hours: settings?.interview_config?.expiry_hours || 72,
          auto_schedule: autoSchedule,
          max_duration_minutes: interviewDuration,
        },
        notification_prefs: {
          email_on_application: emailOnApplication,
          email_on_interview_complete: emailOnComplete,
          email_on_stage_change: settings?.notification_prefs?.email_on_stage_change ?? false,
          weekly_digest: weeklyDigest,
        },
        rejection_email_template: rejectionTemplate,
      });

      toast.success("Settings saved successfully");
    } catch (error) {
      toast.error("Failed to save settings");
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  if (settingsLoading) {
    return (
      <>
        <TopBar title="Settings" />
        <main className="p-6 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar title="Settings" />
      <main className="p-6 space-y-10">
        {/* Save Button */}
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving} className="gap-2">
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </Button>
        </div>

        {/* Organization Profile */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Organization Profile
          </h2>
          <div className="border rounded-md">
            <SettingsRow label="Company name">
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-8 text-sm"
              />
            </SettingsRow>
            <SettingsRow label="Logo">
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                <Upload className="h-3.5 w-3.5" />
                Upload
              </Button>
            </SettingsRow>
            <div className="px-4 py-3.5 border-b">
              <span className="text-sm font-medium block mb-2">Career page description</span>
              <Textarea
                value={companyDescription}
                onChange={(e) => setCompanyDescription(e.target.value)}
                placeholder="Tell candidates about your company..."
                className="text-sm min-h-[80px]"
              />
            </div>
            <SettingsRow label="Default timezone">
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Asia/Kolkata">IST (UTC+5:30)</SelectItem>
                  <SelectItem value="America/Los_Angeles">PST (UTC-8)</SelectItem>
                  <SelectItem value="America/New_York">EST (UTC-5)</SelectItem>
                  <SelectItem value="UTC">UTC</SelectItem>
                  <SelectItem value="Europe/London">GMT (UTC+0)</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
          </div>
        </section>

        {/* Interview Defaults */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Interview Defaults
          </h2>
          <div className="border rounded-md">
            <SettingsRow label="Default interview type">
              <Select value={defaultInterviewType} onValueChange={(v) => setDefaultInterviewType(v as "text" | "voice" | "video")}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text Chat</SelectItem>
                  <SelectItem value="voice">Voice Only</SelectItem>
                  <SelectItem value="video">Video Interview</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
            <SettingsRow label="Default interview duration">
              <Select value={String(interviewDuration)} onValueChange={(v) => setInterviewDuration(Number(v))}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
            <SettingsRow label="Auto-schedule interviews">
              <div className="flex justify-end">
                <Switch checked={autoSchedule} onCheckedChange={setAutoSchedule} />
              </div>
            </SettingsRow>
          </div>
        </section>

        {/* Notifications */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Notifications
          </h2>
          <div className="border rounded-md">
            <SettingsRow label="Email on new application">
              <div className="flex justify-end">
                <Switch checked={emailOnApplication} onCheckedChange={setEmailOnApplication} />
              </div>
            </SettingsRow>
            <SettingsRow label="Email on interview complete">
              <div className="flex justify-end">
                <Switch checked={emailOnComplete} onCheckedChange={setEmailOnComplete} />
              </div>
            </SettingsRow>
            <SettingsRow label="Weekly digest email">
              <div className="flex justify-end">
                <Switch checked={weeklyDigest} onCheckedChange={setWeeklyDigest} />
              </div>
            </SettingsRow>
          </div>
        </section>

        {/* Rejection Email Template */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
            Rejection Email Template
          </h2>
          <div className="border rounded-md p-4">
            <Textarea
              value={rejectionTemplate}
              onChange={(e) => setRejectionTemplate(e.target.value)}
              placeholder="Thank you for your interest in the position..."
              className="text-sm min-h-[120px]"
            />
            <p className="text-xs text-muted-foreground mt-2">
              This template will be used when rejecting candidates.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
