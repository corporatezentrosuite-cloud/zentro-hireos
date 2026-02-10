import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useTenant } from '@/contexts/TenantContext';
import { useAuth } from '@/contexts/AuthContext';
import type { QuestionTemplate } from '@/lib/types';

export function useQuestionTemplates(category?: string) {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['question-templates', organization?.id, category],
    queryFn: async () => {
      if (!organization?.id) return [];

      let query = supabase
        .from('question_templates')
        .select('*')
        .eq('organization_id', organization.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (category && category !== 'all') {
        query = query.eq('category', category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as QuestionTemplate[];
    },
    enabled: !!organization?.id,
  });
}

export function useQuestionCategoryCounts() {
  const { organization } = useTenant();

  return useQuery({
    queryKey: ['question-category-counts', organization?.id],
    queryFn: async () => {
      if (!organization?.id) return {};

      const { data, error } = await supabase
        .from('question_templates')
        .select('category')
        .eq('organization_id', organization.id)
        .eq('is_active', true);

      if (error) throw error;

      const counts: Record<string, number> = {};
      ((data ?? []) as { category: string }[]).forEach(row => {
        counts[row.category] = (counts[row.category] || 0) + 1;
      });
      return counts;
    },
    enabled: !!organization?.id,
  });
}

export function useCreateQuestion() {
  const queryClient = useQueryClient();
  const { organization } = useTenant();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (input: {
      question_text: string;
      category?: string;
      difficulty?: string;
      evaluation_criteria?: Record<string, unknown>;
      tags?: string[];
    }) => {
      if (!organization?.id) throw new Error('Missing organization');

      const { data, error } = await supabase
        .from('question_templates')
        .insert({
          organization_id: organization.id,
          question_text: input.question_text,
          category: input.category ?? 'general',
          difficulty: input.difficulty ?? 'medium',
          evaluation_criteria: input.evaluation_criteria ?? {},
          tags: input.tags ?? [],
          created_by: user?.id ?? null,
        })
        .select()
        .single();

      if (error) throw error;
      return data as QuestionTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-templates'] });
      queryClient.invalidateQueries({ queryKey: ['question-category-counts'] });
    },
  });
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (questionId: string) => {
      const { error } = await supabase
        .from('question_templates')
        .update({ is_active: false })
        .eq('id', questionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['question-templates'] });
      queryClient.invalidateQueries({ queryKey: ['question-category-counts'] });
    },
  });
}
