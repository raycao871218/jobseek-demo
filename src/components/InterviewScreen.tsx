import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Languages, RefreshCw, Send, SkipForward, Sparkles } from "lucide-react";
import { useInterviewStore } from "../store";

const skippedAnswerValue = "__SKIPPED__";

export function InterviewScreen() {
  const {
    blueprint,
    currentQuestion,
    turns,
    loading,
    error,
    sessionId,
    answer,
    reconnect,
    endInterview
  } = useInterviewStore();
  const [draft, setDraft] = useState("");
  const [showEndConfirmation, setShowEndConfirmation] = useState(false);
  const [translatedTurnIds, setTranslatedTurnIds] = useState<Set<string>>(new Set());
  const transcriptRef = useRef<HTMLDivElement | null>(null);

  const questionNumber = useMemo(() => {
    if (!blueprint) return 1;
    const askedCount = turns.filter((turn) => turn.role === "interviewer").length;
    return Math.max(1, Math.min(askedCount, blueprint.max_questions));
  }, [blueprint, turns]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    transcript.scrollTo({
      top: transcript.scrollHeight,
      behavior: loading ? "auto" : "smooth"
    });
  }, [turns.length, loading]);

  if (!blueprint || !currentQuestion) return null;

  return (
    <section className="interview-screen flex min-w-0 flex-col overflow-hidden px-4 pt-4 md:h-full">
      <header className="w-full min-w-0 shrink-0">
        <div className="relative flex h-10 items-center justify-center">
          <button
            type="button"
            onClick={() => setShowEndConfirmation(true)}
            aria-label="返回面试设置"
            className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[17px] font-semibold text-ink">模拟面试</h1>
          <button
            type="button"
            onClick={() => setShowEndConfirmation(true)}
            className="absolute right-[-4px] h-10 px-1 text-[13px] font-semibold text-[#b44b59]"
          >
            结束面试
          </button>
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

        {error && sessionId ? (
          <div className="mt-3 rounded-[14px] border border-amber-200 bg-amber-50 px-3 py-3 text-xs leading-5 text-amber-800">
            <p>{error}</p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void reconnect()}
              className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 font-semibold text-amber-800 shadow-sm disabled:text-amber-300"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              重新连接
            </button>
          </div>
        ) : null}
      </header>

      <div
        ref={transcriptRef}
        className="interview-transcript mt-3 min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto pb-4 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="面试对话记录"
      >
        {turns.map((turn) =>
          turn.role === "interviewer" ? (
            <div key={turn.id} className="flex w-full min-w-0 items-end gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cloud text-brand">
                <Sparkles size={15} />
              </span>
              <div className="interview-bubble rounded-[14px] rounded-bl-[4px] border border-[#e2e9f3] bg-white px-3.5 py-3 shadow-soft">
                <p className="text-[11px] font-semibold text-brand">AI 面试官</p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-ink [overflow-wrap:anywhere]">
                  {turn.content}
                </p>
                {containsEnglishText(turn.content) ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={translatedTurnIds.has(turn.id)}
                      onClick={() => {
                        setTranslatedTurnIds((current) => {
                          const next = new Set(current);
                          if (next.has(turn.id)) next.delete(turn.id);
                          else next.add(turn.id);
                          return next;
                        });
                      }}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand"
                    >
                      <Languages size={14} />
                      {translatedTurnIds.has(turn.id) ? "收起翻译" : "中文翻译"}
                    </button>
                    {translatedTurnIds.has(turn.id) ? (
                      <div className="mt-2 rounded-[10px] bg-[#eef6ff] px-3 py-2.5 text-[13px] leading-5 text-[#506b91]">
                        <p className="text-[10px] font-semibold text-brand">中文参考翻译</p>
                        <p className="mt-1">
                          {translateInterviewQuestion(turn.content, blueprint.role_title)}
                        </p>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          ) : turn.content === skippedAnswerValue ? (
            <div key={turn.id} className="flex justify-center">
              <span className="rounded-full bg-[#eef3f8] px-3 py-1.5 text-xs font-medium text-[#71819a]">
                已跳过此题
              </span>
            </div>
          ) : (
            <div key={turn.id} className="flex w-full min-w-0 justify-end">
              <div className="interview-bubble rounded-[14px] rounded-br-[4px] bg-brand px-3.5 py-3 text-white shadow-[0_8px_18px_rgba(54,120,255,0.18)]">
                <p className="text-[11px] font-semibold text-white/75">我的回答</p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-white [overflow-wrap:anywhere]">
                  {turn.content}
                </p>
              </div>
            </div>
          )
        )}

        <div className="min-h-[52px]" aria-live="polite">
          {loading ? (
            <div className="flex w-full min-w-0 items-end gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-cloud text-brand">
                <Sparkles className="animate-pulse" size={15} />
              </span>
              <div className="interview-bubble rounded-[14px] rounded-bl-[4px] border border-[#e2e9f3] bg-white px-3.5 py-3 text-sm text-muted shadow-soft">
                正在生成下一题...
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <form
        className="interview-composer safe-bottom -mx-4 w-auto shrink-0 border-t border-[#e2e9f3] bg-white px-4 pt-2.5 shadow-[0_-8px_24px_rgba(37,56,89,0.05)]"
        onSubmit={(event) => {
          event.preventDefault();
          const value = draft.trim();
          if (!value) return;
          setDraft("");
          void answer(value);
        }}
      >
        <div className="mb-2 flex h-7 items-center justify-between gap-3 px-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setDraft("");
              void answer(skippedAnswerValue);
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-muted transition active:text-brand disabled:text-slate-300"
          >
            <SkipForward size={14} />
            跳过此题
          </button>
          <span className="text-[11px] text-muted">{draft.trim().length} 字</span>
        </div>

        <div
          className="flex w-full min-w-0 items-end gap-2 overflow-hidden rounded-[18px] border border-[#e2e9f3] bg-[#f6f8fc] p-2 transition focus-within:border-brand focus-within:bg-white focus-within:ring-4 focus-within:ring-brand/10"
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">回答当前问题</span>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={loading}
            rows={2}
            placeholder="输入你的回答..."
            className="min-h-12 max-h-28 w-full resize-none bg-transparent px-2 py-1.5 text-[16px] leading-6 text-ink outline-none placeholder:text-[#95a1b4] disabled:text-slate-400 md:text-sm"
          />
          </label>
          <button
            type="submit"
            disabled={loading || !draft.trim()}
            aria-label="提交回答"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_8px_18px_rgba(54,120,255,0.22)] transition active:scale-95 disabled:bg-slate-300 disabled:shadow-none"
          >
            <Send size={17} />
          </button>
        </div>
      </form>

      {showEndConfirmation ? (
        <EndInterviewConfirmation
          onCancel={() => setShowEndConfirmation(false)}
          onConfirm={() => {
            setShowEndConfirmation(false);
            endInterview();
          }}
        />
      ) : null}
    </section>
  );
}

function containsEnglishText(value: string) {
  return /[a-z]{3,}/i.test(value);
}

function translateInterviewQuestion(value: string, roleTitle: string) {
  const question = value.replace(/\s+/g, " ").trim();

  if (/introduce yourself|self-introduction|tell me about yourself/i.test(question)) {
    return `请简要介绍一下自己，重点说明与 ${roleTitle} 岗位最相关的经历，并举一到两个具体例子。`;
  }
  if (/why (?:are you interested|do you want)|motivat(?:e|ion)|interested in this role/i.test(question)) {
    return `你为什么对 ${roleTitle} 岗位感兴趣？请结合岗位要求和你的真实求职动机回答。`;
  }
  if (/competing priorities|multiple priorities|prioriti[sz]e|several tasks/i.test(question)) {
    return "请分享一次你同时处理多个优先任务的经历。你如何安排顺序，采取了哪些行动，最终结果如何？";
  }
  if (/conflict|disagreement|difficult team|team member/i.test(question)) {
    return "请分享一次你处理团队分歧或合作困难的经历。说明你如何沟通、解决问题，以及最终结果。";
  }
  if (/stakeholder|client|customer/i.test(question)) {
    return "请结合一个真实案例，说明你如何理解客户或相关方的需求、进行沟通并推动问题解决。";
  }
  if (/project|production system|personally own|ownership/i.test(question)) {
    return `请选择一段与 ${roleTitle} 岗位最相关的项目经历，说明你的具体职责、采取的行动、解决的问题和最终成果。`;
  }
  if (/challenge|difficult problem|problem did .* solve|solve a problem/i.test(question)) {
    return "请分享一次你解决复杂问题或应对挑战的经历。说明当时的情况、你的判断与行动，以及取得的结果。";
  }
  if (/failure|mistake|went wrong|did not go as planned/i.test(question)) {
    return "请分享一次失败、失误或结果未达预期的经历。你如何处理，之后学到了什么？";
  }
  if (/lead|leadership|influenc|persuad/i.test(question)) {
    return "请分享一次你带领他人或推动相关人员达成目标的经历，并说明你的做法和最终结果。";
  }
  if (/result|outcome|learn(?:ed|t)?|measure|impact/i.test(question)) {
    return "请进一步说明这段经历的最终结果、可衡量的影响，以及你从中获得的经验。";
  }
  if (/strength|weakness|improve/i.test(question)) {
    return `请结合 ${roleTitle} 岗位说明你的相关优势，以及目前仍希望继续提升的能力。`;
  }

  return `请结合你的真实经历回答这个问题，重点说明与 ${roleTitle} 岗位相关的背景、你的具体行动和最终结果。`;
}

function EndInterviewConfirmation({
  onCancel,
  onConfirm
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102a4c]/35 md:absolute">
      <button
        type="button"
        aria-label="关闭确认"
        className="absolute inset-0 cursor-default"
        onClick={onCancel}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="end-interview-title"
        className="safe-bottom relative w-full rounded-t-[24px] bg-white px-5 pb-5 pt-3 shadow-[0_-18px_50px_rgba(16,42,76,0.18)]"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#d7dfeb]" aria-hidden="true" />
        <h2 id="end-interview-title" className="mt-5 text-center text-[19px] font-bold text-ink">
          要结束这次练习吗？
        </h2>
        <p className="mt-2 text-center text-sm leading-6 text-muted">
          <span className="block">结束后会返回面试设置。</span>
          <span className="block">本次练习不会生成面试反馈。</span>
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-12 rounded-[14px] border border-[#dce5f1] bg-white text-sm font-semibold text-ink"
          >
            继续回答
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-[14px] bg-brand text-sm font-semibold text-white shadow-[0_8px_18px_rgba(54,120,255,0.2)]"
          >
            结束练习
          </button>
        </div>
      </section>
    </div>
  );
}
