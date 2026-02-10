import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTenant } from '@/contexts/TenantContext';
import { useAuth } from '@/contexts/AuthContext';
import type { PipelineStage, Candidate, CandidatePipelineEntry } from '@/lib/types';

export function usePipelineStages(jobId: string | undefined) {
  return useQuery({
    queryKey: ['pipeline-stages', jobId],
    queryFn: async () => {
      if (!jobId) return [];

      const { data, error } = await supabase
        .from('pipeline_stages')
        .select('*')
        .eq('job_id', jobId)
        .order('stage_order', { ascending: true });

      if (error) throw error;
      return (data ?? []) as PipelineStage[];
    },
    enabled: !!jobId,
  });
}

export function useCandidatesByStage(jobId: string | undefined) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['candidates-by-stage', jobId, organization?.id],
    queryFn: async () => {
      if (!jobId || !organization?.id) return { stages: [], candidatesByStage: {} };

      const { data: stages, error: stagesError } = await supabase
        .from('pipeline_stages')
        .select('*')
        .eq('job_id', jobId)
        .order('stage_order', { ascending: true });

      if (stagesError) throw stagesError;

      const { data: candidates, error: candidatesError } = await supabase
        .from('candidates')
        .select('*')
        .eq('job_id', jobId)
        .eq('organization_id', organization.id);

      if (candidatesError) throw candidatesError;

      const typedStages = (stages ?? []) as PipelineStage[];
      const typedCandidates = (candidates ?? []) as Candidate[];

      const candidatesByStage: Record<string, Candidate[]> = {};
      typedStages.forEach(stage => {
        candidatesByStage[stage.id] = [];
      });

      typedCandidates.forEach(candidate => {
        if (candidate.current_stage_id && candidatesByStage[candidate.current_stage_id]) {
          candidatesByStage[candidate.current_stage_id].push(candidate);
        } else if (typedStages.length > 0) {
          // Candidates without a stage go to the first stage
          const firstStageId = typedStages[0].id;
          if (!candidatesByStage[firstStageId]) candidatesByStage[firstStageId] = [];
          candidatesByStage[firstStageId].push(candidate);
        }
      });

      return { stages: typedStages, candidatesByStage };
    },
    enabled: !!jobId && !!organization?.id,
  });
}

export function useMoveCandidate() {
  const queryClient = useQueryClient();
  const { organization } = useTenant();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({
      candidateId,
      fromStageId,
      toStageId,
      jobId,
    }: {
      candidateId: string;
      fromStageId: string | null;
      toStageId: string;
      jobId: string;
    }) => {
      if (!organization?.id) throw new Error('Missing organization');

      // Close the current pipeline entry
      if (fromStageId) {
        await supabase
          .from('candidate_pipeline')
          .update({
            exited_at: new Date().toISOString(),
            outcome: 'advanced',
          })
          .eq('candidate_id', candidateId)
          .eq('stage_id', fromStageId)
          .is('exited_at', null);
      }

      // Create new pipeline entry
      await supabase.from('candidate_pipeline').insert({
        candidate_id: candidateId,
        stage_id: toStageId,
        organization_id: organization.id,
        moved_by: user?.id ?? null,
      });

      // Update candidate's current stage
      const { error } = await supabase
        .from('candidates')
        .update({ current_stage_id: toStageId })
        .eq('id', candidateId);

      if (error) throw error;

      return { candidateId, toStageId, jobId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['candidates-by-stage', data.jobId] });
      queryClient.invalidateQueries({ queryKey: ['candidates'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
}

export function usePipelineHistory(candidateId: string | undefined) {
  return useQuery({
    queryKey: ['pipeline-history', candidateId],
    queryFn: async () => {
      if (!candidateId) return [];

      const { data, error } = await supabase
        .from('candidate_pipeline')
        .select('*, pipeline_stages(name, stage_type)')
        .eq('candidate_id', candidateId)
        .order('entered_at', { ascending: true });

      if (error) throw error;
      return (data ?? []) as (CandidatePipelineEntry & {
        pipeline_stages: { name: string; stage_type: string } | null;
      })[];
    },
    enabled: !!candidateId,
  });
}
