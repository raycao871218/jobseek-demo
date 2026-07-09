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
  country_code: string;
  title: string;
  title_en?: string | null;
  industry_id?: string | null;
  summary_cn?: string | null;
  summary_en?: string | null;
  responsibilities_cn?: string | null;
  responsibilities_en?: string | null;
  requirements_cn?: string | null;
  requirements_en?: string | null;
  suitable_people_cn?: string | null;
  suitable_people_en?: string | null;
  status: string;
}

export interface RecruitmentJobsResponse {
  jobs: RecruitmentJob[];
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
  job_id?: string;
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
