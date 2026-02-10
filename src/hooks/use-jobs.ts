import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTenant } from '@/contexts/TenantContext';
import { useAuth } from '@/contexts/AuthContext';
import type { Job, JobWithCounts, PipelineStage, PipelineStageInsert } from '@/lib/types';

const DEFAULT_PIPELINE: Omit<PipelineStageInsert, 'job_id' | 'organization_id'>[] = [
  { name: 'Applied', stage_type: 'apply', stage_order: 0, is_terminal: false, auto_advance: false, max_candidates: null },
  { name: 'Resume Filter', stage_type: 'resume_filter', stage_order: 1, is_terminal: false, auto_advance: true, max_candidates: 50 },
  { name: 'AI Interview', stage_type: 'ai_interview', stage_order: 2, is_terminal: false, auto_advance: false, max_candidates: 15 },
  { name: 'Human Interview', stage_type: 'human_interview', stage_order: 3, is_terminal: false, auto_advance: false, max_candidates: 5 },
  { name: 'Offer', stage_type: 'offer', stage_order: 4, is_terminal: true, auto_advance: false, max_candidates: null },
];

export function useJobs(status?: string) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['jobs', organization?.id, status],
    queryFn: async () => {
      if (!organization?.id) return [];

      let query = supabase
        .from('jobs')
        .select('*')
        .eq('organization_id', organization.id)
        .order('created_at', { ascending: false });

      if (status && status !== 'all') {
        query = query.eq('status', status);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as Job[];
    },
    enabled: !!organization?.id,
  });
}

export function useJobsWithCounts() {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['jobs-with-counts', organization?.id],
    queryFn: async (): Promise<JobWithCounts[]> => {
      if (!organization?.id) return [];

      const { data: jobs, error: jobsError } = await supabase
        .from('jobs')
        .select('*')
        .eq('organization_id', organization.id)
        .neq('status', 'archived')
        .order('created_at', { ascending: false });

      if (jobsError) throw jobsError;
      if (!jobs || jobs.length === 0) return [];

      const jobIds = jobs.map((j: Job) => j.id);

      const { data: counts, error: countsError } = await supabase
        .from('candidates')
        .select('job_id')
        .eq('organization_id', organization.id)
        .in('job_id', jobIds);

      if (countsError) throw countsError;

      const countMap: Record<string, number> = {};
      ((counts ?? []) as { job_id: string }[]).forEach(c => {
        countMap[c.job_id] = (countMap[c.job_id] || 0) + 1;
      });

      return (jobs as Job[]).map(job => ({
        ...job,
        candidates_count: countMap[job.id] || 0,
      }));
    },
    enabled: !!organization?.id,
  });
}

export function useJob(jobId: string | undefined) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      if (!jobId || !organization?.id) return null;

      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', jobId)
        .eq('organization_id', organization.id)
        .single();

      if (error) throw error;
      return data as Job;
    },
    enabled: !!jobId && !!organization?.id,
  });
}

interface CreateJobInput {
  title: string
  description?: string | null
  department?: string | null
  location?: string | null
  employment_type?: string
  experience_level?: string
  skills?: string[]
  salary_min?: number | null
  salary_max?: number | null
  salary_currency?: string | null
  status?: string
  application_deadline?: string | null
}

export function useCreateJob() {
  const queryClient = useQueryClient();
  const { organization } = useTenant();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (input: CreateJobInput) => {
      if (!organization?.id || !user?.id) throw new Error('Missing context');

      const { data: job, error: jobError } = await supabase
        .from('jobs')
        .insert({
          title: input.title,
          description: input.description ?? null,
          department: input.department ?? null,
          location: input.location ?? null,
          employment_type: input.employment_type ?? 'full_time',
          experience_level: input.experience_level ?? 'mid',
          skills: input.skills ?? [],
          salary_min: input.salary_min ?? null,
          salary_max: input.salary_max ?? null,
          salary_currency: input.salary_currency ?? 'USD',
          status: input.status ?? 'draft',
          application_deadline: input.application_deadline ?? null,
          organization_id: organization.id,
          created_by: user.id,
        })
        .select()
        .single();

      if (jobError) throw jobError;
      const created = job as Job;

      const stages = DEFAULT_PIPELINE.map(stage => ({
        ...stage,
        job_id: created.id,
        organization_id: organization.id,
      }));

      const { error: stagesError } = await supabase
        .from('pipeline_stages')
        .insert(stages);

      if (stagesError) throw stagesError;

      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs-with-counts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
}

export function useUpdateJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: unknown }) => {
      const { data, error } = await supabase
        .from('jobs')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Job;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs-with-counts'] });
      queryClient.invalidateQueries({ queryKey: ['job', data.id] });
    },
  });
}

export function useDeleteJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (jobId: string) => {
      const { error } = await supabase.from('jobs').delete().eq('id', jobId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs-with-counts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });
}

export function usePublishJob() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (jobId: string) => {
      const { data, error } = await supabase
        .from('jobs')
        .update({
          status: 'open',
          published_at: new Date().toISOString(),
        })
        .eq('id', jobId)
        .select()
        .single();

      if (error) throw error;
      return data as Job;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['jobs-with-counts'] });
      queryClient.invalidateQueries({ queryKey: ['job', data.id] });
    },
  });
}

/** Fetch a job by its public_token — no auth required */
export function usePublicJob(token: string | undefined) {
  return useQuery({
    queryKey: ['public-job', token],
    queryFn: async () => {
      if (!token) return null;

      const { data, error } = await supabase
        .from('jobs')
        .select('*, organization:organizations(name, logo_url)')
        .eq('public_token', token)
        .eq('status', 'open')
        .single();

      if (error) throw error;
      return data as Job & { organization: { name: string; logo_url: string | null } };
    },
    enabled: !!token,
  });
}

/** Fetch pipeline stages for a public job (by job id) */
export function usePublicPipelineStages(jobId: string | undefined) {
  return useQuery({
    queryKey: ['public-pipeline-stages', jobId],
    queryFn: async () => {
      if (!jobId) return [];

      const { data, error } = await supabase
        .from('pipeline_stages')
        .select('id, name, stage_order, stage_type')
        .eq('job_id', jobId)
        .order('stage_order');

      if (error) throw error;
      return (data ?? []) as Pick<PipelineStage, 'id' | 'name' | 'stage_order' | 'stage_type'>[];
    },
    enabled: !!jobId,
  });
}
