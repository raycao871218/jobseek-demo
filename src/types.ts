export type InterviewStatus = "blueprint_generated" | "in_progress" | "scoring" | "completed";

export type Decision = "strong_pass" | "pass" | "borderline" | "no_pass";
export type InterviewStage = "general" | "hr" | "team_leader" | "cxo" | "boss";

export interface Competency {
  name: string;
  description: string;
  weight: number;
  rubric: string[];
}

export interface QuestionPlanItem {
  competency: string;
  objective: string;
  sample_question: string;
  required: boolean;
  expected_answer_seconds: number;
  min_answer_seconds: number;
  max_answer_seconds: number;
}

export interface InterviewTiming {
  target_duration_minutes: number;
  min_duration_minutes: number;
  max_duration_minutes: number;
  opening_seconds: number;
  closing_seconds: number;
  transition_buffer_seconds: number;
  planned_question_seconds: number;
  planned_total_seconds: number;
}

export interface RecruitmentJob {
  id: string;
  company_id: string;
  company_name?: string | null;
  country_code: string;
  title: string;
  title_en?: string | null;
  city_id?: string | null;
  city_name?: string | null;
  industry_id?: string | null;
  industry_name?: string | null;
  summary_cn?: string | null;
  summary_en?: string | null;
  responsibilities_cn?: string | null;
  responsibilities_en?: string | null;
  requirements_cn?: string | null;
  requirements_en?: string | null;
  suitable_people_cn?: string | null;
  suitable_people_en?: string | null;
  company?: {
    id?: string | number;
    name?: string | null;
    en_name?: string | null;
  } | null;
  industry?:
    | {
        id?: string | number;
        code?: string | null;
        name?: string | null;
        en_name?: string | null;
      }
    | null;
  city?:
    | string
    | {
        id?: string | number;
        name?: string | null;
        en_name?: string | null;
      }
    | null;
  job_type?:
    | string
    | {
        id?: string | number;
        code?: string | null;
        name?: string | null;
        en_name?: string | null;
      }
    | null;
  job_type_id?: string | null;
  job_type_name?: string | null;
  work_mode?:
    | string
    | {
        id?: string | number;
        code?: string | null;
        name?: string | null;
        en_name?: string | null;
      }
    | null;
  work_mode_id?: string | null;
  work_mode_name?: string | null;
  tags?: Array<{
    id?: string | number;
    code?: string | null;
    name?: string | null;
    en_name?: string | null;
  }>;
  badges?: Array<{
    id?: string | number;
    name?: string | null;
    en_name?: string | null;
    icon?: string | null;
    icon_url?: string | null;
  }>;
  international_student_application_reference_cn?: string | null;
  international_student_application_reference_en?: string | null;
  status: string;
}

export interface RecruitmentJobsResponse {
  jobs: RecruitmentJob[];
}

export interface RecruitmentJobResponse {
  job: RecruitmentJob;
}

export interface JobRequirement {
  name: string;
  category: string;
  priority: string;
  evidence: string;
  source_section?: string | null;
}

export interface JobDescriptionAnalysis {
  role_title: string;
  company_name?: string | null;
  level?: string | null;
  core_function?: string | null;
  seniority?: string | null;
  employment_type?: string | null;
  location?: string | null;
  responsibilities: string[];
  requirements: JobRequirement[];
  compound_terms: string[];
  excluded_terms: string[];
  notes: string[];
  raw_job_description: string;
}

export interface JobDescriptionProfile {
  id: string;
  job_id?: string | null;
  role_title: string;
  company_name?: string | null;
  source_hash: string;
  analysis: JobDescriptionAnalysis;
  created_at?: string;
  updated_at?: string;
}

export interface JobDescriptionAnalysisResponse {
  analysis: JobDescriptionAnalysis;
  profile?: JobDescriptionProfile | null;
}

export interface JobDescriptionProfileResponse {
  profile: JobDescriptionProfile;
}

export interface CandidateCV {
  id: string;
  user_id: string;
  title: string;
  content: string;
  source_filename?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CVsResponse {
  cvs: CandidateCV[];
}

export interface CVResponse {
  cv: CandidateCV;
}

export interface ExtractCVTextResponse {
  title: string;
  source_filename: string;
  content: string;
}

export type ProfileConfidence = "low" | "medium" | "high";
export type FitVerdict = "strong_fit" | "good_fit" | "moderate_fit" | "weak_fit" | "poor_fit";
export type ApplicationMaterialLanguage = "en" | "zh";
export type ApplicationMaterialStyle = "ats_friendly" | "impact_driven" | "concise";

export interface CandidateSkill {
  name: string;
  category: string;
  proficiency?: string | null;
  years?: number | null;
  evidence: string[];
}

export interface ProfileCompletionQuestion {
  id: string;
  field: string;
  question: string;
  reason: string;
  priority: number;
  answered: boolean;
}

export interface ProfileCompletionAnswer {
  question_id: string;
  answer: string;
  created_at: string;
}

export interface CandidateProfile {
  id: string;
  user_id: string;
  identity?: unknown | null;
  headline?: string | null;
  summary?: string | null;
  years_of_experience?: number | null;
  skills: CandidateSkill[];
  experiences: unknown[];
  projects: unknown[];
  education: unknown[];
  certifications: unknown[];
  behavioral_profile?: unknown | null;
  career_preferences?: unknown | null;
  writing_style?: unknown | null;
  star_examples: unknown[];
  source_records?: unknown[];
  application_calibration?: unknown[];
  completion_questions: ProfileCompletionQuestion[];
  completion_answers: ProfileCompletionAnswer[];
  source_cv_ids: string[];
  version: number;
  completeness_score: number;
  created_at: string;
  updated_at: string;
}

export interface CandidateProfileResponse {
  profile: CandidateProfile;
}

export interface CandidateProfilesResponse {
  profiles: CandidateProfile[];
}

export interface MatchedRequirement {
  requirement: string;
  priority: string;
  evidence: string;
  strength: string;
}

export interface FitGap {
  requirement: string;
  priority: string;
  severity: string;
  reason: string;
  suggested_probe?: string | null;
}

export interface ScoreBreakdownItem {
  impact: "positive" | "negative";
  dimension: string;
  label: string;
  score_delta: number;
  reason: string;
  evidence?: string | null;
}

export type RequirementCoverageStatus =
  | "covered"
  | "synonym_only"
  | "missing_have_it"
  | "true_gap"
  | "covered_by_senior_evidence"
  | "not_applicable";

export interface RequirementCoverageItem {
  requirement: string;
  priority: string;
  status: RequirementCoverageStatus;
  evidence?: string | null;
  note: string;
  action?: string | null;
}

export interface InterviewFocusArea {
  name: string;
  priority: "high" | "medium" | "low";
  reason: string;
  suggested_questions: string[];
}

export interface JobFitEvaluation {
  id: string;
  user_id: string;
  profile_id: string;
  source_profile_version: number;
  job_id?: string | null;
  cv_id?: string | null;
  role_title: string;
  company_name?: string | null;
  level?: string | null;
  job_description: string;
  overall_score: number;
  verdict: FitVerdict;
  technical_score: number;
  experience_score: number;
  domain_score: number;
  communication_score?: number | null;
  career_alignment_score?: number | null;
  matched_requirements: MatchedRequirement[];
  gaps: FitGap[];
  requirement_coverage: RequirementCoverageItem[];
  score_breakdown: ScoreBreakdownItem[];
  evidence_highlights: unknown[];
  interview_focus_areas: InterviewFocusArea[];
  recommended_rule_ids: string[];
  summary: string;
  created_at: string;
  updated_at: string;
}

export interface JobFitEvaluationResponse {
  evaluation: JobFitEvaluation;
}

export interface JobFitEvaluationsResponse {
  evaluations: JobFitEvaluation[];
}

export interface MissingInfoQuestion {
  field: string;
  question: string;
  reason: string;
  priority: number;
}

export interface KeywordCoverageItem {
  keyword: string;
  priority: string;
  status: "covered" | "synonym_only" | "missing_have_it" | "missing_gap" | string;
  evidence?: string | null;
  note?: string | null;
}

export interface MaterialReviewFinding {
  area: string;
  severity: "low" | "medium" | "high" | string;
  finding: string;
  recommendation: string;
}

export interface ApplicationQualityCheck {
  verdict: "ready" | "needs_user_input" | "too_thin" | "risky" | string;
  ats_parseability_notes: string[];
  factuality_notes: string[];
  unsupported_or_stretch_claims: string[];
  missing_high_value_details: string[];
  keyword_coverage: KeywordCoverageItem[];
  reviewer_findings: MaterialReviewFinding[];
}

export interface ApplicationMaterial {
  id: string;
  user_id: string;
  profile_id: string;
  source_profile_version: number;
  job_fit_evaluation_id?: string | null;
  job_id?: string | null;
  cv_id?: string | null;
  role_title: string;
  company_name?: string | null;
  job_description: string;
  language: ApplicationMaterialLanguage;
  style: ApplicationMaterialStyle;
  positioning_summary: string;
  application_headline?: string | null;
  tailored_cv: string;
  cover_letter: string;
  reviewer_notes?: MaterialReviewFinding[];
  quality_check?: ApplicationQualityCheck | null;
  missing_info_questions: MissingInfoQuestion[];
  created_at: string;
  updated_at: string;
}

export interface ApplicationMaterialResponse {
  material: ApplicationMaterial;
}

export interface ApplicationMaterialsResponse {
  materials: ApplicationMaterial[];
}

export interface InterviewBlueprint {
  language: "en";
  role_title: string;
  level: string;
  interview_stage: InterviewStage;
  max_questions: number;
  max_followups: number;
  pass_threshold: number;
  timing: InterviewTiming;
  competencies: Competency[];
  question_plan: QuestionPlanItem[];
  ending_criteria: string[];
}

export interface InterviewQuestion {
  id: string;
  text: string;
  competency: string;
  objective: string;
  follow_up: boolean;
}

export interface AnswerEvaluation {
  question_id: string;
  competency: string;
  score: number;
  evidence: string;
  strengths: string[];
  concerns: string[];
  recommendation?: string | null;
}

export interface CompetencySummary {
  competency: string;
  score: number;
  summary: string;
}

export interface FinalReport {
  overall_score: number;
  pass_probability: number;
  decision: Decision;
  competency_summaries: CompetencySummary[];
  question_evaluations: AnswerEvaluation[];
  strengths: string[];
  risks: string[];
  final_feedback: string;
}

export interface CreateInterviewResponse {
  session_id: string;
  status: InterviewStatus;
  blueprint: InterviewBlueprint;
  current_question: InterviewQuestion;
}

export interface SubmitAnswerResponse {
  session_id: string;
  status: InterviewStatus;
  evaluation: AnswerEvaluation | null;
  next_question: InterviewQuestion | null;
  final_report: FinalReport | null;
}

export interface InterviewTurn {
  id: string;
  role: "interviewer" | "candidate";
  content: string;
  question_id?: string | null;
  created_at: string;
}

export interface InterviewSession {
  id: string;
  status: InterviewStatus;
  material: CreateInterviewPayload;
  blueprint: InterviewBlueprint;
  turns: InterviewTurn[];
  questions: InterviewQuestion[];
  evaluations: AnswerEvaluation[];
  final_report: FinalReport | null;
  created_at: string;
  updated_at: string;
}

export interface SessionResponse {
  session: InterviewSession;
}

export interface UserInterviewHistoryResponse {
  sessions: InterviewSession[];
}

export interface CreateInterviewPayload {
  user_id?: string;
  cv_id?: string;
  profile_id?: string;
  job_id?: string;
  fit_evaluation_id?: string;
  industry_id?: string;
  job_description: string;
  candidate_resume: string;
  role_title: string;
  level: string;
  interview_stage?: InterviewStage;
  company_focus?: string;
  common_questions?: string[];
  additional_context?: string;
  target_duration_minutes?: number;
  min_duration_minutes?: number;
  max_duration_minutes?: number;
  max_questions?: number;
  max_followups?: number;
}

export type FeedbackSource = "candidate" | "user" | "admin" | "reviewer";

export interface ReportFeedback {
  id: string;
  session_id: string;
  source: FeedbackSource;
  reviewer_id?: string | null;
  rating?: number | null;
  accuracy_rating?: number | null;
  fairness_rating?: number | null;
  usefulness_rating?: number | null;
  agreed_with_decision?: boolean | null;
  suggested_decision?: Decision | null;
  comment?: string | null;
  tags: string[];
  created_at: string;
}

export interface ReportFeedbackResponse {
  feedback: ReportFeedback;
}

export interface ReportFeedbackListResponse {
  feedback: ReportFeedback[];
}

export type RuleScope = "global" | "industry" | "job";

export interface InterviewRule {
  id: string;
  title: string;
  description: string;
  priority: number;
  instructions: string[];
  question_sequence: string[];
}

export interface StoredInterviewRule extends InterviewRule {
  scope: RuleScope;
  industry_id?: string | null;
  job_id?: string | null;
  enabled: boolean;
  apply_by_default: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RulesResponse {
  rules: StoredInterviewRule[];
}

export interface EffectiveRulesResponse {
  rules: InterviewRule[];
}

export interface RuleResponse {
  rule: StoredInterviewRule;
}

export interface SeedRulesResponse {
  inserted: number;
}

export interface PromptTemplate {
  id: string;
  title: string;
  description: string;
  content: string;
  variables: string[];
  enabled: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PromptTemplatesResponse {
  templates: PromptTemplate[];
}

export interface PromptTemplateResponse {
  template: PromptTemplate;
}

export interface SeedPromptTemplatesResponse {
  inserted: number;
}
