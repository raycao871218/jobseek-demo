import { useEffect, useMemo, useRef, useState } from "react";
import { Send, TimerReset } from "lucide-react";
import { useInterviewStore } from "../store";
import { formatSeconds } from "../utils";

export function InterviewScreen() {
  const { blueprint, currentQuestion, turns, loading, answer } = useInterviewStore();
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns.length, loading]);

  const questionNumber = useMemo(() => {
    if (!currentQuestion || !blueprint) return 1;
    const index = blueprint.question_plan.findIndex(
      (item) => item.sample_question === currentQuestion.text
    );
    return index >= 0 ? index + 1 : Math.min(turns.filter((item) => item.role === "interviewer").length, blueprint.max_questions);
  }, [blueprint, currentQuestion, turns]);

  const planItem = blueprint?.question_plan[Math.max(0, questionNumber - 1)];
  if (!blueprint || !currentQuestion) return null;

  return (
    <section className="safe-bottom bg-slate-50 px-6 py-6">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[420px_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-lg border border-line bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold">{blueprint.role_title}</p>
                <p className="mt-1 text-sm text-muted">
                  Question {questionNumber} / {blueprint.max_questions}
                </p>
              </div>
              <div className="rounded-lg bg-slate-100 px-3 py-2 text-right">
                <p className="text-xs text-muted">Plan</p>
                <p className="text-sm font-semibold">{blueprint.timing.target_duration_minutes} min</p>
              </div>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-teal-700"
                style={{ width: `${Math.min(100, (questionNumber / blueprint.max_questions) * 100)}%` }}
              />
            </div>
          </div>

          <QuestionCard
            question={currentQuestion.text}
            competency={currentQuestion.competency}
            objective={currentQuestion.objective}
            seconds={planItem?.expected_answer_seconds}
          />
        </aside>

        <div className="flex min-h-[calc(100vh-140px)] flex-col rounded-lg border border-line bg-white">
          <div className="border-b border-line px-5 py-4">
            <p className="text-sm font-semibold">Interview transcript</p>
            <p className="mt-1 text-xs text-muted">Answer in English. Keep examples concrete and evidence-based.</p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={
                  turn.role === "candidate"
                    ? "ml-auto max-w-3xl rounded-lg bg-teal-700 p-3 text-sm leading-6 text-white"
                    : "max-w-3xl rounded-lg border border-line bg-slate-50 p-3 text-sm leading-6"
                }
              >
                {turn.content}
              </div>
            ))}
            {loading ? <div className="text-sm text-muted">AI is evaluating your answer...</div> : null}
            <div ref={endRef} />
          </div>

          <form
            className="border-t border-line bg-white px-5 py-4"
            onSubmit={(event) => {
              event.preventDefault();
              const value = draft.trim();
              if (!value) return;
              setDraft("");
              void answer(value);
            }}
          >
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={loading}
              rows={5}
              placeholder="Answer in English..."
              className="w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-teal-700 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={loading || !draft.trim()}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 text-sm font-semibold text-white disabled:bg-slate-300"
            >
              <Send size={16} />
              Submit Answer
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

function QuestionCard({
  question,
  competency,
  objective,
  seconds
}: {
  question: string;
  competency: string;
  objective: string;
  seconds?: number;
}) {
  return (
    <div className="rounded-lg border border-line bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-md bg-white px-2 py-1 text-xs font-medium text-teal-700">
          {competency}
        </span>
        {seconds ? (
          <span className="flex items-center gap-1 text-xs text-muted">
            <TimerReset size={14} />
            {formatSeconds(seconds)}
          </span>
        ) : null}
      </div>
      <p className="mt-4 text-base font-semibold leading-7">{question}</p>
      <p className="mt-3 text-xs leading-5 text-muted">{objective}</p>
    </div>
  );
}
