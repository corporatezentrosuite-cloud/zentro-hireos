export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

// ── Row types (what you get back from SELECT) ──

export interface Job {
  id: string
  organization_id: string
  created_by: string
  title: string
  description: string | null
  department: string | null
  location: string | null
  employment_type: string
  experience_level: string
  skills: Json | null
  salary_min: number | null
  salary_max: number | null
  salary_currency: string | null
  status: string
  application_deadline: string | null
  public_token: string | null
  pipeline_config: Json | null
  metadata: Json | null
  published_at: string | null
  closed_at: string | null
  created_at: string
  updated_at: string
}

export interface Candidate {
  id: string
  organization_id: string
  job_id: string
  first_name: string
  last_name: string
  email: string
  phone: string | null
  resume_url: string | null
  resume_data: Json | null
  source: string
  status: string
  current_stage_id: string | null
  overall_score: number | null
  tags: Json | null
  metadata: Json | null
  status_token: string | null
  applied_at: string
  created_at: string
  updated_at: string
}

export interface PipelineStage {
  id: string
  organization_id: string
  job_id: string
  name: string
  stage_order: number
  stage_type: string
  is_terminal: boolean
  auto_advance: boolean
  max_candidates: number | null
  config: Json | null
  created_at: string
  updated_at: string
}

export interface CandidatePipelineEntry {
  id: string
  candidate_id: string
  stage_id: string
  organization_id: string
  entered_at: string
  exited_at: string | null
  outcome: string | null
  moved_by: string | null
  notes: string | null
  metadata: Json | null
  created_at: string
}

export interface Interview {
  id: string
  organization_id: string
  job_id: string
  candidate_id: string
  session_token: string
  interview_type: string
  status: string
  scheduled_at: string | null
  started_at: string | null
  completed_at: string | null
  expires_at: string | null
  duration_seconds: number | null
  transcript: Json | null
  recording_url: string | null
  question_set: Json | null
  metadata: Json | null
  created_at: string
  updated_at: string
}

export interface Evaluation {
  id: string
  organization_id: string
  interview_id: string
  candidate_id: string
  job_id: string
  overall_score: number | null
  recommendation: string
  confidence: number | null
  skill_scores: Json | null
  behavioral_signals: Json | null
  risk_indicators: Json | null
  strengths: Json | null
  weaknesses: Json | null
  summary: string | null
  detailed_report: Json | null
  evaluated_by: string
  evaluated_at: string
  created_at: string
  updated_at: string
}

export interface Invitation {
  id: string
  organization_id: string
  email: string
  role: string
  invited_by: string
  token: string
  status: string
  expires_at: string
  accepted_at: string | null
  created_at: string
}

export interface ActivityLog {
  id: string
  organization_id: string | null
  user_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  description: string | null
  metadata: Json | null
  ip_address: string | null
  created_at: string
}

export interface OrganizationSettings {
  id: string
  organization_id: string
  interview_config: Json | null
  branding: Json | null
  notification_prefs: Json | null
  default_pipeline: Json | null
  rejection_email_template: string | null
  timezone: string | null
  created_at: string
  updated_at: string
}

export interface QuestionTemplate {
  id: string
  organization_id: string
  category: string
  question_text: string
  follow_up_prompts: Json | null
  evaluation_criteria: Json | null
  difficulty: string
  expected_duration_seconds: number | null
  tags: Json | null
  is_default: boolean
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface AppNotification {
  id: string
  organization_id: string | null
  user_id: string
  title: string
  message: string
  type: string
  category: string
  entity_type: string | null
  entity_id: string | null
  action_url: string | null
  is_read: boolean
  read_at: string | null
  created_at: string
}

export interface Organization {
  id: string
  name: string
  slug: string
  subdomain: string
  logo_url: string | null
  status: string
  created_via: string
  created_at: string
  created_by: string | null
}

export interface Membership {
  id: string
  user_id: string
  organization_id: string
  role: string
  status: string
  created_at: string
}

export interface Recruiter {
  id: string
  user_id: string
  organization_id: string
  first_name: string
  last_name: string
  phone: string | null
  department: string
  jobs_access: string
  status: string
  created_at: string
  updated_at: string
}

// ── Insert types ──

export interface JobInsert {
  title: string
  organization_id: string
  created_by: string
  description?: string | null
  department?: string | null
  location?: string | null
  employment_type?: string
  experience_level?: string
  skills?: Json | null
  salary_min?: number | null
  salary_max?: number | null
  salary_currency?: string | null
  status?: string
  application_deadline?: string | null
  pipeline_config?: Json | null
  metadata?: Json | null
}

export interface PipelineStageInsert {
  job_id: string
  organization_id: string
  name: string
  stage_order?: number
  stage_type?: string
  is_terminal?: boolean
  auto_advance?: boolean
  max_candidates?: number | null
  config?: Json | null
}

export interface QuestionTemplateInsert {
  organization_id: string
  question_text: string
  category?: string
  difficulty?: string
  evaluation_criteria?: Json | null
  follow_up_prompts?: Json | null
  expected_duration_seconds?: number | null
  tags?: Json | null
  is_default?: boolean
  is_active?: boolean
  created_by?: string | null
}

// ── Update types ──

export type JobUpdate = Partial<
  Omit<Job, 'id' | 'created_at' | 'organization_id' | 'created_by'>
>

export type CandidateUpdate = Partial<
  Omit<Candidate, 'id' | 'created_at' | 'organization_id'>
>

// ── Joined / computed types for UI ──

export type JobWithCounts = Job & {
  candidates_count: number
}

export type CandidateWithJob = Candidate & {
  job: Pick<Job, 'id' | 'title'> | null
  current_stage: Pick<PipelineStage, 'id' | 'name' | 'stage_type'> | null
}

export type InterviewWithDetails = Interview & {
  candidate: Pick<Candidate, 'id' | 'first_name' | 'last_name' | 'email'> | null
  job: Pick<Job, 'id' | 'title'> | null
  evaluation: Pick<Evaluation, 'id' | 'overall_score' | 'recommendation'> | null
}
