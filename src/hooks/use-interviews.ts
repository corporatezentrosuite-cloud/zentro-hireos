import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTenant } from '@/contexts/TenantContext';
import type { Interview, InterviewWithDetails } from '@/lib/types';

export function useInterviews(filters?: {
  status?: string;
  jobId?: string;
}) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['interviews', organization?.id, filters],
    queryFn: async (): Promise<InterviewWithDetails[]> => {
      if (!organization?.id) return [];

      let query = supabase
        .from('interviews')
        .select('*, candidates(id, first_name, last_name, email), jobs(id, title), evaluations(id, overall_score, recommendation)')
        .eq('organization_id', organization.id)
        .order('created_at', { ascending: false });

      if (filters?.status && filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }
      if (filters?.jobId) {
        query = query.eq('job_id', filters.jobId);
      }

      const { data, error } = await query;
      if (error) throw error;

      return ((data ?? []) as Record<string, unknown>[]).map(row => {
        const interview = row as unknown as Interview;
        const candidates = row.candidates as { id: string; first_name: string; last_name: string; email: string } | null;
        const jobs = row.jobs as { id: string; title: string } | null;
        const evals = row.evaluations as { id: string; overall_score: number | null; recommendation: string }[] | null;

        return {
          ...interview,
          candidate: candidates ?? null,
          job: jobs ?? null,
          evaluation: evals && evals.length > 0 ? evals[0] : null,
        };
      });
    },
    enabled: !!organization?.id,
  });
}

export function useCandidateInterview(candidateId: string | undefined) {
  return useQuery({
    queryKey: ['candidate-interview', candidateId],
    queryFn: async () => {
      if (!candidateId) return null;
      const { data, error } = await supabase
        .from('interviews')
        .select('id, status, interview_type, started_at, completed_at, transcript, question_set, metadata')
        .eq('candidate_id', candidateId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as (Interview & { transcript: any[]; question_set: any[] }) | null;
    },
    enabled: !!candidateId,
  });
}

export function useCandidateEvaluation(candidateId: string | undefined) {
  return useQuery({
    queryKey: ['candidate-evaluation', candidateId],
    queryFn: async () => {
      if (!candidateId) return null;
      const { data, error } = await supabase
        .from('evaluations')
        .select('*')
        .eq('candidate_id', candidateId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!candidateId,
  });
}

export function useTodaysInterviews() {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['todays-interviews', organization?.id],
    queryFn: async (): Promise<InterviewWithDetails[]> => {
      if (!organization?.id) return [];

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const { data, error } = await supabase
        .from('interviews')
        .select('*, candidates(id, first_name, last_name, email), jobs(id, title), evaluations(id, overall_score, recommendation)')
        .eq('organization_id', organization.id)
        .gte('scheduled_at', todayStart.toISOString())
        .lte('scheduled_at', todayEnd.toISOString())
        .order('scheduled_at', { ascending: true });

      if (error) throw error;

      return ((data ?? []) as Record<string, unknown>[]).map(row => {
        const interview = row as unknown as Interview;
        const candidates = row.candidates as { id: string; first_name: string; last_name: string; email: string } | null;
        const jobs = row.jobs as { id: string; title: string } | null;
        const evals = row.evaluations as { id: string; overall_score: number | null; recommendation: string }[] | null;

        return {
          ...interview,
          candidate: candidates ?? null,
          job: jobs ?? null,
          evaluation: evals && evals.length > 0 ? evals[0] : null,
        };
      });
    },
    enabled: !!organization?.id,
  });
}
