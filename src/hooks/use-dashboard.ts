import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTenant } from '@/contexts/TenantContext';
import type { ActivityLog, Job } from '@/lib/types';

export interface DashboardStats {
  candidatesAwaitingReview: number
  interviewsCompletedToday: number
  pendingDecisions: number
  activeJobs: number
}

export function useDashboardStats() {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['dashboard-stats', organization?.id],
    queryFn: async (): Promise<DashboardStats> => {
      if (!organization?.id) {
        return { candidatesAwaitingReview: 0, interviewsCompletedToday: 0, pendingDecisions: 0, activeJobs: 0 };
      }

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [candidatesRes, interviewsRes, shortlistedRes, jobsRes] = await Promise.all([
        supabase
          .from('candidates')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organization.id)
          .eq('status', 'applied'),
        supabase
          .from('interviews')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organization.id)
          .eq('status', 'completed')
          .gte('completed_at', todayStart.toISOString()),
        supabase
          .from('candidates')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organization.id)
          .eq('status', 'shortlisted'),
        supabase
          .from('jobs')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', organization.id)
          .eq('status', 'open'),
      ]);

      return {
        candidatesAwaitingReview: candidatesRes.count ?? 0,
        interviewsCompletedToday: interviewsRes.count ?? 0,
        pendingDecisions: shortlistedRes.count ?? 0,
        activeJobs: jobsRes.count ?? 0,
      };
    },
    enabled: !!organization?.id,
  });
}

export interface PipelineSnapshot {
  id: string
  title: string
  applied: number
  screened: number
  aiInterview: number
  humanInterview: number
  offer: number
}

export function usePipelineSnapshots() {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['pipeline-snapshots', organization?.id],
    queryFn: async (): Promise<PipelineSnapshot[]> => {
      if (!organization?.id) return [];

      const { data: jobs, error: jobsError } = await supabase
        .from('jobs')
        .select('id, title')
        .eq('organization_id', organization.id)
        .eq('status', 'open')
        .order('created_at', { ascending: false })
        .limit(5);

      if (jobsError) throw jobsError;
      if (!jobs || jobs.length === 0) return [];

      const typedJobs = jobs as Pick<Job, 'id' | 'title'>[];
      const jobIds = typedJobs.map(j => j.id);

      const { data: stages, error: stagesError } = await supabase
        .from('pipeline_stages')
        .select('id, job_id, stage_type')
        .in('job_id', jobIds);

      if (stagesError) throw stagesError;

      const { data: candidates, error: candidatesError } = await supabase
        .from('candidates')
        .select('job_id, current_stage_id')
        .in('job_id', jobIds);

      if (candidatesError) throw candidatesError;

      const stageTypeMap: Record<string, string> = {};
      ((stages ?? []) as { id: string; job_id: string; stage_type: string }[]).forEach(s => {
        stageTypeMap[s.id] = s.stage_type;
      });

      const snapshots: PipelineSnapshot[] = typedJobs.map(job => {
        const jobCandidates = ((candidates ?? []) as { job_id: string; current_stage_id: string | null }[])
          .filter(c => c.job_id === job.id);

        const counts = { applied: 0, screened: 0, aiInterview: 0, humanInterview: 0, offer: 0 };

        jobCandidates.forEach(c => {
          const stageType = c.current_stage_id ? stageTypeMap[c.current_stage_id] : 'apply';
          switch (stageType) {
            case 'apply': counts.applied++; break;
            case 'resume_filter': counts.screened++; break;
            case 'ai_interview': counts.aiInterview++; break;
            case 'human_interview': counts.humanInterview++; break;
            case 'offer': counts.offer++; break;
            default: counts.applied++; break;
          }
        });

        return { id: job.id, title: job.title, ...counts };
      });

      return snapshots;
    },
    enabled: !!organization?.id,
  });
}

export function useRecentActivity(limit = 10) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['recent-activity', organization?.id, limit],
    queryFn: async () => {
      if (!organization?.id) return [];

      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('organization_id', organization.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data ?? []) as ActivityLog[];
    },
    enabled: !!organization?.id,
  });
}
