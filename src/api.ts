import type {
  ApplicationMaterialLanguage,
  ApplicationMaterialResponse,
  ApplicationMaterialsResponse,
  ApplicationMaterialStyle,
  CandidateCV,
  CandidateProfileResponse,
  CandidateProfilesResponse,
  CreateInterviewPayload,
  CreateInterviewResponse,
  CVResponse,
  CVsResponse,
  EffectiveRulesResponse,
  ExtractCVTextResponse,
  JobDescriptionAnalysisResponse,
  JobDescriptionProfileResponse,
  JobFitEvaluationResponse,
  JobFitEvaluationsResponse,
  PromptTemplateResponse,
  PromptTemplatesResponse,
  RecruitmentJobResponse,
  RecruitmentJobsResponse,
  ReportFeedbackListResponse,
  ReportFeedbackResponse,
  RuleResponse,
  RulesResponse,
  SeedPromptTemplatesResponse,
  SeedRulesResponse,
  SessionResponse,
  SubmitAnswerResponse,
  UserInterviewHistoryResponse
} from "./types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

type QueryPrimitive = string | number | boolean | null | undefined;

function buildQuery(params: Record<string, QueryPrimitive | QueryPrimitive[]>) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null && item !== "") {
          query.append(key, String(item));
        }
      });
      return;
    }
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });
  const queryString = query.toString();
  return queryString ? `?${queryString}` : "";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers
    }
  });

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    try {
      const error = (await response.json()) as { detail?: string };
      message = error.detail || message;
    } catch {
      if (response.status >= 500) {
        message = "后端服务不可用，请确认 API 已启动在 127.0.0.1:8000。";
      }
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function createInterview(payload: CreateInterviewPayload) {
  return request<CreateInterviewResponse>("/v1/interviews", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export type ListRecruitmentJobsParams = {
  status?: string | null;
  country_code?: string | null;
  city_id?: string | null;
  industry_id?: string | null;
  job_type_id?: string | null;
  work_mode_id?: string | null;
  visibility_scope?: string | null;
  limit?: number | null;
};

export function listRecruitmentJobs(params: ListRecruitmentJobsParams = {}) {
  return request<RecruitmentJobsResponse>(
    `/v1/recruitment-jobs${buildQuery({ status: "open", limit: 200, ...params })}`
  );
}

export function createRecruitmentJob(payload: {
  title: string;
  job_description: string;
}) {
  return request<RecruitmentJobResponse>("/v1/recruitment-jobs", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function analyzeJobDescription(payload: {
  job_description: string;
  role_title?: string | null;
  company_name?: string | null;
  level?: string | null;
  job_id?: string | null;
  persist?: boolean;
  force_refresh?: boolean;
}) {
  return request<JobDescriptionAnalysisResponse>("/v1/job-descriptions/analyze", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getJobDescriptionProfile(jobId: string) {
  return request<JobDescriptionProfileResponse>(
    `/v1/job-descriptions/${encodeURIComponent(jobId)}/profile`
  );
}

export function listUserCvs(userId: string) {
  return request<CVsResponse>(`/v1/users/${encodeURIComponent(userId)}/cvs`);
}

export function createUserCv(
  userId: string,
  payload: Pick<CandidateCV, "title" | "content"> & { source_filename?: string | null }
) {
  return request<CVResponse>(`/v1/users/${encodeURIComponent(userId)}/cvs`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function renameUserCv(userId: string, cvId: string, title: string) {
  return request<CVResponse>(
    `/v1/users/${encodeURIComponent(userId)}/cvs/${encodeURIComponent(cvId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ title })
    }
  );
}

export async function extractCvText(file: File) {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`${API_BASE}/v1/cvs/extract-text`, {
    method: "POST",
    body
  });

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    try {
      const error = (await response.json()) as { detail?: string };
      message = error.detail || message;
    } catch {
      if (response.status >= 500) {
        message = "后端服务不可用，请确认 API 已启动在 127.0.0.1:8000。";
      }
    }
    throw new Error(message);
  }

  return response.json() as Promise<ExtractCVTextResponse>;
}

export function analyzeCandidateProfile(payload: {
  cv_content: string;
  source_filename?: string | null;
  title?: string | null;
}) {
  return request<CandidateProfileResponse>("/v1/candidate-profiles/analyze", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getCandidateProfile(userId: string) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profile`
  );
}

export function listCandidateProfiles(userId: string) {
  return request<CandidateProfilesResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profiles?limit=50`
  );
}

export function getCandidateProfileById(userId: string, profileId: string) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profiles/${encodeURIComponent(
      profileId
    )}`
  );
}

export function generateCandidateProfileFromCv(
  userId: string,
  cvId: string,
  profileId?: string | null,
  jobContext?: {
    job_description?: string | null;
    role_title?: string | null;
    company_name?: string | null;
    level?: string | null;
    job_id?: string | null;
  }
) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profile/from-cv`,
    {
      method: "POST",
      body: JSON.stringify({
        cv_id: cvId,
        profile_id: profileId || undefined,
        job_description: jobContext?.job_description || undefined,
        role_title: jobContext?.role_title || undefined,
        company_name: jobContext?.company_name || undefined,
        level: jobContext?.level || undefined,
        job_id: jobContext?.job_id || undefined
      })
    }
  );
}

export function recordCandidateProfileCompletionAnswers(
  userId: string,
  answers: Array<{ question_id: string; answer: string }>,
  profileId?: string | null
) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profile/completion-answers`,
    {
      method: "POST",
      body: JSON.stringify({ answers, profile_id: profileId || undefined })
    }
  );
}

export function createJobFitEvaluation(
  userId: string,
  payload: {
    job_description: string;
    role_title: string;
    company_name?: string | null;
    level?: string | null;
    job_id?: string | null;
    cv_id?: string | null;
    profile_id?: string | null;
  }
) {
  return request<JobFitEvaluationResponse>(
    `/v1/users/${encodeURIComponent(userId)}/job-fit-evaluations`,
    {
      method: "POST",
      body: JSON.stringify(payload)
    }
  );
}

export function listJobFitEvaluations(userId: string) {
  return request<JobFitEvaluationsResponse>(
    `/v1/users/${encodeURIComponent(userId)}/job-fit-evaluations?limit=10`
  );
}

export function getJobFitEvaluation(userId: string, evaluationId: string) {
  return request<JobFitEvaluationResponse>(
    `/v1/users/${encodeURIComponent(userId)}/job-fit-evaluations/${encodeURIComponent(
      evaluationId
    )}`
  );
}

export function createApplicationMaterial(
  userId: string,
  payload: {
    job_description: string;
    role_title: string;
    company_name?: string | null;
    job_id?: string | null;
    cv_id?: string | null;
    profile_id?: string | null;
    job_fit_evaluation_id?: string | null;
    language: ApplicationMaterialLanguage;
    style: ApplicationMaterialStyle;
  }
) {
  return request<ApplicationMaterialResponse>(
    `/v1/users/${encodeURIComponent(userId)}/application-materials`,
    {
      method: "POST",
      body: JSON.stringify(payload)
    }
  );
}

export function listApplicationMaterials(userId: string) {
  return request<ApplicationMaterialsResponse>(
    `/v1/users/${encodeURIComponent(userId)}/application-materials?limit=10`
  );
}

export function getApplicationMaterial(userId: string, materialId: string) {
  return request<ApplicationMaterialResponse>(
    `/v1/users/${encodeURIComponent(userId)}/application-materials/${encodeURIComponent(
      materialId
    )}`
  );
}

export function listUserInterviews(userId: string) {
  return request<UserInterviewHistoryResponse>(
    `/v1/users/${encodeURIComponent(userId)}/interviews?limit=10`
  );
}

export function submitAnswer(sessionId: string, answer: string) {
  return request<SubmitAnswerResponse>(`/v1/interviews/${sessionId}/answers`, {
    method: "POST",
    body: JSON.stringify({ answer })
  });
}

export function getInterview(sessionId: string) {
  return request<SessionResponse>(`/v1/interviews/${sessionId}`);
}

export async function submitReportFeedback(sessionId: string, payload: unknown) {
  return request<ReportFeedbackResponse>(`/v1/interviews/${sessionId}/report-feedback`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listReportFeedback(sessionId: string) {
  return request<ReportFeedbackListResponse>(
    `/v1/interviews/${encodeURIComponent(sessionId)}/report-feedback`
  );
}

export function listInterviewRules(params: {
  scope?: string | null;
  industry_id?: string | null;
  job_id?: string | null;
  enabled_only?: boolean;
} = {}) {
  return request<RulesResponse>(`/v1/interview-rules${buildQuery(params)}`);
}

export function listEffectiveInterviewRules(params: {
  industry_id?: string | null;
  job_id?: string | null;
  rule_ids?: string[];
  disabled_global_rule_ids?: string[];
} = {}) {
  return request<EffectiveRulesResponse>(
    `/v1/interview-rules/effective${buildQuery(params)}`
  );
}

export function seedDefaultInterviewRules() {
  return request<SeedRulesResponse>("/v1/interview-rules/seed-defaults", {
    method: "POST"
  });
}

export function upsertInterviewRule(payload: unknown) {
  return request<RuleResponse>("/v1/interview-rules", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getInterviewRule(ruleId: string) {
  return request<RuleResponse>(`/v1/interview-rules/${encodeURIComponent(ruleId)}`);
}

export function updateInterviewRule(ruleId: string, payload: unknown) {
  return request<RuleResponse>(`/v1/interview-rules/${encodeURIComponent(ruleId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export function deleteInterviewRule(ruleId: string) {
  return request<void>(`/v1/interview-rules/${encodeURIComponent(ruleId)}`, {
    method: "DELETE"
  });
}

export function listPromptTemplates(enabledOnly = false) {
  return request<PromptTemplatesResponse>(
    `/v1/prompt-templates${buildQuery({ enabled_only: enabledOnly })}`
  );
}

export function seedDefaultPromptTemplates() {
  return request<SeedPromptTemplatesResponse>("/v1/prompt-templates/seed-defaults", {
    method: "POST"
  });
}

export function upsertPromptTemplate(payload: unknown) {
  return request<PromptTemplateResponse>("/v1/prompt-templates", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getPromptTemplate(templateId: string) {
  return request<PromptTemplateResponse>(
    `/v1/prompt-templates/${encodeURIComponent(templateId)}`
  );
}

export function updatePromptTemplate(templateId: string, payload: unknown) {
  return request<PromptTemplateResponse>(
    `/v1/prompt-templates/${encodeURIComponent(templateId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload)
    }
  );
}

export function deletePromptTemplate(templateId: string) {
  return request<void>(`/v1/prompt-templates/${encodeURIComponent(templateId)}`, {
    method: "DELETE"
  });
}
