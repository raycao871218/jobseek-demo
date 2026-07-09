import type {
  CandidateCV,
  CreateInterviewPayload,
  CreateInterviewResponse,
  CVResponse,
  CVsResponse,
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
      // Keep the HTTP fallback message.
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
  return request<RecruitmentJobsResponse>("/v1/recruitment-jobs?status=open");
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
