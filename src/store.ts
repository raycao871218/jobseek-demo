import { create } from "zustand";
import type {
  AnswerEvaluation,
  CreateInterviewPayload,
  FinalReport,
  InterviewBlueprint,
  InterviewQuestion,
  InterviewSession,
  InterviewTurn
} from "./types";
import { createInterview, getInterview, submitAnswer } from "./api";

type Stage = "prepare" | "interview" | "report-generating" | "report";

interface InterviewState {
  stage: Stage;
  sessionId: string | null;
  blueprint: InterviewBlueprint | null;
  currentQuestion: InterviewQuestion | null;
  turns: InterviewTurn[];
  evaluations: AnswerEvaluation[];
  finalReport: FinalReport | null;
  settingsReturnVersion: number;
  historyReturnVersion: number;
  lastStartPayload: CreateInterviewPayload | null;
  loading: boolean;
  error: string | null;
  start: (payload: CreateInterviewPayload) => Promise<void>;
  answer: (value: string) => Promise<void>;
  restore: (sessionId: string) => Promise<void>;
  reconnect: () => Promise<void>;
  revealReport: () => void;
  restartInterview: () => Promise<void>;
  returnToInterviewHistory: () => void;
  endInterview: () => void;
  reset: () => void;
}

const storageKey = "ai-interview-session-id";

type SetInterviewState = (
  partial:
    | Partial<InterviewState>
    | ((state: InterviewState) => Partial<InterviewState>)
) => void;

function applySessionState(
  set: SetInterviewState,
  sessionId: string,
  session: InterviewSession
) {
  window.localStorage.setItem(storageKey, sessionId);
  set({
    stage: session.status === "completed" ? "report" : "interview",
    sessionId,
    blueprint: session.blueprint,
    currentQuestion:
      session.status === "completed"
        ? null
        : session.questions[session.questions.length - 1] || null,
    turns: session.turns,
    evaluations: session.evaluations,
    finalReport: session.final_report,
    loading: false,
    error: null
  });
}

async function recoverSession(sessionId: string, attempts: number) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const data = await getInterview(sessionId);
      return data.session;
    } catch {
      if (attempt < attempts - 1) {
        await waitFor((attempt + 1) * 1500);
      }
    }
  }
  return null;
}

function waitFor(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export const useInterviewStore = create<InterviewState>((set, get) => ({
  stage: "prepare",
  sessionId: null,
  blueprint: null,
  currentQuestion: null,
  turns: [],
  evaluations: [],
  finalReport: null,
  settingsReturnVersion: 0,
  historyReturnVersion: 0,
  lastStartPayload: null,
  loading: false,
  error: null,

  async start(payload) {
    set({ loading: true, error: null, lastStartPayload: payload });
    try {
      const data = await createInterview(payload);
      window.localStorage.setItem(storageKey, data.session_id);
      set({
        stage: "interview",
        sessionId: data.session_id,
        blueprint: data.blueprint,
        currentQuestion: data.current_question,
        turns: [
          {
            id: data.current_question.id,
            role: "interviewer",
            content: data.current_question.text,
            question_id: data.current_question.id,
            created_at: new Date().toISOString()
          }
        ],
        evaluations: [],
        finalReport: null,
        loading: false
      });
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : "暂时无法开始面试，请稍后重试。"
      });
    }
  },

  async answer(value) {
    const { sessionId, currentQuestion, turns } = get();
    if (!sessionId || !currentQuestion) return;

    const candidateTurn: InterviewTurn = {
      id: crypto.randomUUID(),
      role: "candidate",
      content: value,
      question_id: currentQuestion.id,
      created_at: new Date().toISOString()
    };

    set({ loading: true, error: null, turns: [...turns, candidateTurn] });
    try {
      const data = await submitAnswer(sessionId, value);
      if (get().sessionId !== sessionId || get().stage !== "interview") return;

      const nextTurns = [...get().turns];
      if (data.next_question) {
        nextTurns.push({
          id: data.next_question.id,
          role: "interviewer",
          content: data.next_question.text,
          question_id: data.next_question.id,
          created_at: new Date().toISOString()
        });
      }

      set({
        stage: data.status === "completed" ? "report-generating" : "interview",
        currentQuestion: data.next_question,
        turns: nextTurns,
        evaluations: data.evaluation ? [...get().evaluations, data.evaluation] : get().evaluations,
        finalReport: data.final_report,
        loading: false
      });
    } catch (error) {
      if (get().sessionId !== sessionId || get().stage !== "interview") return;

      set({
        loading: true,
        error: "连接中断，正在尝试恢复面试进度..."
      });

      const recovered = await recoverSession(sessionId, 3);
      if (recovered) {
        applySessionState(set, sessionId, recovered);
        return;
      }

      set({
        loading: false,
        error:
          error instanceof Error
            ? `${error.message}。已保留当前面试，请点击重新连接。`
            : "连接中断，已保留当前面试，请点击重新连接。"
      });
    }
  },

  async restore(sessionId) {
    set({ loading: true, error: null });
    try {
      const data = await getInterview(sessionId);
      applySessionState(set, sessionId, data.session);
    } catch {
      window.localStorage.removeItem(storageKey);
      set({ loading: false, error: null });
    }
  },

  async reconnect() {
    const sessionId = get().sessionId || getStoredSessionId();
    if (!sessionId) return;

    set({ loading: true, error: "正在重新连接面试..." });
    const recovered = await recoverSession(sessionId, 3);
    if (recovered) {
      applySessionState(set, sessionId, recovered);
      return;
    }

    set({
      loading: false,
      error: "暂时无法重新连接，请检查网络后再试。刷新页面也会自动尝试恢复。"
    });
  },

  revealReport() {
    set({
      stage: "report",
      loading: false
    });
  },

  async restartInterview() {
    const payload = get().lastStartPayload;
    if (!payload) {
      get().endInterview();
      return;
    }

    window.localStorage.removeItem(storageKey);
    set({
      stage: "prepare",
      sessionId: null,
      blueprint: null,
      currentQuestion: null,
      turns: [],
      evaluations: [],
      finalReport: null,
      loading: false,
      error: null
    });
    await get().start(payload);
  },

  returnToInterviewHistory() {
    window.localStorage.removeItem(storageKey);
    set((state) => ({
      stage: "prepare",
      sessionId: null,
      blueprint: null,
      currentQuestion: null,
      turns: [],
      evaluations: [],
      finalReport: null,
      historyReturnVersion: state.historyReturnVersion + 1,
      loading: false,
      error: null
    }));
  },

  endInterview() {
    window.localStorage.removeItem(storageKey);
    set((state) => ({
      stage: "prepare",
      sessionId: null,
      blueprint: null,
      currentQuestion: null,
      turns: [],
      evaluations: [],
      finalReport: null,
      settingsReturnVersion: state.settingsReturnVersion + 1,
      loading: false,
      error: null
    }));
  },

  reset() {
    window.localStorage.removeItem(storageKey);
    set({
      stage: "prepare",
      sessionId: null,
      blueprint: null,
      currentQuestion: null,
      turns: [],
      evaluations: [],
      finalReport: null,
      loading: false,
      error: null
    });
  }
}));

export function getStoredSessionId() {
  return window.localStorage.getItem(storageKey);
}
