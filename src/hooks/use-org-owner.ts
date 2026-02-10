import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useTenant } from "@/contexts/TenantContext";

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export interface OrgStats {
  activeJobs: number;
  totalCandidates: number;
  candidatesThisWeek: number;
  interviewsToday: number;
  interviewsThisWeek: number;
  completedInterviews: number;
  pendingReview: number;
  shortlisted: number;
}

export interface PipelineSnapshot {
  stage: string;
  stageType: string;
  count: number;
}

export interface OrganizationSettings {
  id: string;
  organization_id: string;
  interview_config: {
    default_type: "text" | "voice" | "video";
    expiry_hours: number;
    auto_schedule: boolean;
    max_duration_minutes: number;
  };
  branding: {
    logo_url: string | null;
    primary_color: string;
    company_description: string | null;
  };
  notification_prefs: {
    email_on_application: boolean;
    email_on_interview_complete: boolean;
    email_on_stage_change: boolean;
    weekly_digest: boolean;
  };
  default_pipeline: Array<{
    name: string;
    type: string;
    order: number;
  }>;
  rejection_email_template: string;
  timezone: string;
}

export interface TeamMember {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: "org_owner" | "recruiter";
  department: string;
  status: "active" | "inactive" | "invited";
  jobs_access: "all" | "assigned";
  created_at: string;
  last_active?: string;
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  user_id: string | null;
}

// ─────────────────────────────────────────────────────────────
// Org Stats Hook
// ─────────────────────────────────────────────────────────────

export function useOrgStats() {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["org-stats", organizationId],
    queryFn: async (): Promise<OrgStats> => {
      if (!organizationId) throw new Error("No organization");

      const now = new Date();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);

      // Parallel queries for efficiency
      const [
        jobsRes,
        candidatesRes,
        candidatesWeekRes,
        interviewsTodayRes,
        interviewsWeekRes,
        completedRes,
        pendingReviewRes,
      ] = await Promise.all([
        // Active jobs
        supabase
          .from("jobs")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .eq("status", "open"),
        // Total candidates
        supabase
          .from("candidates")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
        // Candidates this week
        supabase
          .from("candidates")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .gte("created_at", startOfWeek.toISOString()),
        // Interviews today
        supabase
          .from("interviews")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .gte("started_at", startOfDay.toISOString()),
        // Interviews this week
        supabase
          .from("interviews")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .gte("started_at", startOfWeek.toISOString()),
        // Completed interviews
        supabase
          .from("interviews")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .eq("status", "completed"),
        // Pending review (completed interviews without evaluation viewed)
        supabase
          .from("evaluations")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
      ]);

      // Shortlisted - candidates in offer stage
      const { data: offerStages } = await supabase
        .from("pipeline_stages")
        .select("id")
        .eq("stage_type", "offer");

      let shortlisted = 0;
      if (offerStages && offerStages.length > 0) {
        const stageIds = offerStages.map((s) => s.id);
        const { count } = await supabase
          .from("candidate_pipeline")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .in("stage_id", stageIds)
          .is("exited_at", null);
        shortlisted = count || 0;
      }

      return {
        activeJobs: jobsRes.count || 0,
        totalCandidates: candidatesRes.count || 0,
        candidatesThisWeek: candidatesWeekRes.count || 0,
        interviewsToday: interviewsTodayRes.count || 0,
        interviewsThisWeek: interviewsWeekRes.count || 0,
        completedInterviews: completedRes.count || 0,
        pendingReview: pendingReviewRes.count || 0,
        shortlisted,
      };
    },
    enabled: !!organizationId,
    staleTime: 30_000, // 30 seconds
  });
}

// ─────────────────────────────────────────────────────────────
// Pipeline Snapshot Hook
// ─────────────────────────────────────────────────────────────

export function usePipelineSnapshot() {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["pipeline-snapshot", organizationId],
    queryFn: async (): Promise<PipelineSnapshot[]> => {
      if (!organizationId) throw new Error("No organization");

      // Get all stages for this org
      const { data: stages } = await supabase
        .from("pipeline_stages")
        .select("id, name, stage_type, stage_order")
        .order("stage_order");

      if (!stages) return [];

      // Get counts per stage
      const stageIds = stages.map((s) => s.id);
      const { data: pipeline } = await supabase
        .from("candidate_pipeline")
        .select("stage_id")
        .eq("organization_id", organizationId)
        .in("stage_id", stageIds)
        .is("exited_at", null);

      // Count per stage
      const counts: Record<string, number> = {};
      (pipeline || []).forEach((p) => {
        counts[p.stage_id] = (counts[p.stage_id] || 0) + 1;
      });

      // Aggregate by stage type (combine across jobs)
      const typeMap: Record<string, { name: string; count: number }> = {};
      stages.forEach((s) => {
        if (!typeMap[s.stage_type]) {
          typeMap[s.stage_type] = { name: s.name, count: 0 };
        }
        typeMap[s.stage_type].count += counts[s.id] || 0;
      });

      // Return in order
      const stageOrder = ["apply", "resume_filter", "ai_interview", "human_interview", "offer"];
      return stageOrder
        .filter((type) => typeMap[type])
        .map((type) => ({
          stage: typeMap[type].name,
          stageType: type,
          count: typeMap[type].count,
        }));
    },
    enabled: !!organizationId,
    staleTime: 30_000,
  });
}

// ─────────────────────────────────────────────────────────────
// Recent Activity Hook
// ─────────────────────────────────────────────────────────────

export function useRecentActivity(limit = 10) {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["recent-activity", organizationId, limit],
    queryFn: async (): Promise<ActivityLogEntry[]> => {
      if (!organizationId) throw new Error("No organization");

      const { data, error } = await supabase
        .from("activity_logs")
        .select("*")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    },
    enabled: !!organizationId,
    staleTime: 10_000,
  });
}

// ─────────────────────────────────────────────────────────────
// Organization Settings Hook
// ─────────────────────────────────────────────────────────────

export function useOrgSettings() {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["org-settings", organizationId],
    queryFn: async (): Promise<OrganizationSettings | null> => {
      if (!organizationId) throw new Error("No organization");

      const { data, error } = await supabase
        .from("organization_settings")
        .select("*")
        .eq("organization_id", organizationId)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}

export function useUpdateOrgSettings() {
  const { organization } = useTenant();
  const organizationId = organization?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: Partial<OrganizationSettings>) => {
      if (!organizationId) throw new Error("No organization");

      // Check if settings exist
      const { data: existing } = await supabase
        .from("organization_settings")
        .select("id")
        .eq("organization_id", organizationId)
        .single();

      if (existing) {
        const { error } = await supabase
          .from("organization_settings")
          .update({ ...updates, updated_at: new Date().toISOString() })
          .eq("organization_id", organizationId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("organization_settings")
          .insert({ organization_id: organizationId, ...updates });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["org-settings", organizationId] });
    },
  });
}

// ─────────────────────────────────────────────────────────────
// Organization Info Hook
// ─────────────────────────────────────────────────────────────

export function useOrganization() {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["organization", organizationId],
    queryFn: async () => {
      if (!organizationId) throw new Error("No organization");

      const { data, error } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", organizationId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}

export function useUpdateOrganization() {
  const { organization } = useTenant();
  const organizationId = organization?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (updates: { name?: string; logo_url?: string }) => {
      if (!organizationId) throw new Error("No organization");

      const { error } = await supabase
        .from("organizations")
        .update(updates)
        .eq("id", organizationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organization", organizationId] });
    },
  });
}

// ─────────────────────────────────────────────────────────────
// Team Members Hook
// ─────────────────────────────────────────────────────────────

export function useTeamMembers() {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["team-members", organizationId],
    queryFn: async (): Promise<TeamMember[]> => {
      if (!organizationId) throw new Error("No organization");

      // Get memberships
      const { data: memberships, error: mErr } = await supabase
        .from("memberships")
        .select("user_id, role, status, created_at")
        .eq("organization_id", organizationId);

      if (mErr) throw mErr;

      // Get recruiters for additional info
      const { data: recruiters } = await supabase
        .from("recruiters")
        .select("user_id, first_name, last_name, department, jobs_access, status")
        .eq("organization_id", organizationId);

      const recruiterMap = new Map(recruiters?.map((r) => [r.user_id, r]) || []);

      // Build team members list
      const members: TeamMember[] = (memberships || []).map((m) => {
        const recruiter = recruiterMap.get(m.user_id);
        return {
          id: m.user_id,
          user_id: m.user_id,
          name: recruiter ? `${recruiter.first_name} ${recruiter.last_name}` : "Owner",
          email: "",
          role: m.role as "org_owner" | "recruiter",
          department: recruiter?.department || "Management",
          status: (recruiter?.status || m.status) as "active" | "inactive" | "invited",
          jobs_access: (recruiter?.jobs_access || "all") as "all" | "assigned",
          created_at: m.created_at,
        };
      });

      return members;
    },
    enabled: !!organizationId,
  });
}

// ─────────────────────────────────────────────────────────────
// Usage Stats Hook
// ─────────────────────────────────────────────────────────────

export function useUsageStats() {
  const { organization } = useTenant();
  const organizationId = organization?.id;

  return useQuery({
    queryKey: ["usage-stats", organizationId],
    queryFn: async () => {
      if (!organizationId) throw new Error("No organization");

      const [candidatesRes, interviewsRes, evaluationsRes, jobsRes] = await Promise.all([
        supabase
          .from("candidates")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
        supabase
          .from("interviews")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
        supabase
          .from("evaluations")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId),
        supabase
          .from("jobs")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .eq("status", "open"),
      ]);

      return {
        totalCandidates: candidatesRes.count || 0,
        totalInterviews: interviewsRes.count || 0,
        totalEvaluations: evaluationsRes.count || 0,
        activeJobs: jobsRes.count || 0,
      };
    },
    enabled: !!organizationId,
  });
}
