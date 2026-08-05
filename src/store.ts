import { create } from "zustand";
import type {
  AnswerEvaluation,
  CreateInterviewPayload,
  FinalReport,
  InterviewBlueprint,
  InterviewQuestion,
  InterviewTurn
} from "./types";
import { createInterview, getInterview, submitAnswer } from "./api";

type Stage = "prepare" | "interview" | "report";

interface InterviewState {
  stage: Stage;
  sessionId: string | null;
  blueprint: InterviewBlueprint | null;
  currentQuestion: InterviewQuestion | null;
  turns: InterviewTurn[];
  evaluations: AnswerEvaluation[];
  finalReport: FinalReport | null;
  settingsReturnVersion: number;
  loading: boolean;
  error: string | null;
  start: (payload: CreateInterviewPayload) => Promise<void>;
  answer: (value: string) => Promise<void>;
  restore: (sessionId: string) => Promise<void>;
  endInterview: () => void;
  reset: () => void;
}

const storageKey = "ai-interview-session-id";

export const useInterviewStore = create<InterviewState>((set, get) => ({
  stage: "prepare",
  sessionId: null,
  blueprint: null,
  currentQuestion: null,
  turns: [],
  evaluations: [],
  finalReport: null,
  settingsReturnVersion: 0,
  loading: false,
  error: null,

  async start(payload) {
    set({ loading: true, error: null });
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
        stage: data.status === "completed" ? "report" : "interview",
        currentQuestion: data.next_question,
        turns: nextTurns,
        evaluations: data.evaluation ? [...get().evaluations, data.evaluation] : get().evaluations,
        finalReport: data.final_report,
        loading: false
      });
    } catch (error) {
      if (get().sessionId !== sessionId || get().stage !== "interview") return;

      set({
        loading: false,
        error: error instanceof Error ? error.message : "回答提交失败，请重新提交。"
      });
    }
  },

  async restore(sessionId) {
    set({ loading: true, error: null });
    try {
      const data = await getInterview(sessionId);
      const session = data.session;
      set({
        stage: session.status === "completed" ? "report" : "interview",
        sessionId,
        blueprint: session.blueprint,
        currentQuestion: session.questions[session.questions.length - 1] || null,
        turns: session.turns,
        evaluations: session.evaluations,
        finalReport: session.final_report,
        loading: false
      });
    } catch {
      window.localStorage.removeItem(storageKey);
      set({ loading: false, error: null });
    }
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
