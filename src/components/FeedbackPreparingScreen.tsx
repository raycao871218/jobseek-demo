import { useEffect, useState } from "react";
import {
  BarChart3,
  Check,
  FileSearch,
  Lightbulb,
  LoaderCircle,
  Sparkles
} from "lucide-react";

export function FeedbackPreparingScreen({
  language = "zh",
  onComplete
}: {
  language?: "zh" | "en";
  onComplete: () => void;
}) {
  const isEnglish = language === "en";
  const [progress, setProgress] = useState(8);

  useEffect(() => {
    const progressTimer = window.setInterval(() => {
      setProgress((current) => {
        if (current >= 94) return current;
        const increment = current < 45 ? 5 : current < 75 ? 3 : 2;
        return Math.min(94, current + increment);
      });
    }, 110);
    const finishTimer = window.setTimeout(() => setProgress(100), 2500);
    const revealTimer = window.setTimeout(onComplete, 2900);

    return () => {
      window.clearInterval(progressTimer);
      window.clearTimeout(finishTimer);
      window.clearTimeout(revealTimer);
    };
  }, [onComplete]);

  const steps = [
    {
      icon: <FileSearch size={19} />,
      title: isEnglish ? "Review submitted answers" : "整理本次回答",
      threshold: 34
    },
    {
      icon: <BarChart3 size={19} />,
      title: isEnglish ? "Analyse interview performance" : "分析面试表现",
      threshold: 72
    },
    {
      icon: <Lightbulb size={19} />,
      title: isEnglish ? "Create improvement suggestions" : "生成改进建议",
      threshold: 100
    }
  ];
  const activeStepIndex = progress < 34 ? 0 : progress < 72 ? 1 : 2;

  return (
    <section className="flex min-h-full flex-col bg-white px-5 pb-8 pt-5">
      <header className="flex h-11 items-center justify-center">
        <h1 className="text-[17px] font-semibold text-ink">
          {isEnglish ? "Interview feedback" : "面试反馈"}
        </h1>
      </header>

      <div className="flex flex-1 flex-col justify-center py-6">
        <div className="relative mx-auto h-[180px] w-[180px]" aria-hidden="true">
          <span className="absolute inset-2 animate-[spin_9s_linear_infinite] rounded-full border border-[#dce9ff]">
            <span className="absolute right-[19px] top-[22px] h-3 w-3 rounded-full bg-[#5fb7ff] shadow-[0_0_12px_rgba(54,120,255,0.55)]" />
          </span>
          <span className="absolute inset-7 animate-[spin_6s_linear_infinite_reverse] rounded-full border border-[#bfd5ff]">
            <span className="absolute bottom-[5px] left-[24px] h-2.5 w-2.5 rounded-full bg-[#737bff] shadow-[0_0_10px_rgba(83,104,255,0.55)]" />
          </span>
          <span className="absolute left-1/2 top-1/2 grid h-[92px] w-[92px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[linear-gradient(135deg,#31a8f5_0%,#3678ff_52%,#6155ef_100%)] text-white shadow-[0_16px_34px_rgba(54,120,255,0.28)]">
            <Sparkles size={39} strokeWidth={1.8} />
          </span>
        </div>

        <h2 className="mt-3 text-center text-[24px] font-bold tracking-[-0.03em] text-ink">
          {isEnglish ? "Generating interview feedback" : "正在生成面试反馈"}
        </h2>
        <p className="mx-auto mt-3 max-w-[310px] text-center text-[13px] leading-6 text-muted">
          {isEnglish
            ? "AI is reviewing your answers and preparing specific feedback for this role."
            : "AI 正在结合岗位要求和你的回答，整理本次表现与具体改进建议。"}
        </p>

        <div className="mt-7">
          <div className="flex items-center justify-between text-[14px] font-semibold text-ink">
            <span>{isEnglish ? "Feedback progress" : "生成进度"}</span>
            <span className="tabular-nums text-brand">{progress}%</span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-[#e7edf6]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label={isEnglish ? "Feedback generation progress" : "面试反馈生成进度"}
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#3678ff,#5968ff)] transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="mt-5 rounded-[16px] border border-[#dfe7f2] bg-white p-2 shadow-soft">
          {steps.map((step, index) => {
            const complete = progress >= step.threshold;
            const active = index === activeStepIndex && !complete;
            return (
              <div
                key={step.title}
                className={`flex min-h-[64px] items-center gap-3 rounded-[13px] px-3 transition-colors ${
                  active ? "bg-[#f3f7ff]" : ""
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${
                    complete
                      ? "border-brand bg-brand text-white"
                      : active
                        ? "border-[#b7d0ff] bg-white text-brand"
                        : "border-[#e0e7f1] bg-white text-[#a0aec0]"
                  }`}
                >
                  {complete ? (
                    <Check size={15} strokeWidth={3} />
                  ) : active ? (
                    <LoaderCircle className="animate-spin" size={16} />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-[#cbd5e1]" />
                  )}
                </span>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${active ? "bg-white text-brand" : "bg-[#f1f5fb] text-[#697a92]"}`}>
                  {step.icon}
                </span>
                <span className="min-w-0 flex-1 text-[14px] font-semibold text-ink">
                  {step.title}
                </span>
                <span className={`text-[12px] font-semibold ${complete || active ? "text-brand" : "text-[#9aa8ba]"}`}>
                  {complete
                    ? isEnglish
                      ? "Complete"
                      : "已完成"
                    : active
                      ? isEnglish
                        ? "In progress"
                        : "进行中"
                      : isEnglish
                        ? "Waiting"
                        : "等待中"}
                </span>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-center text-xs leading-5 text-[#8795aa]">
          {isEnglish
            ? "The feedback page will open automatically when ready."
            : "生成完成后将自动进入面试反馈页"}
        </p>
      </div>
    </section>
  );
}
