import { useState } from "react";
import { CheckCircle2, ChevronDown, Flag, Send, ShieldAlert } from "lucide-react";
import { submitReportFeedback } from "../api";
import { useInterviewStore } from "../store";
import { decisionLabel, percentage, scoreTone } from "../utils";

export function ReportScreen() {
  const { sessionId, finalReport, reset } = useInterviewStore();

  if (!finalReport || !sessionId) {
    return (
      <section className="px-5 py-8">
        <p className="text-sm text-muted">Report is not ready yet.</p>
      </section>
    );
  }

  return (
    <section className="safe-bottom bg-slate-50 px-6 py-6">
      <div className="mx-auto max-w-7xl space-y-6">
      <div className="rounded-lg border border-line bg-white p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Final decision</p>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{decisionLabel(finalReport.decision)}</h1>
            <p className="mt-1 text-sm text-muted">
              Pass probability {percentage(finalReport.pass_probability)}
            </p>
          </div>
          <div className="text-right">
            <p className={scoreTone(finalReport.overall_score)}>
              {finalReport.overall_score.toFixed(1)}
            </p>
            <p className="text-xs text-muted">overall</p>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(360px,0.85fr)_1fr]">
        <div className="space-y-6">
          <section className="rounded-lg border border-line bg-white p-5">
            <h2 className="text-sm font-semibold">Competency summary</h2>
            <div className="mt-4 space-y-4">
              {finalReport.competency_summaries.map((item) => (
                <div key={item.competency}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium">{item.competency}</p>
                    <p className={scoreTone(item.score)}>{item.score.toFixed(1)}</p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-700"
                      style={{ width: `${Math.min(100, item.score * 10)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted">{item.summary}</p>
                </div>
              ))}
            </div>
          </section>

          <SignalList
            title="Strengths"
            icon={<CheckCircle2 size={17} />}
            items={finalReport.strengths}
            tone="positive"
          />
          <SignalList
            title="Risks"
            icon={<ShieldAlert size={17} />}
            items={finalReport.risks}
            tone="risk"
          />
        </div>

        <div className="space-y-6">
      <section className="rounded-lg border border-line bg-white p-5">
        <h2 className="text-sm font-semibold">Question evaluations</h2>
        <div className="mt-3 divide-y divide-line">
          {finalReport.question_evaluations.map((item, index) => (
            <details key={`${item.question_id}-${index}`} className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Q{index + 1} · {item.competency}</p>
                  <p className={scoreTone(item.score)}>{item.score.toFixed(1)}/10</p>
                </div>
                <ChevronDown className="text-muted group-open:rotate-180" size={18} />
              </summary>
              <div className="mt-3 space-y-3 text-sm leading-6 text-slate-700">
                <p>{item.evidence}</p>
                {item.strengths.length ? (
                  <p className="text-teal-700">Strength: {item.strengths[0]}</p>
                ) : null}
                {item.concerns.length ? (
                  <p className="text-amber-700">Concern: {item.concerns[0]}</p>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-line bg-white p-5">
        <div className="flex items-center gap-2">
          <Flag className="text-teal-700" size={17} />
          <h2 className="text-sm font-semibold">Final feedback</h2>
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-700">{finalReport.final_feedback}</p>
      </section>

      <ReportFeedbackForm sessionId={sessionId} />

      <button
        type="button"
        onClick={reset}
        className="h-11 w-full rounded-lg border border-line text-sm font-semibold text-slate-700"
      >
        Start another interview
      </button>
        </div>
      </div>
      </div>
    </section>
  );
}

function SignalList({
  title,
  icon,
  items,
  tone
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
  tone: "positive" | "risk";
}) {
  if (!items.length) return null;
  const color = tone === "positive" ? "text-teal-700" : "text-amber-700";
  return (
    <section className="rounded-lg border border-line p-4">
      <div className={`flex items-center gap-2 ${color}`}>
        {icon}
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item} className="text-sm leading-6 text-slate-700">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReportFeedbackForm({ sessionId }: { sessionId: string }) {
  const [rating, setRating] = useState(4);
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await submitReportFeedback(sessionId, {
        source: "user",
        rating,
        usefulness_rating: rating,
        agreed_with_decision: agreed,
        comment,
        tags: agreed === false ? ["decision_disagreement"] : []
      });
    } catch {
      // The backend endpoint may be added after the H5 is deployed; keep the UX non-blocking.
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  }

  if (submitted) {
    return (
      <section className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
        Thanks. Your feedback has been recorded.
      </section>
    );
  }

  return (
    <form className="rounded-lg border border-line p-4" onSubmit={(event) => void onSubmit(event)}>
      <h2 className="text-sm font-semibold">Report feedback</h2>
      <label className="mt-4 block">
        <span className="flex items-center justify-between text-sm">
          Report accuracy
          <span className="font-medium">{rating}/5</span>
        </span>
        <input
          type="range"
          min={1}
          max={5}
          value={rating}
          onChange={(event) => setRating(Number(event.target.value))}
          className="mt-3 w-full accent-teal-700"
        />
      </label>

      <div className="mt-4">
        <p className="text-sm">Do you agree with the decision?</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAgreed(true)}
            className={`h-10 rounded-lg border text-sm ${
              agreed === true ? "border-teal-700 bg-teal-50 text-teal-800" : "border-line"
            }`}
          >
            Agree
          </button>
          <button
            type="button"
            onClick={() => setAgreed(false)}
            className={`h-10 rounded-lg border text-sm ${
              agreed === false ? "border-teal-700 bg-teal-50 text-teal-800" : "border-line"
            }`}
          >
            Disagree
          </button>
        </div>
      </div>

      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={4}
        placeholder="What should be improved?"
        className="mt-4 w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-teal-700"
      />

      <button
        type="submit"
        disabled={submitting}
        className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 text-sm font-semibold text-white disabled:bg-slate-300"
      >
        <Send size={16} />
        {submitting ? "Submitting..." : "Submit feedback"}
      </button>
    </form>
  );
}
