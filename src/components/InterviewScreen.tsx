import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Send, SkipForward, Sparkles } from "lucide-react";
import { useInterviewStore } from "../store";

export function InterviewScreen() {
  const { blueprint, currentQuestion, turns, loading, answer, reset } = useInterviewStore();
  const [draft, setDraft] = useState("");
  const [skipSelected, setSkipSelected] = useState(false);
  const transcriptRef = useRef<HTMLDivElement | null>(null);

  const questionNumber = useMemo(() => {
    if (!blueprint) return 1;
    const askedCount = turns.filter((turn) => turn.role === "interviewer").length;
    return Math.max(1, Math.min(askedCount, blueprint.max_questions));
  }, [blueprint, turns]);

  useEffect(() => {
    setSkipSelected(false);
  }, [currentQuestion?.id]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    transcript.scrollTo({ top: transcript.scrollHeight, behavior: "smooth" });
  }, [turns.length, loading]);

  if (!blueprint || !currentQuestion) return null;

  return (
    <section className="flex h-[100dvh] flex-col overflow-hidden px-4 pt-4 md:h-full">
      <header className="shrink-0">
        <div className="relative flex h-10 items-center justify-center">
          <button
            type="button"
            onClick={reset}
            aria-label="退出面试"
            className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[17px] font-semibold text-ink">模拟面试</h1>
        </div>

        <div className="mt-3 rounded-[14px] border border-[#e2e9f3] bg-white px-4 py-3 shadow-soft">
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e6edf7]" aria-hidden="true">
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-300"
                style={{ width: `${(questionNumber / blueprint.max_questions) * 100}%` }}
              />
            </div>
            <span className="shrink-0 text-[13px] font-semibold text-[#50607a]">
              {questionNumber}/{blueprint.max_questions}
            </span>
          </div>
        </div>

        <p
          className="mt-3 truncate text-center text-xs font-medium text-muted"
          title={blueprint.role_title}
        >
          {blueprint.role_title}
        </p>
      </header>

      <div
        ref={transcriptRef}
        className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pb-4 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="面试对话记录"
      >
        {turns.map((turn) =>
          turn.role === "interviewer" ? (
            <div key={turn.id} className="flex items-end gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cloud text-brand">
                <Sparkles size={15} />
              </span>
              <div className="max-w-[84%] rounded-[14px] rounded-bl-[4px] border border-[#e2e9f3] bg-white px-3.5 py-3 shadow-soft">
                <p className="text-[11px] font-semibold text-brand">AI 面试官</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-ink">
                  {turn.content}
                </p>
              </div>
            </div>
          ) : (
            <div key={turn.id} className="flex justify-end">
              <div className="max-w-[84%] rounded-[14px] rounded-br-[4px] bg-brand px-3.5 py-3 text-white shadow-[0_8px_18px_rgba(54,120,255,0.18)]">
                <p className="text-[11px] font-semibold text-white/75">我的回答</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-white">
                  {turn.content}
                </p>
              </div>
            </div>
          )
        )}

        {loading ? (
          <div className="flex items-end gap-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cloud text-brand">
              <Sparkles className="animate-pulse" size={15} />
            </span>
            <div className="rounded-[14px] rounded-bl-[4px] border border-[#e2e9f3] bg-white px-3.5 py-3 text-sm text-muted shadow-soft">
              正在生成下一题...
            </div>
          </div>
        ) : null}
      </div>

      <form
        className="safe-bottom -mx-4 shrink-0 border-t border-[#e2e9f3] bg-white px-4 pt-2.5 shadow-[0_-8px_24px_rgba(37,56,89,0.05)]"
        onSubmit={(event) => {
          event.preventDefault();
          const value = draft.trim();
          if (!value) return;
          setDraft("");
          setSkipSelected(false);
          void answer(value);
        }}
      >
        <div className="mb-2 flex h-7 items-center justify-between gap-3 px-1">
          <button
            type="button"
            disabled={loading}
            aria-pressed={skipSelected}
            onClick={() => {
              setDraft("");
              setSkipSelected((selected) => !selected);
            }}
            className={`flex items-center gap-1.5 text-xs font-semibold transition ${
              skipSelected ? "text-brand" : "text-muted"
            }`}
          >
            <SkipForward size={14} />
            {skipSelected ? "已选择跳过" : "跳过此题"}
          </button>
          <span className="text-[11px] text-muted">{draft.trim().length} 字</span>
        </div>

        <div
          className={`flex items-end gap-2 rounded-[18px] border bg-[#f6f8fc] p-2 transition focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/10 ${
            skipSelected ? "border-brand/40" : "border-[#e2e9f3] focus-within:border-brand"
          }`}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">回答当前问题</span>
          <textarea
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (skipSelected) setSkipSelected(false);
            }}
            disabled={loading}
            rows={2}
            placeholder="输入你的回答..."
            className="min-h-12 max-h-28 w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-6 text-ink outline-none placeholder:text-[#95a1b4] disabled:text-slate-400"
          />
          </label>
          <button
            type="submit"
            disabled={loading || skipSelected || !draft.trim()}
            aria-label="提交回答"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_8px_18px_rgba(54,120,255,0.22)] transition active:scale-95 disabled:bg-slate-300 disabled:shadow-none"
          >
            <Send size={17} />
          </button>
        </div>
      </form>
    </section>
  );
}
