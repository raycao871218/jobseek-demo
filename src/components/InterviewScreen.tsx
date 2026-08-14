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
  const role = translateInterviewTerm(roleTitle) || roleTitle;
  const withoutDepthPrefix = question.replace(
    /^Let's go one level deeper into the actual work\.\s*/i,
    ""
  );
  const depthPrefix = withoutDepthPrefix === question ? "" : "我们再深入到实际工作层面。";

  if (/introduce yourself|self-introduction|tell me about yourself/i.test(question)) {
    return `${depthPrefix}请简要介绍一下自己，并说明你认为哪一段经历与 ${role} 岗位最相关，今天可以把它作为主要的工作样本来展开。`;
  }

  const concreteFollowUp = /^Could you make that more concrete with one real work example: what was the input, what did you personally do step by step, what output did you deliver, and how was it checked\??$/i;
  if (concreteFollowUp.test(question)) {
    return "请用一个真实工作例子把回答说得更具体：当时的输入或任务是什么，你个人一步步做了什么，交付了什么成果，以及这个成果是如何被检查的？";
  }

  const evidenceFollowUp = /^Can you add one specific example with the daily workflow, the people involved, the trade-offs you considered, and the result or quality signal\??$/i;
  if (evidenceFollowUp.test(question)) {
    return "你能补充一个具体例子吗？请说明日常工作流程、参与人员、你考虑过的取舍，以及最终结果或质量信号。";
  }

  const mentionedMatch = withoutDepthPrefix.match(
    /^You mentioned (.+?)\. What was the actual business or operational problem, what was your personal responsibility, and what changed because of your work\??$/i
  );
  if (mentionedMatch) {
    const anchor = translateInterviewTerm(mentionedMatch[1]);
    return `${depthPrefix}你提到了${anchor}。请说明当时真实的业务或运营问题是什么，你个人承担了什么责任，以及你的工作带来了什么变化？`;
  }

  const chooseMatch = withoutDepthPrefix.match(
    /^Choose (.+?)\. What was the actual business or operational responsibility, what information or records did you handle, what did you personally produce or update, how did you check accuracy, and what changed because of your work\??$/i
  );
  if (chooseMatch) {
    const anchor = translateInterviewTerm(chooseMatch[1]);
    return `${depthPrefix}请选择${anchor}。请说明当时真实的业务或运营职责是什么，你处理了哪些信息或记录，你个人产出或更新了什么，如何检查准确性，以及你的工作带来了什么变化？`;
  }

  const workSampleMatch = withoutDepthPrefix.match(
    /^Let's make this practical\. Pick a real work sample related to (.+?)\. Walk me through the day-to-day task from start to finish: what request or problem came in, what information or tools you used, what you personally produced, who reviewed or used it, and how you knew the work was good enough\??$/i
  );
  if (workSampleMatch) {
    const requirement = translateInterviewTerm(workSampleMatch[1]);
    return `${depthPrefix}我们把问题落到实际工作上。请选择一个与${requirement}相关的真实工作样本，从头到尾说明这项日常任务：最初收到的请求或问题是什么，你使用了哪些信息或工具，你个人产出了什么，谁审核或使用了这个成果，以及你如何判断工作质量已经达标？`;
  }

  const scenarioMatch = withoutDepthPrefix.match(
    /^Suppose you joined this (.+?) role and were asked to deliver a task involving (.+?) in the first few weeks\. What exact steps would you take, what stakeholders would you involve, what trade-offs or risks would you watch for, and what output would you hand over\??$/i
  );
  if (scenarioMatch) {
    const scenarioRole = translateInterviewTerm(scenarioMatch[1]);
    const requirement = translateInterviewTerm(scenarioMatch[2]);
    return `${depthPrefix}假设你入职${scenarioRole}岗位后的前几周，需要完成一项涉及${requirement}的任务。你会采取哪些具体步骤，会让哪些相关方参与，会关注哪些取舍或风险，最终会交付什么成果？`;
  }

  const failureMatch = withoutDepthPrefix.match(
    /^Tell me about a time work around (.+?) did not go smoothly\. What was the constraint or failure mode, how did you diagnose it, what did you change, and what did the result teach you for the next similar task\??$/i
  );
  if (failureMatch) {
    const requirement = translateInterviewTerm(failureMatch[1]);
    return `${depthPrefix}请分享一次围绕${requirement}的工作进展不顺利的经历。当时的限制或失败点是什么，你如何诊断问题，做了哪些调整，结果给你下一次处理类似任务带来了什么经验？`;
  }
  if (/why (?:are you interested|do you want)|motivat(?:e|ion)|interested in this role/i.test(question)) {
    return `${depthPrefix}你为什么对 ${role} 岗位感兴趣？请结合岗位要求和你的真实求职动机回答。`;
  }
  if (/competing priorities|multiple priorities|prioriti[sz]e|several tasks/i.test(question)) {
    return `${depthPrefix}请分享一次你同时处理多个优先任务的经历。请说明你如何判断优先级、安排顺序、采取了哪些行动，以及最终结果如何。`;
  }
  if (/conflict|disagreement|difficult team|team member/i.test(question)) {
    return `${depthPrefix}请分享一次你处理团队分歧或合作困难的经历。请说明分歧是什么、你如何沟通和推动解决，以及最终结果。`;
  }
  if (/stakeholder|client|customer/i.test(question)) {
    return translateQuestionByRequirements(question, role, depthPrefix);
  }
  if (/project|production system|personally own|ownership/i.test(question)) {
    return translateQuestionByRequirements(question, role, depthPrefix);
  }
  if (/challenge|difficult problem|problem did .* solve|solve a problem/i.test(question)) {
    return `${depthPrefix}请分享一次你解决复杂问题或应对挑战的经历。请说明当时的背景、问题本身、你的判断与行动，以及最终结果。`;
  }
  if (/failure|mistake|went wrong|did not go as planned/i.test(question)) {
    return `${depthPrefix}请分享一次失败、失误或结果未达预期的经历。请说明问题如何发生、你如何处理、做了哪些调整，以及之后学到了什么。`;
  }
  if (/lead|leadership|influenc|persuad/i.test(question)) {
    return `${depthPrefix}请分享一次你带领他人、影响他人或推动相关人员达成目标的经历。请说明目标、你的具体做法、涉及的人员和最终结果。`;
  }
  if (/result|outcome|learn(?:ed|t)?|measure|impact/i.test(question)) {
    return `${depthPrefix}请进一步说明这段经历的最终结果、可衡量的影响或质量信号，以及你从中获得的经验。`;
  }
  if (/strength|weakness|improve/i.test(question)) {
    return `${depthPrefix}请结合 ${role} 岗位说明你的相关优势，以及目前仍希望继续提升的能力。`;
  }

  return translateQuestionByRequirements(question, role, depthPrefix);
}

function translateQuestionByRequirements(question: string, roleTitle: string, prefix = "") {
  const topic = extractQuestionTopic(question);
  const translatedTopic = topic ? translateInterviewTerm(topic) : roleTitle;
  const requirements = extractAnswerRequirements(question);
  if (requirements.length) {
    return `${prefix}请围绕${translatedTopic}回答，并完整说明：${joinChineseList(requirements)}。`;
  }
  return `${prefix}请结合你的真实经历回答这个问题，重点说明与 ${roleTitle} 岗位相关的背景、你的具体责任、采取的行动、使用的信息或工具、交付成果、质量检查方式和最终结果。`;
}

function extractQuestionTopic(question: string) {
  const patterns = [
    /related to (.+?)(?:\.|,|\?|$)/i,
    /involving (.+?)(?: in the first few weeks|\.|,|\?|$)/i,
    /around (.+?) did not go smoothly/i,
    /about (?:a time|an example|one specific example) (.+?)(?:\.|,|\?|$)/i,
    /with (?:one real work example|one specific example)(?: about| involving)? (.+?)(?:\.|,|\?|$)/i
  ];
  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (match?.[1]) return match[1];
  }
  return "";
}

function extractAnswerRequirements(question: string) {
  const checks: Array<[RegExp, string]> = [
    [/situation|context|background/i, "当时的背景或场景"],
    [/request|input|problem came in|problem was|task/i, "收到的请求、输入、任务或问题"],
    [/personal(?:ly)? (?:responsibility|actions?|do)|what did you personally/i, "你个人承担的责任和具体行动"],
    [/step by step|exact steps|walk me through/i, "你采取的具体步骤"],
    [/tool|system|material|information|records?/i, "使用的信息、记录、工具或系统"],
    [/stakeholder|people involved|who reviewed|who used|client|customer/i, "涉及的相关方、客户、审核者或使用者"],
    [/trade-?off|risk|constraint|failure mode/i, "遇到的限制、风险、取舍或失败点"],
    [/output|deliverable|hand over|produced|update/i, "你产出、更新或交付的内容"],
    [/quality|checked|reviewed|good enough/i, "质量检查方式或判断标准"],
    [/result|outcome|impact|changed|learn(?:ed|t)?/i, "最终结果、影响或经验教训"]
  ];
  return checks.filter(([pattern]) => pattern.test(question)).map(([, label]) => label);
}

function joinChineseList(items: string[]) {
  if (items.length <= 1) return items[0] || "";
  return `${items.slice(0, -1).join("、")}，以及${items[items.length - 1]}`;
}

function translateInterviewTerm(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return trimmed;

  const exactTerms: Record<string, string> = {
    "the resume experience closest to invoice processing": "简历中最接近发票处理的经历",
    "the most relevant example from your resume": "你简历中最相关的一个例子",
    "one of the core responsibilities": "岗位核心职责之一",
    "invoice processing": "发票处理",
    "accounts payable/receivable": "应付/应收账款",
    "accounts payable": "应付账款",
    "accounts receivable": "应收账款",
    "account reconciliation": "账目对账",
    reconciliation: "对账",
    "financial data accuracy": "财务数据准确性",
    "accounting system records": "会计系统记录",
    "month-end reporting support": "月结报告支持",
    "month-end": "月结",
    "customer service": "客户服务",
    "group bookings": "团体预订",
    "booking notes": "预订备注",
    "customer follow-up": "客户跟进",
    "backend platform": "后端平台",
    "backend engineer": "后端工程师",
    "ai backend engineer": "AI 后端工程师",
    "accounts administrator": "Accounts Administrator",
    "administrative assistant": "行政助理"
  };
  const exact = exactTerms[trimmed.toLowerCase()];
  if (exact) return exact;

  let translated = trimmed;
  const phraseTerms: Array<[RegExp, string]> = [
    [/\bthis\s+(.+?)\s+role\b/i, "$1 岗位"],
    [/\brole\b/gi, "岗位"],
    [/\bwork sample\b/gi, "工作样本"],
    [/\bbusiness\b/gi, "业务"],
    [/\boperational\b/gi, "运营"],
    [/\bresponsibilit(?:y|ies)\b/gi, "职责"],
    [/\binvoice processing\b/gi, "发票处理"],
    [/\baccounts payable\/receivable\b/gi, "应付/应收账款"],
    [/\baccount reconciliation\b/gi, "账目对账"],
    [/\bfinancial data accuracy\b/gi, "财务数据准确性"],
    [/\baccounting system records\b/gi, "会计系统记录"],
    [/\bmonth-end reporting support\b/gi, "月结报告支持"]
  ];
  for (const [pattern, replacement] of phraseTerms) {
    translated = translated.replace(pattern, replacement);
  }
  return translated.trim();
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
