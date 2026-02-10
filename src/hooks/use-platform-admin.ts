import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

// Platform-wide statistics
export interface PlatformStats {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  totalJobs: number;
  totalCandidates: number;
  totalInterviews: number;
  interviewsToday: number;
  interviewsThisWeek: number;
}

export function usePlatformStats() {
  return useQuery({
    queryKey: ["platform-stats"],
    queryFn: async (): Promise<PlatformStats> => {
      // Get organization counts
      const { count: totalOrgs } = await supabase
        .from("organizations")
        .select("id", { count: "exact", head: true });

      const { count: activeOrgs } = await supabase
        .from("organizations")
        .select("id", { count: "exact", head: true })
        .eq("status", "active");

      const { count: suspendedOrgs } = await supabase
        .from("organizations")
        .select("id", { count: "exact", head: true })
        .eq("status", "suspended");

      // Get user counts (memberships)
      const { count: totalUsers } = await supabase
        .from("memberships")
        .select("id", { count: "exact", head: true });

      // Get job counts
      const { count: totalJobs } = await supabase
        .from("jobs")
        .select("id", { count: "exact", head: true });

      // Get candidate counts
      const { count: totalCandidates } = await supabase
        .from("candidates")
        .select("id", { count: "exact", head: true });

      // Get interview counts
      const { count: totalInterviews } = await supabase
        .from("interviews")
        .select("id", { count: "exact", head: true });

      // Interviews today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const { count: interviewsToday } = await supabase
        .from("interviews")
        .select("id", { count: "exact", head: true })
        .gte("created_at", today.toISOString());

      // Interviews this week
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const { count: interviewsThisWeek } = await supabase
        .from("interviews")
        .select("id", { count: "exact", head: true })
        .gte("created_at", weekAgo.toISOString());

      return {
        totalOrganizations: totalOrgs || 0,
        activeOrganizations: activeOrgs || 0,
        suspendedOrganizations: suspendedOrgs || 0,
        totalUsers: totalUsers || 0,
        totalJobs: totalJobs || 0,
        totalCandidates: totalCandidates || 0,
        totalInterviews: totalInterviews || 0,
        interviewsToday: interviewsToday || 0,
        interviewsThisWeek: interviewsThisWeek || 0,
      };
    },
    staleTime: 60_000,
  });
}

// Organizations list with enriched data
export interface OrganizationWithStats {
  id: string;
  name: string;
  subdomain: string;
  status: "active" | "suspended";
  created_at: string;
  logo_url: string | null;
  memberCount: number;
  jobCount: number;
  candidateCount: number;
  interviewCount: number;
}

export function usePlatformOrganizations() {
  return useQuery({
    queryKey: ["platform-organizations"],
    queryFn: async (): Promise<OrganizationWithStats[]> => {
      const { data: orgs, error } = await supabase
        .from("organizations")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (!orgs) return [];

      // Enrich with counts
      const enrichedOrgs = await Promise.all(
        orgs.map(async (org) => {
          const [members, jobs, candidates, interviews] = await Promise.all([
            supabase
              .from("memberships")
              .select("id", { count: "exact", head: true })
              .eq("organization_id", org.id),
            supabase
              .from("jobs")
              .select("id", { count: "exact", head: true })
              .eq("organization_id", org.id),
            supabase
              .from("candidates")
              .select("id", { count: "exact", head: true })
              .eq("organization_id", org.id),
            supabase
              .from("interviews")
              .select("id", { count: "exact", head: true })
              .eq("organization_id", org.id),
          ]);

          return {
            ...org,
            memberCount: members.count || 0,
            jobCount: jobs.count || 0,
            candidateCount: candidates.count || 0,
            interviewCount: interviews.count || 0,
          };
        })
      );

      return enrichedOrgs;
    },
    staleTime: 30_000,
  });
}

// Single organization details
export function usePlatformOrganization(orgId: string | undefined) {
  return useQuery({
    queryKey: ["platform-organization", orgId],
    queryFn: async () => {
      if (!orgId) throw new Error("No org ID");

      const { data, error } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", orgId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!orgId,
  });
}

// Organization members
export function usePlatformOrgMembers(orgId: string | undefined) {
  return useQuery({
    queryKey: ["platform-org-members", orgId],
    queryFn: async () => {
      if (!orgId) throw new Error("No org ID");

      const { data, error } = await supabase
        .from("memberships")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!orgId,
  });
}

// Toggle organization status
export function useToggleOrgStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ orgId, newStatus }: { orgId: string; newStatus: "active" | "suspended" }) => {
      const { error } = await supabase
        .from("organizations")
        .update({ status: newStatus })
        .eq("id", orgId);

      if (error) throw error;
    },
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-organizations"] });
      queryClient.invalidateQueries({ queryKey: ["platform-organization", orgId] });
      queryClient.invalidateQueries({ queryKey: ["platform-stats"] });
    },
  });
}

// Platform admins
export interface PlatformAdmin {
  id: string;
  user_id: string;
  email?: string;
  created_at: string;
}

export function usePlatformAdmins() {
  return useQuery({
    queryKey: ["platform-admins"],
    queryFn: async (): Promise<PlatformAdmin[]> => {
      const { data, error } = await supabase
        .from("platform_admins")
        .select("*")
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data || [];
    },
  });
}

export function useAddPlatformAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("Failed to create user");

      const { error: adminError } = await supabase
        .from("platform_admins")
        .insert({ user_id: authData.user.id });

      if (adminError) throw adminError;

      return authData.user;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-admins"] });
    },
  });
}

export function useRemovePlatformAdmin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (adminId: string) => {
      const { error } = await supabase
        .from("platform_admins")
        .delete()
        .eq("id", adminId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-admins"] });
    },
  });
}

// Platform activity logs (cross-org)
export interface PlatformActivityLog {
  id: string;
  organization_id: string | null;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  organization?: { name: string; subdomain: string } | null;
}

export function usePlatformActivityLogs(limit = 50) {
  return useQuery({
    queryKey: ["platform-activity-logs", limit],
    queryFn: async (): Promise<PlatformActivityLog[]> => {
      const { data, error } = await supabase
        .from("activity_logs")
        .select(`
          *,
          organization:organizations(name, subdomain)
        `)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    },
    staleTime: 10_000,
  });
}

// Platform usage stats per organization
export interface OrgUsageStats {
  orgId: string;
  orgName: string;
  subdomain: string;
  status: string;
  jobs: number;
  candidates: number;
  interviews: number;
  evaluations: number;
  recruiters: number;
}

export function usePlatformUsageByOrg() {
  return useQuery({
    queryKey: ["platform-usage-by-org"],
    queryFn: async (): Promise<OrgUsageStats[]> => {
      const { data: orgs, error } = await supabase
        .from("organizations")
        .select("id, name, subdomain, status")
        .order("name");

      if (error) throw error;
      if (!orgs) return [];

      const usageStats = await Promise.all(
        orgs.map(async (org) => {
          const [jobs, candidates, interviews, evaluations, recruiters] = await Promise.all([
            supabase.from("jobs").select("id", { count: "exact", head: true }).eq("organization_id", org.id),
            supabase.from("candidates").select("id", { count: "exact", head: true }).eq("organization_id", org.id),
            supabase.from("interviews").select("id", { count: "exact", head: true }).eq("organization_id", org.id),
            supabase.from("evaluations").select("id", { count: "exact", head: true }).eq("organization_id", org.id),
            supabase.from("recruiters").select("id", { count: "exact", head: true }).eq("organization_id", org.id),
          ]);

          return {
            orgId: org.id,
            orgName: org.name,
            subdomain: org.subdomain,
            status: org.status,
            jobs: jobs.count || 0,
            candidates: candidates.count || 0,
            interviews: interviews.count || 0,
            evaluations: evaluations.count || 0,
            recruiters: recruiters.count || 0,
          };
        })
      );

      return usageStats;
    },
    staleTime: 60_000,
  });
}
