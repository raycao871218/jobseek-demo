import {
  BriefcaseBusiness,
  Check,
  FileText,
  LoaderCircle,
  LogIn,
  MessageCircleQuestion,
  Sparkles
} from "lucide-react";

export function InterviewPreparingScreen({
  language = "zh"
}: {
  language?: "zh" | "en";
}) {
  const isEnglish = language === "en";
  const preparationSteps = [
    {
      icon: <BriefcaseBusiness size={19} />,
      title: isEnglish ? "Review role requirements" : "分析岗位要求",
      statusLabel: isEnglish ? "Complete" : "已完成",
      status: "complete"
    },
    {
      icon: <FileText size={19} />,
      title: isEnglish ? "Organise resume highlights" : "整理简历重点",
      statusLabel: isEnglish ? "Complete" : "已完成",
      status: "complete"
    },
    {
      icon: <MessageCircleQuestion size={19} />,
      title: isEnglish ? "Create interview questions" : "生成面试问题",
      statusLabel: isEnglish ? "In progress" : "进行中",
      status: "active"
    }
  ] as const;

  return (
    <section className="flex min-h-[100dvh] flex-col bg-white px-5 pb-8 pt-5">
      <header className="flex h-11 items-center justify-center">
        <h1 className="text-[17px] font-semibold text-ink">
          {isEnglish ? "AI Mock Interview" : "AI 模拟面试"}
        </h1>
      </header>

      <div className="flex flex-1 flex-col pt-7">
        <div className="relative mx-auto h-[210px] w-[210px]" aria-hidden="true">
          <span className="absolute inset-[14px] rounded-full border border-[#dce9ff]" />
          <span className="absolute inset-[31px] rounded-full border border-[#b9d2ff]" />
          <span className="absolute inset-[49px] rounded-full border border-[#dce9ff]" />

          <span className="absolute inset-[14px] animate-[spin_8s_linear_infinite]">
            <span className="absolute left-[19px] top-[37px] h-3 w-3 rounded-full border-2 border-[#dbe7ff] bg-[#7d8cff] shadow-[0_0_12px_rgba(83,104,255,0.65)]" />
            <span className="absolute bottom-[18px] right-[57px] h-2.5 w-2.5 rounded-full border-2 border-[#dbe7ff] bg-[#5fb7ff] shadow-[0_0_10px_rgba(54,120,255,0.55)]" />
          </span>
          <span className="absolute inset-[31px] animate-[spin_5.5s_linear_infinite_reverse]">
            <span className="absolute right-[-4px] top-[64px] h-3 w-3 rounded-full border-2 border-[#dbe7ff] bg-[#6679ff] shadow-[0_0_12px_rgba(83,104,255,0.65)]" />
            <span className="absolute left-[2px] top-[23px] h-2.5 w-2.5 rounded-full border-2 border-[#dbe7ff] bg-[#56aaff] shadow-[0_0_10px_rgba(54,120,255,0.55)]" />
          </span>

          <span className="absolute left-1/2 top-1/2 grid h-[98px] w-[98px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[linear-gradient(135deg,#31a8f5_0%,#3678ff_52%,#6155ef_100%)] text-white shadow-[0_14px_30px_rgba(54,120,255,0.3)]">
            <Sparkles size={42} strokeWidth={1.8} />
          </span>
        </div>

        <h2 className="mt-1 text-center text-[24px] font-bold leading-[1.35] tracking-[-0.03em] text-ink">
          {isEnglish ? "Preparing your interview" : "正在为你准备面试"}
        </h2>
        <p className="mt-3 text-center text-[13px] leading-6 text-muted">
          {isEnglish
            ? "AI is using the role requirements and your resume to create this interview."
            : "AI 正在根据岗位要求和你的简历生成本次面试问题。"}
        </p>

        <div className="mt-6">
          <div className="flex items-center justify-between text-[14px] font-semibold text-ink">
            <span>{isEnglish ? "Preparation progress" : "准备进度"}</span>
            <span className="text-[#5f6f89]">2 / 3</span>
          </div>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e7edf6]"
            aria-label={isEnglish ? "Preparation progress: 2 of 3" : "准备进度：3 步中的第 2 步"}
          >
            <div className="h-full w-2/3 rounded-full bg-brand" />
          </div>
        </div>

        <div className="mt-5 rounded-[16px] border border-[#dfe7f2] bg-white p-2 shadow-soft">
          {preparationSteps.map((step, index) => (
            <div
              key={step.title}
              className={`relative flex min-h-[68px] items-center gap-3 rounded-[13px] px-3 ${
                step.status === "active" ? "bg-[#f3f7ff]" : ""
              }`}
            >
              {index < preparationSteps.length - 1 ? (
                <span className="absolute left-[24px] top-[46px] h-[43px] w-px bg-[#d8e3f3]" />
              ) : null}
              <span
                className={`relative z-[1] grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${
                  step.status === "active"
                    ? "border-[#b7d0ff] bg-white"
                    : "border-brand bg-brand text-white"
                }`}
              >
                {step.status === "active" ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-brand shadow-[0_0_0_4px_rgba(54,120,255,0.12)]" />
                ) : (
                  <Check size={15} strokeWidth={3} />
                )}
              </span>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#f1f5fb] text-[#697a92]">
                {step.icon}
              </span>
              <span className="min-w-0 flex-1 text-[14px] font-semibold text-ink">
                {step.title}
              </span>
              <span
                className={`flex shrink-0 items-center gap-1.5 text-[12px] font-semibold ${
                  step.status === "active" ? "text-brand" : "text-[#8290a5]"
                }`}
              >
                {step.status === "active" ? (
                  <LoaderCircle className="animate-spin" size={18} />
                ) : null}
                {step.statusLabel}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex min-h-14 items-center justify-center gap-3 rounded-[14px] border border-[#d5e4fb] bg-[#f3f8ff] px-4 text-[13px] font-semibold text-brand">
          <LogIn size={19} />
          {isEnglish
            ? "The interview will open automatically when ready"
            : "准备完成后将自动进入面试"}
        </div>
        <p className="mt-4 text-center text-xs leading-5 text-[#8795aa]">
          {isEnglish
            ? "This usually takes a few seconds. Keep this page open."
            : "通常只需几秒，请保持页面开启"}
        </p>
      </div>
    </section>
  );
}
