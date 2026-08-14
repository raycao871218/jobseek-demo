import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock3,
  FileX2,
  Flag,
  Info,
  ListChecks,
  Send,
  Sparkles,
  Star,
  Target,
  UsersRound,
  X
} from "lucide-react";
import { listReportFeedback, submitReportFeedback } from "../api";
import { useInterviewStore } from "../store";
import type { AnswerEvaluation, Decision, InterviewTurn, ReportFeedback } from "../types";

export function ReportScreen() {
  const { sessionId, finalReport, blueprint, turns, reset } = useInterviewStore();
  const [selectedQuestion, setSelectedQuestion] = useState<number | null>(null);
  const [showOverallDetails, setShowOverallDetails] = useState(false);
  const [showStrengths, setShowStrengths] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [showAnswerHistory, setShowAnswerHistory] = useState(false);
  const [showScoreInfo, setShowScoreInfo] = useState(false);
  const [feedbackHistory, setFeedbackHistory] = useState<ReportFeedback[]>([]);
  const [feedbackHistoryError, setFeedbackHistoryError] = useState("");
  const submittedAnswers = turns.filter((turn) => turn.role === "candidate");
  const completedAt = turns[turns.length - 1]?.created_at;

  async function refreshFeedbackHistory() {
    if (!sessionId) return;
    try {
      const data = await listReportFeedback(sessionId);
      setFeedbackHistory(data.feedback);
      setFeedbackHistoryError("");
    } catch (error) {
      setFeedbackHistoryError(error instanceof Error ? error.message : "反馈记录加载失败");
    }
  }

  useEffect(() => {
    void refreshFeedbackHistory();
  }, [sessionId]);

  if (!finalReport || !sessionId) {
    return (
      <section className="safe-bottom px-4 py-4">
        <ReportHeader title="面试反馈" onBack={reset} />
        <div className="mt-5 rounded-[14px] border border-[#e2e9f3] bg-white p-5 text-center shadow-soft">
          <Sparkles className="mx-auto animate-pulse text-brand" size={22} />
          <p className="mt-3 text-sm text-muted">面试反馈正在生成，请稍后查看。</p>
        </div>
      </section>
    );
  }

  const askedQuestionCount = new Set(
    turns
      .filter((turn) => turn.role === "interviewer")
      .map((turn) => turn.question_id || turn.id)
  ).size;
  const totalQuestionCount = Math.max(
    askedQuestionCount,
    finalReport.question_evaluations.length,
    submittedAnswers.length
  );
  const validAnswerCount = submittedAnswers.filter(isValidInterviewAnswer).length;
  const currentExperienceGaps = finalReport.risks.filter(isCurrentExperienceGap);
  const priorityImprovements = finalReport.risks.filter((item) => !isCurrentExperienceGap(item));
  const practiceIncomplete =
    totalQuestionCount > 0 && validAnswerCount * 2 < totalQuestionCount;

  if (practiceIncomplete) {
    return (
      <IncompletePracticeReport
        roleTitle={blueprint?.role_title || "本次模拟面试"}
        totalQuestionCount={totalQuestionCount}
        validAnswerCount={validAnswerCount}
        turns={turns}
        onRestart={reset}
      />
    );
  }

  return (
    <section className="safe-bottom px-4 py-4">
      <ReportHeader title="面试反馈" onBack={reset} />

      <h2 className="mt-4 text-[17px] font-semibold text-ink">整体反馈</h2>

      <section className="mt-3 rounded-[22px] border border-[#dce8f8] bg-[#eef6ff] px-5 py-5 text-center shadow-soft">
        <p className="mx-auto max-w-[290px] text-[13px] font-semibold leading-5 text-[#50607a]">
          {blueprint?.role_title || "本次模拟面试"}
        </p>
        <div
          className={`mx-auto mt-5 grid h-16 w-16 place-items-center rounded-full border-[3px] ${performanceBadgeTone(
            finalReport.overall_score
          )}`}
        >
          <Award size={31} strokeWidth={1.8} />
        </div>
        <div className="mt-4 flex items-center justify-center gap-2">
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-ink">
            {performanceLabel(finalReport.overall_score)}
          </h1>
          <button
            type="button"
            onClick={() => setShowScoreInfo(true)}
            aria-label="查看反馈说明"
            className="grid h-8 w-8 place-items-center rounded-full text-muted transition active:bg-white/70"
          >
            <Info size={17} />
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">{formatReportDate(completedAt)}</p>
        <p className="mt-1 text-[11px] text-muted">
          英文面试 · {finalReport.question_evaluations.length} 道问题
        </p>
      </section>

      <section className="mt-3 rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold text-muted">练习结论</p>
            <h3 className="mt-1 text-[20px] font-bold text-ink">
              {decisionLabel(finalReport.decision)}
            </h3>
            <p className="mt-1 text-xs text-muted">
              通过可能性 {formatProbability(finalReport.pass_probability)}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className={`text-[24px] font-bold leading-none ${performanceTone(finalReport.overall_score)}`}>
              {formatScore(finalReport.overall_score)}
            </p>
            <p className="mt-1 text-[11px] text-muted">总体得分 / 10</p>
          </div>
        </div>
      </section>

      <section className="mt-3">
        <button
          type="button"
          aria-expanded={showOverallDetails}
          onClick={() => setShowOverallDetails((current) => !current)}
          className="flex w-full items-center justify-between gap-3 rounded-[14px] border border-[#e2e9f3] bg-white px-4 py-3.5 text-left shadow-soft active:bg-[#f8faff]"
        >
          <span>
            <span className="block text-[15px] font-semibold text-ink">查看完整整体反馈</span>
            <span className="mt-1 block text-xs text-muted">
              {finalReport.competency_summaries.length} 项能力 · 总体反馈
            </span>
          </span>
          <ChevronDown
            className={`shrink-0 text-slate-400 transition-transform ${showOverallDetails ? "rotate-180" : ""}`}
            size={18}
          />
        </button>

        {showOverallDetails ? (
          <div className="mt-3 space-y-3">
            <section className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
              <h3 className="text-[16px] font-semibold text-ink">能力表现</h3>
              <p className="mt-1 text-xs leading-5 text-muted">
                根据本次回答，查看各项能力的表现情况。
              </p>
              <div className="mt-4 space-y-4">
                {finalReport.competency_summaries.map((item, index) => (
                  <div
                    key={`${item.competency}-${index}`}
                    className={index === finalReport.competency_summaries.length - 1 ? "" : "border-b border-line/70 pb-4"}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-ink">{localizeCompetency(item.competency)}</p>
                      <span className={`text-xs font-semibold ${performanceTone(item.score)}`}>
                        {formatScore(item.score)} · {performanceLabel(item.score)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#edf1f6]">
                      <div
                        className={`h-full rounded-full ${scoreBarTone(item.score)}`}
                        style={{ width: `${scorePercent(item.score)}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs leading-5 text-muted">{localizeReportText(item.summary)}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
              <div className="flex items-center gap-2">
                <Flag className="text-brand" size={18} />
                <h3 className="text-[15px] font-semibold text-ink">总体反馈</h3>
              </div>
              <p className="mt-3 text-sm leading-7 text-[#50607a]">
                {localizeReportText(finalReport.final_feedback)}
              </p>
            </section>
          </div>
        ) : null}
      </section>

      {priorityImprovements.length ? (
        <section className="mt-5">
          <div className="flex items-center gap-2">
            <Target className="text-brand" size={18} />
            <h2 className="text-[17px] font-semibold text-ink">优先改进</h2>
          </div>
          <div className="mt-3 space-y-2">
            {priorityImprovements.slice(0, 3).map((item, index) => (
              <article key={item} className="rounded-[12px] border border-[#e2e9f3] bg-white px-4 py-4 shadow-soft">
                <p className="text-xs font-semibold text-brand">建议 {index + 1}</p>
                <p className="mt-2 text-sm leading-6 text-[#50607a]">{localizeReportText(item)}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {currentExperienceGaps.length ? (
        <section className="mt-5">
          <div className="flex items-center gap-2">
            <Info className="text-[#8a681f]" size={18} />
            <h2 className="text-[17px] font-semibold text-ink">当前经验缺口</h2>
          </div>
          <div className="mt-3 space-y-2">
            {currentExperienceGaps.slice(0, 3).map((item) => (
              <article key={item} className="rounded-[12px] border border-[#ead9b4] bg-[#fffaf0] px-4 py-4 shadow-soft">
                <p className="text-sm leading-6 text-[#6d5524]">{localizeReportText(item)}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {finalReport.strengths.length ? (
        <section className="mt-5 overflow-hidden rounded-[14px] border border-[#d8f0e6] bg-[#f5fbf8] shadow-soft">
          <button
            type="button"
            aria-expanded={showStrengths}
            onClick={() => setShowStrengths((current) => !current)}
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
          >
            <span className="flex items-center gap-2 text-[#29745a]">
              <CheckCircle2 size={18} />
              <span className="text-[15px] font-semibold">本次亮点</span>
              <span className="text-xs font-medium text-[#5f8b7a]">{finalReport.strengths.length} 项</span>
            </span>
            <ChevronDown
              className={`shrink-0 text-[#5f8b7a] transition-transform ${showStrengths ? "rotate-180" : ""}`}
              size={18}
            />
          </button>
          {showStrengths ? (
            <div className="space-y-2 border-t border-[#d8f0e6] px-4 py-3">
              {finalReport.strengths.slice(0, 3).map((item) => (
                <p key={item} className="text-sm leading-6 text-[#47695d]">{localizeReportText(item)}</p>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="text-[17px] font-semibold text-ink">逐题反馈</h2>
        <div className="mt-3 space-y-2">
          {finalReport.question_evaluations.map((item, index) => {
            const expanded = selectedQuestion === index;
            return (
              <article
                key={`${item.question_id}-${index}`}
                className={`overflow-hidden rounded-[12px] border bg-white shadow-soft transition ${
                  expanded ? "border-brand/35" : "border-[#e2e9f3]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setSelectedQuestion(expanded ? null : index)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left active:bg-[#f8faff]"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-6 text-ink">
                      第 {index + 1} 题｜{localizeCompetency(item.competency)}
                    </span>
                    <span className={`mt-1 block text-xs font-semibold ${performanceTone(item.score)}`}>
                      {formatScore(item.score)} · {performanceLabel(item.score)}
                    </span>
                  </span>
                  <ChevronDown
                    className={`shrink-0 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`}
                    size={18}
                  />
                </button>
                {expanded ? <QuestionFeedbackDetails evaluation={item} turns={turns} /> : null}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-5">
        <button
          type="button"
          aria-expanded={showFeedbackForm}
          onClick={() => setShowFeedbackForm((current) => !current)}
          className="flex h-12 w-full items-center justify-between rounded-[14px] border border-[#e2e9f3] bg-white px-4 text-sm font-semibold text-[#50607a] shadow-soft"
        >
          评价这份反馈
          <ChevronDown
            className={`text-slate-400 transition-transform ${showFeedbackForm ? "rotate-180" : ""}`}
            size={18}
          />
        </button>
        {showFeedbackForm ? (
          <ReportFeedbackForm
            sessionId={sessionId}
            onSubmitted={() => void refreshFeedbackHistory()}
          />
        ) : null}
        <ReportFeedbackHistory
          feedback={feedbackHistory}
          error={feedbackHistoryError}
        />
      </section>

      {submittedAnswers.length ? (
        <section className="mt-5">
          <button
            type="button"
            onClick={() => setShowAnswerHistory((current) => !current)}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-[#dce5f2] bg-white text-sm font-semibold text-[#50607a]"
          >
            <CheckCircle2 size={16} className="text-brand" />
            {showAnswerHistory
              ? "收起本次回答记录"
              : `查看本次回答记录（${submittedAnswers.length}）`}
          </button>
          {showAnswerHistory ? (
            <div className="mt-3 space-y-2">
              {submittedAnswers.map((turn, index) => (
                <article
                  key={turn.id}
                  className="rounded-[14px] border border-[#dce5f2] bg-white px-4 py-3 shadow-[0_8px_18px_rgba(16,42,76,0.04)]"
                >
                  <p className="text-xs font-semibold text-brand">第 {index + 1} 题回答</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#50607a]">
                    {turn.content === "__SKIPPED__" ? "已跳过此题" : turn.content}
                  </p>
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <button
        type="button"
        onClick={reset}
        className="mt-4 h-12 w-full rounded-[14px] bg-brand px-5 text-sm font-semibold text-white shadow-[0_12px_26px_rgba(54,120,255,0.22)] active:scale-[0.98]"
      >
        开始新的面试
      </button>

      {showScoreInfo ? <ScoreInfoSheet onClose={() => setShowScoreInfo(false)} /> : null}
    </section>
  );
}

function IncompletePracticeReport({
  roleTitle,
  totalQuestionCount,
  validAnswerCount,
  turns,
  onRestart
}: {
  roleTitle: string;
  totalQuestionCount: number;
  validAnswerCount: number;
  turns: InterviewTurn[];
  onRestart: () => void;
}) {
  const [showQuestionHistory, setShowQuestionHistory] = useState(false);
  const questions = turns.filter((turn) => turn.role === "interviewer");

  return (
    <section className="safe-bottom flex min-h-[100dvh] flex-col px-4 py-4">
      <ReportHeader title="面试反馈" onBack={onRestart} />

      <h2 className="mt-5 text-[18px] font-semibold text-ink">本次练习</h2>

      <section className="mt-4 rounded-[22px] border border-[#dce8f8] bg-[#eef6ff] p-5 shadow-soft">
        <div className="flex items-start gap-4">
          <span className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full border-2 border-[#f4c77f] bg-[#fffaf2] text-[#c97916]">
            <FileX2 size={34} strokeWidth={1.8} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-[#647695]">{roleTitle}</p>
            <span className="mt-3 inline-flex rounded-full bg-[#fff0d8] px-2.5 py-1 text-xs font-semibold text-[#c66c10]">
              未完成
            </span>
            <h1 className="mt-3 text-[24px] font-bold leading-[1.3] tracking-[-0.03em] text-ink">
              本次练习未完成
            </h1>
            <p className="mt-2 text-xs text-muted">
              英文面试 · {totalQuestionCount} 道问题
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-[100px_1fr] gap-4 border-t border-[#cfdef2] pt-5">
          <div className="border-r border-[#cfdef2] pr-4">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#51627c]">
              有效回答
              <Info size={15} />
            </div>
            <p className="mt-3 text-[30px] font-bold leading-none text-brand">
              {validAnswerCount}
              <span className="ml-1 text-[17px] font-semibold text-[#5f6f89]">
                / {totalQuestionCount}
              </span>
            </p>
          </div>
          <div className="text-[12px] leading-6 text-[#50607a]">
            <p>多数问题未收到有效回答，暂时无法生成完整评分。</p>
            <p className="mt-1">完成回答后，AI 才能分析你的表达和岗位匹配度。</p>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-[18px] font-semibold text-ink">下次可以这样回答</h2>
        <div className="mt-3 space-y-2.5">
          <PracticeTip
            icon={<Clock3 size={25} />}
            title="每题至少回答 30–60 秒"
            description="先说结论，再补充一个具体例子。"
          />
          <PracticeTip
            icon={<Star size={25} />}
            title="用 STAR 结构讲经历"
            description="说明情境、任务、行动和结果。"
          />
          <PracticeTip
            icon={<UsersRound size={25} />}
            title="没有工作经验也没关系"
            description="课程项目、社团或志愿经历都可以。"
          />
        </div>
      </section>

      <section className="mt-3 overflow-hidden rounded-[14px] border border-[#dce5f2] bg-white shadow-soft">
        <button
          type="button"
          aria-expanded={showQuestionHistory}
          onClick={() => setShowQuestionHistory((current) => !current)}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left"
        >
          <ListChecks className="shrink-0 text-brand" size={22} />
          <span className="flex-1 text-sm font-semibold text-ink">查看本次问题记录</span>
          <ChevronDown
            className={`text-slate-400 transition-transform ${
              showQuestionHistory ? "rotate-180" : ""
            }`}
            size={18}
          />
        </button>
        {showQuestionHistory ? (
          <div className="space-y-3 border-t border-[#e5ebf4] bg-[#fbfcfe] px-4 py-4">
            {questions.map((question, index) => {
              const candidateAnswer = turns.find(
                (turn) =>
                  turn.role === "candidate" && turn.question_id === question.question_id
              );
              return (
                <article
                  key={question.id}
                  className="border-b border-[#e5ebf4] pb-3 last:border-0 last:pb-0"
                >
                  <p className="text-xs font-semibold text-brand">第 {index + 1} 题</p>
                  <p className="mt-1 text-[13px] leading-5 text-ink">{question.content}</p>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    {candidateAnswer
                      ? candidateAnswer.content === "__SKIPPED__"
                        ? "已跳过此题"
                        : candidateAnswer.content
                      : "未回答"}
                  </p>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>

      <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
        <button
          type="button"
          onClick={onRestart}
          className="h-12 w-full rounded-[14px] bg-brand px-5 text-sm font-semibold text-white shadow-[0_12px_26px_rgba(54,120,255,0.22)] active:scale-[0.98]"
        >
          重新开始练习
        </button>
      </div>
    </section>
  );
}

function PracticeTip({
  icon,
  title,
  description
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <article className="flex min-h-[82px] items-center gap-4 rounded-[14px] border border-[#dce5f2] bg-white px-4 py-3 shadow-soft">
      <span className="grid h-11 w-11 shrink-0 place-items-center text-brand">{icon}</span>
      <div className="min-w-0">
        <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
      </div>
    </article>
  );
}

function isValidInterviewAnswer(turn: InterviewTurn) {
  const normalized = turn.content.trim();
  if (!normalized || normalized === "__SKIPPED__") return false;
  if (
    /^(跳过|已跳过|不知道|不清楚|没有|无|不会|skip|skipped|i don't know|idk|n\/a|na)$/i.test(
      normalized
    )
  ) {
    return false;
  }
  if (/^[\d\s.,!?，。！？-]+$/.test(normalized)) return false;

  const compact = normalized.replace(/\s+/g, "");
  const chineseCharacterCount = (compact.match(/[\u3400-\u9fff]/g) || []).length;
  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  return chineseCharacterCount >= 8 || wordCount >= 5 || compact.length >= 20;
}

function ScoreInfoSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102a4c]/35 md:absolute">
      <button
        type="button"
        aria-label="关闭反馈说明"
        onClick={onClose}
        className="absolute inset-0"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="score-info-title"
        className="relative max-h-[88%] w-full overflow-y-auto rounded-t-[24px] bg-white px-5 pb-6 pt-4 shadow-[0_-18px_50px_rgba(16,42,76,0.16)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#dce5f2]" aria-hidden="true" />
        <div className="relative mt-3 flex min-h-10 items-center justify-center">
          <h2 id="score-info-title" className="text-[17px] font-semibold text-ink">
            如何理解这份反馈
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
          >
            <X size={22} />
          </button>
        </div>

        <p className="mt-4 text-sm leading-7 text-[#50607a]">
          AI 会结合目标岗位、个人简历和本次已提交的回答整理反馈，帮助你看清哪些表达已经有效，哪些内容还需要继续完善。
        </p>

        <InfoSection title="反馈主要关注什么">
          <InfoRow number="01" title="是否回答了问题" description="判断回答是否围绕题目重点展开。" />
          <InfoRow number="02" title="经历是否具体" description="查看是否说明了真实情境、个人行动和实际结果。" />
          <InfoRow number="03" title="是否联系目标岗位" description="判断你的经验是否回应了岗位所看重的能力。" />
          <InfoRow number="04" title="表达是否清楚" description="关注内容组织、逻辑顺序和表达完整度。" />
        </InfoSection>

        <InfoSection title="表现等级如何理解">
          <LevelRow label="表现较好" tone="good" description="回答重点清楚，并有较具体的经历或结果作为支撑。" />
          <LevelRow label="一般" tone="average" description="已经回应问题，但细节、结构或岗位关联仍不够充分。" />
          <LevelRow label="需要改进" tone="improve" description="回答内容较少、偏离重点，或缺少能够支撑观点的具体信息。" />
        </InfoSection>

        <InfoSection title="分数和通过可能性">
          <p className="text-sm leading-7 text-[#50607a]">
            总体得分用于汇总本次回答在多个能力维度上的表现；通过可能性表示当前回答与练习标准的接近程度。两项结果都用于帮助复盘，不等同于真实招聘结果。
          </p>
        </InfoSection>

        <div className="mt-5 rounded-[12px] bg-[#f6f8fc] px-4 py-3 text-xs leading-5 text-muted">
          AI 反馈可能存在遗漏或误差，请根据自己的真实经历判断，并将建议用于练习和调整表达。
        </div>
      </section>
    </div>
  );
}

function InfoSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function InfoRow({
  number,
  title,
  description
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cloud text-[11px] font-semibold text-brand">
        {number}
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-xs leading-5 text-muted">{description}</p>
      </div>
    </div>
  );
}

function LevelRow({
  label,
  tone,
  description
}: {
  label: string;
  tone: "good" | "average" | "improve";
  description: string;
}) {
  const toneClass = {
    good: "bg-[#e9f8f1] text-[#16875f]",
    average: "bg-[#eef6ff] text-brand",
    improve: "bg-[#fff4e5] text-[#b86a18]"
  }[tone];

  return (
    <div className="rounded-[12px] border border-[#e2e9f3] bg-white p-3">
      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${toneClass}`}>
        {label}
      </span>
      <p className="mt-2 text-xs leading-5 text-muted">{description}</p>
    </div>
  );
}

function QuestionFeedbackDetails({
  evaluation,
  turns
}: {
  evaluation: AnswerEvaluation;
  turns: InterviewTurn[];
}) {
  const question = turns.find(
    (turn) => turn.role === "interviewer" && turn.question_id === evaluation.question_id
  );
  const candidateAnswer = turns.find(
    (turn) => turn.role === "candidate" && turn.question_id === evaluation.question_id
  );
  const concerns = evaluation.concerns.length ? evaluation.concerns : [evaluation.evidence];

  return (
    <div className="space-y-4 border-t border-[#e5ebf4] bg-[#fbfcfe] px-4 py-4">
      <FeedbackDetail title="面试问题">
        <p className="text-sm font-semibold leading-6 text-ink">
          {question?.content || localizeCompetency(evaluation.competency)}
        </p>
      </FeedbackDetail>
      <FeedbackDetail title="我的回答">
        <p className="whitespace-pre-wrap text-sm leading-6 text-[#50607a]">
          {candidateAnswer?.content || "未找到已提交的回答。"}
        </p>
      </FeedbackDetail>
      {evaluation.strengths.length ? (
        <FeedbackDetail title="回答亮点">
          <div className="space-y-1.5">
            {evaluation.strengths.map((item) => (
              <p key={item} className="text-sm leading-6 text-[#29745a]">
                {localizeReportText(item)}
              </p>
            ))}
          </div>
        </FeedbackDetail>
      ) : null}
      <FeedbackDetail title="可以改进">
        <div className="space-y-1.5">
          {concerns.map((item) => (
            <p key={item} className="text-sm leading-6 text-[#9a5b16]">
              {localizeReportText(item)}
            </p>
          ))}
        </div>
      </FeedbackDetail>
      {evaluation.recommendation ? (
        <FeedbackDetail title="下次可这样回答">
          <p className="text-sm leading-6 text-[#50607a]">
            {localizeReportText(evaluation.recommendation)}
          </p>
        </FeedbackDetail>
      ) : null}
    </div>
  );
}

function FeedbackDetail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-xs font-semibold text-muted">{title}</h3>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

function ReportHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="relative flex h-10 items-center justify-center">
      <button
        type="button"
        onClick={onBack}
        aria-label="返回"
        className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
      >
        <ChevronLeft size={22} />
      </button>
      <h1 className="text-[17px] font-semibold text-ink">{title}</h1>
    </header>
  );
}

function localizeCompetency(value: string) {
  const labels: Record<string, string> = {
    "Role Fit": "岗位匹配度",
    "Technical Depth": "专业能力深度",
    "Reliability & Problem Solving": "稳定性与问题解决",
    "Communication & Ownership": "沟通与责任意识"
  };
  return labels[value] || value;
}

function localizeReportText(value: string) {
  const normalized = value.trim();
  if (isCurrentExperienceGap(normalized)) {
    return "当前暂未看到直接房地产、租赁或物业管理经历。这属于背景差距，不是一次模拟面试中能立刻补齐的内容；练习重点应放在把已有的设施管理、供应商协调、客户服务、运营和行政支持经验，连接到物业日常协调、维修跟进、inspection follow-up、租户/客户沟通和记录管理。";
  }
  const fallbackTranslations: Record<string, string> = {
    "Provides some relevant evidence.": "回答提供了一些与问题相关的信息。",
    "Provides relevant evidence.": "回答提供了与问题相关的信息。",
    "Provides limited relevant evidence.": "回答中与问题直接相关的信息较少。",
    "No relevant evidence was provided.": "回答中暂未提供与问题直接相关的信息。",
    "Probe for the concrete workflow, personal actions, stakeholders, output, and result.":
      "下次可以按这个顺序回答：具体工作流程、你的个人行动、相关方、交付成果和最终结果。",
    "Move to another competency.":
      "这题已经有一定信息量。下次继续保持先说明背景，再讲清你的职责、行动和结果。",
    "Move to another requirement area.":
      "这题已经有一定信息量。下次继续保持先说明背景，再讲清你的职责、行动和结果。",
    "Ask for a specific example, personal responsibility, and result.":
      "下次回答时请补充一个具体例子，说明你的个人职责、采取的行动和最终结果。",
    "Use manual review if this fallback evaluation is important to the hiring decision.":
      "下次可以用更完整的结构回答：背景、个人职责、具体行动、结果或可衡量影响。",
    "Review this report manually before making a decision.":
      "建议结合本次回答内容和逐题反馈进行复盘。"
  };
  if (fallbackTranslations[normalized]) return fallbackTranslations[normalized];
  if (/provides some relevant evidence/i.test(normalized)) {
    return "回答提供了一些与问题相关的信息。";
  }
  if (/provides limited relevant evidence/i.test(normalized)) {
    return "回答中与问题直接相关的信息较少。";
  }
  if (/no relevant evidence/i.test(normalized)) {
    return "回答中暂未提供与问题直接相关的信息。";
  }
  if (/review this report manually before making a decision/i.test(normalized)) {
    return "建议结合本次回答内容和逐题反馈进行复盘。";
  }
  if (/probe for the concrete workflow/i.test(normalized)) {
    return "下次可以按这个顺序回答：具体工作流程、你的个人行动、相关方、交付成果和最终结果。";
  }
  if (/move to another (?:competency|requirement area)/i.test(normalized)) {
    return "这题已经有一定信息量。下次继续保持先说明背景，再讲清你的职责、行动和结果。";
  }
  if (/ask for a specific example/i.test(normalized)) {
    return "下次回答时请补充一个具体例子，说明你的个人职责、采取的行动和最终结果。";
  }
  if (/manual review|hiring decision/i.test(normalized)) {
    return "下次可以用更完整的结构回答：背景、个人职责、具体行动、结果或可衡量影响。";
  }
  if (/fallback scoring|manual review recommended/i.test(value)) {
    return "当前反馈基于本次已提交的回答生成，建议结合逐题分析查看。";
  }
  if (/timed out|timeout/i.test(value)) {
    return "本次总体反馈暂未完整生成，请先查看逐题反馈。";
  }
  return value;
}

function isCurrentExperienceGap(value: string) {
  const normalized = value.trim().toLowerCase();
  const mentionsRealEstateDomain =
    /real estate|property management|property admin|property administration|leasing|rental|tenant/.test(
      normalized
    );
  if (!mentionsRealEstateDomain) return false;
  return (
    /no direct|no relevant|lack(?:s|ing)?|without|does not (?:have|show)|not (?:have|show|demonstrate)|missing/.test(
      normalized
    ) && /experience|background|exposure/.test(normalized)
  );
}

function performanceLabel(score: number) {
  if (score >= 8) return "表现较好";
  if (score >= 6) return "一般";
  return "需要改进";
}

function performanceTone(score: number) {
  if (score >= 8) return "text-[#29745a]";
  if (score >= 6) return "text-[#8a681f]";
  return "text-[#b44b59]";
}

function performanceBadgeTone(score: number) {
  if (score >= 8) return "border-[#a9e3cc] bg-[#e9f8f1] text-[#11a96d]";
  if (score >= 6) return "border-[#bcd2ff] bg-white text-brand";
  return "border-[#f3c98f] bg-[#fff4e5] text-[#c9781f]";
}

function decisionLabel(decision: Decision) {
  const labels: Record<Decision, string> = {
    strong_pass: "准备充分",
    pass: "基本达标",
    borderline: "接近达标",
    no_pass: "暂未达标"
  };
  return labels[decision];
}

function formatProbability(value: number) {
  const percentage = value <= 1 ? value * 100 : value;
  return `${Math.round(Math.max(0, Math.min(100, percentage)))}%`;
}

function formatScore(value: number) {
  if (!Number.isFinite(value)) return "0.0";
  return value.toFixed(1);
}

function scorePercent(value: number) {
  return Math.max(0, Math.min(100, value * 10));
}

function scoreBarTone(score: number) {
  if (score >= 8) return "bg-[#11bf78]";
  if (score >= 6) return "bg-brand";
  return "bg-[#f0ad4e]";
}

function formatReportDate(value?: string) {
  if (!value) return "本次面试已完成";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "本次面试已完成";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

function ReportFeedbackHistory({
  feedback,
  error
}: {
  feedback: ReportFeedback[];
  error: string;
}) {
  if (error) {
    return (
      <p className="mt-3 rounded-[12px] bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
        反馈记录暂时无法加载：{error}
      </p>
    );
  }

  if (!feedback.length) return null;

  return (
    <div className="mt-3 rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
      <h2 className="text-[15px] font-semibold text-ink">已提交反馈</h2>
      <div className="mt-3 space-y-2">
        {feedback.map((item) => (
          <article key={item.id} className="rounded-[12px] bg-[#f8fbff] px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">
                {item.rating ? `${item.rating} / 5` : "未评分"}
              </p>
              <p className="text-[11px] text-muted">{formatReportDate(item.created_at)}</p>
            </div>
            {item.comment ? (
              <p className="mt-1 text-xs leading-5 text-[#50607a]">{item.comment}</p>
            ) : null}
            {item.tags.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {item.tags.map((tag) => (
                  <span key={tag} className="rounded-md bg-white px-2 py-1 text-[11px] text-muted">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}

function ReportFeedbackForm({
  sessionId,
  onSubmitted
}: {
  sessionId: string;
  onSubmitted: () => void;
}) {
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
      onSubmitted();
    } catch {
      // Feedback should not block the user from reading the report.
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  }

  if (submitted) {
    return (
      <section className="mt-3 rounded-[14px] border border-[#d8f0e6] bg-[#f5fbf8] p-4 text-sm text-[#29745a] shadow-soft">
        已收到你的反馈。
      </section>
    );
  }

  return (
    <form className="mt-3 rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft" onSubmit={(event) => void onSubmit(event)}>
      <h2 className="text-[15px] font-semibold text-ink">这份反馈有帮助吗？</h2>
      <label className="mt-4 block">
        <span className="flex items-center justify-between text-sm text-[#50607a]">
          帮助程度
          <span className="font-semibold text-ink">{rating} / 5</span>
        </span>
        <input
          type="range"
          min={1}
          max={5}
          value={rating}
          onChange={(event) => setRating(Number(event.target.value))}
          className="mt-3 w-full accent-brand"
        />
      </label>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setAgreed(true)}
          className={`h-10 rounded-[12px] border text-sm font-semibold ${
            agreed === true ? "border-brand bg-cloud text-brand" : "border-line text-[#50607a]"
          }`}
        >
          有帮助
        </button>
        <button
          type="button"
          onClick={() => setAgreed(false)}
          className={`h-10 rounded-[12px] border text-sm font-semibold ${
            agreed === false ? "border-brand bg-cloud text-brand" : "border-line text-[#50607a]"
          }`}
        >
          需要改进
        </button>
      </div>

      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={4}
        placeholder="告诉我们哪里还可以做得更好"
        className="mt-4 w-full rounded-[14px] border border-line px-4 py-3 text-sm leading-6 text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/10"
      />

      <button
        type="submit"
        disabled={submitting}
        className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-brand/25 bg-cloud text-sm font-semibold text-brand disabled:text-slate-400"
      >
        <Send size={16} />
        {submitting ? "提交中..." : "提交反馈"}
      </button>
    </form>
  );
}
