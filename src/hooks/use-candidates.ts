import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTenant } from '@/contexts/TenantContext';
import type { Candidate, CandidateWithJob } from '@/lib/types';

export function useCandidates(filters?: {
  jobId?: string;
  status?: string;
  search?: string;
}) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['candidates', organization?.id, filters],
    queryFn: async (): Promise<CandidateWithJob[]> => {
      if (!organization?.id) return [];

      let query = supabase
        .from('candidates')
        .select('*, jobs(id, title), pipeline_stages(id, name, stage_type)')
        .eq('organization_id', organization.id)
        .order('applied_at', { ascending: false });

      if (filters?.jobId) {
        query = query.eq('job_id', filters.jobId);
      }
      if (filters?.status && filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }
      if (filters?.search) {
        query = query.or(
          `first_name.ilike.%${filters.search}%,last_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;

      return ((data ?? []) as Record<string, unknown>[]).map(row => ({
        ...(row as unknown as Candidate),
        job: (row.jobs as { id: string; title: string } | null) ?? null,
        current_stage: (row.pipeline_stages as { id: string; name: string; stage_type: string } | null) ?? null,
      }));
    },
    enabled: !!organization?.id,
  });
}

export function useCandidate(candidateId: string | undefined) {
  return useQuery({
    queryKey: ['candidate', candidateId],
    queryFn: async () => {
      if (!candidateId) return null;

      const { data, error } = await supabase
        .from('candidates')
        .select('*, jobs(id, title), pipeline_stages(id, name, stage_type)')
        .eq('id', candidateId)
        .single();

      if (error) throw error;

      const row = data as Record<string, unknown>;
      return {
        ...(row as unknown as Candidate),
        job: (row.jobs as { id: string; title: string } | null) ?? null,
        current_stage: (row.pipeline_stages as { id: string; name: string; stage_type: string } | null) ?? null,
      } as CandidateWithJob;
    },
    enabled: !!candidateId,
  });
}

export function useUpdateCandidate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const { data, error } = await supabase
        .from('candidates')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Candidate;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['candidates'] });
      queryClient.invalidateQueries({ queryKey: ['candidate', data.id] });
      queryClient.invalidateQueries({ queryKey: ['candidates-by-stage'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
}
