import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useTenant } from "@/contexts/TenantContext";

/**
 * Hook to subscribe to real-time changes for dashboard data.
 * Automatically invalidates relevant queries when data changes.
 */
export function useDashboardRealtime() {
  const { organization } = useTenant();
  const queryClient = useQueryClient();
  const orgId = organization?.id;

  useEffect(() => {
    if (!orgId) return;

    // Subscribe to candidates table changes
    const candidatesChannel = supabase
      .channel("candidates-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "candidates",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["candidates"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
          queryClient.invalidateQueries({ queryKey: ["pipeline-snapshots"] });
        }
      )
      .subscribe();

    // Subscribe to interviews table changes
    const interviewsChannel = supabase
      .channel("interviews-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "interviews",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["interviews"] });
          queryClient.invalidateQueries({ queryKey: ["todays-interviews"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
        }
      )
      .subscribe();

    // Subscribe to evaluations table changes
    const evaluationsChannel = supabase
      .channel("evaluations-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "evaluations",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["evaluations"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
        }
      )
      .subscribe();

    // Subscribe to candidate_pipeline changes
    const pipelineChannel = supabase
      .channel("pipeline-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "candidate_pipeline",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["pipeline"] });
          queryClient.invalidateQueries({ queryKey: ["pipeline-snapshots"] });
          queryClient.invalidateQueries({ queryKey: ["candidates-by-stage"] });
        }
      )
      .subscribe();

    // Subscribe to jobs table changes
    const jobsChannel = supabase
      .channel("jobs-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "jobs",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["jobs"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
          queryClient.invalidateQueries({ queryKey: ["pipeline-snapshots"] });
        }
      )
      .subscribe();

    // Subscribe to activity_logs for recent activity
    const activityChannel = supabase
      .channel("activity-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "activity_logs",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["recent-activity"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(candidatesChannel);
      supabase.removeChannel(interviewsChannel);
      supabase.removeChannel(evaluationsChannel);
      supabase.removeChannel(pipelineChannel);
      supabase.removeChannel(jobsChannel);
      supabase.removeChannel(activityChannel);
    };
  }, [orgId, queryClient]);
}

/**
 * Hook to subscribe to real-time changes for a specific job's pipeline.
 */
export function useJobPipelineRealtime(jobId: string | undefined) {
  const { organization } = useTenant();
  const queryClient = useQueryClient();
  const orgId = organization?.id;

  useEffect(() => {
    if (!orgId || !jobId) return;

    const channel = supabase
      .channel(`job-pipeline-${jobId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "candidate_pipeline",
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["candidates-by-stage", jobId] });
          queryClient.invalidateQueries({ queryKey: ["pipeline-stages", jobId] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "candidates",
          filter: `job_id=eq.${jobId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["candidates-by-stage", jobId] });
          queryClient.invalidateQueries({ queryKey: ["candidates", jobId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orgId, jobId, queryClient]);
}

/**
 * Hook to subscribe to real-time interview updates.
 */
export function useInterviewRealtime(interviewId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!interviewId) return;

    const channel = supabase
      .channel(`interview-${interviewId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "interviews",
          filter: `id=eq.${interviewId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["interview", interviewId] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "evaluations",
          filter: `interview_id=eq.${interviewId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["evaluation", interviewId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [interviewId, queryClient]);
}
