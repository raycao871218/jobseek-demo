import type {
  ApplicationMaterialLanguage,
  ApplicationMaterialResponse,
  ApplicationMaterialsResponse,
  ApplicationMaterialStyle,
  CandidateCV,
  CandidateProfileResponse,
  CreateInterviewPayload,
  CreateInterviewResponse,
  CVResponse,
  CVsResponse,
  JobDescriptionAnalysisResponse,
  JobDescriptionProfileResponse,
  JobFitEvaluationResponse,
  JobFitEvaluationsResponse,
  RecruitmentJobResponse,
  RecruitmentJobsResponse,
  SessionResponse,
  SubmitAnswerResponse,
  UserInterviewHistoryResponse
} from "./types";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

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

  return (await response.json()) as T;
}

export function createInterview(payload: CreateInterviewPayload) {
  return request<CreateInterviewResponse>("/v1/interviews", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function listRecruitmentJobs() {
  return request<RecruitmentJobsResponse>("/v1/recruitment-jobs?status=open&limit=200");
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

export function getCandidateProfile(userId: string) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profile`
  );
}

export function generateCandidateProfileFromCv(userId: string, cvId: string) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profile/from-cv`,
    {
      method: "POST",
      body: JSON.stringify({ cv_id: cvId })
    }
  );
}

export function recordCandidateProfileCompletionAnswers(
  userId: string,
  answers: Array<{ question_id: string; answer: string }>
) {
  return request<CandidateProfileResponse>(
    `/v1/users/${encodeURIComponent(userId)}/candidate-profile/completion-answers`,
    {
      method: "POST",
      body: JSON.stringify({ answers })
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

export function createApplicationMaterial(
  userId: string,
  payload: {
    job_description: string;
    role_title: string;
    company_name?: string | null;
    job_id?: string | null;
    cv_id?: string | null;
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
  return request(`/v1/interviews/${sessionId}/report-feedback`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
