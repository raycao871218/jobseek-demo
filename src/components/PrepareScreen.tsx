import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Clipboard,
  Clock3,
  FileText,
  Gauge,
  GraduationCap,
  History,
  Languages,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Target,
  Upload,
  UserRound,
  UsersRound
} from "lucide-react";
import {
  createApplicationMaterial,
  createJobFitEvaluation,
  createRecruitmentJob,
  createUserCv,
  generateCandidateProfileFromCv,
  getCandidateProfile,
  listApplicationMaterials,
  listJobFitEvaluations,
  listRecruitmentJobs,
  listUserCvs,
  listUserInterviews,
  recordCandidateProfileCompletionAnswers
} from "../api";
import { useInterviewStore } from "../store";
import type {
  ApplicationMaterial,
  ApplicationMaterialLanguage,
  ApplicationMaterialStyle,
  CandidateCV,
  CandidateProfile,
  InterviewFocusArea,
  InterviewSession,
  InterviewStage,
  JobFitEvaluation,
  RecruitmentJob,
  RequirementCoverageItem,
  ScoreBreakdownItem
} from "../types";

const defaultResume = "";

const userStorageKey = "ai-interview-user-id";

function getOrCreateLocalUserId() {
  const storedUserId = window.localStorage.getItem(userStorageKey);
  if (storedUserId) return storedUserId;

  const generatedUserId = `guest-${crypto.randomUUID()}`;
  window.localStorage.setItem(userStorageKey, generatedUserId);
  return generatedUserId;
}

const fallbackJobs: RecruitmentJob[] = [
  {
    id: "1",
    company_id: "1",
    country_code: "NZ",
    title: "E-commerce Operations Specialist",
    title_en: "E-commerce Operations Specialist",
    industry_id: "1",
    summary_en:
      "E-commerce Operations Specialist for Auckland Airport Duty Free, focused on digital storefront operations, Click & Collect, campaign optimization, AI-powered visual production, bilingual customer engagement, and premium brand collaboration.",
    responsibilities_en:
      "Operate digital storefronts, improve campaigns, manage bilingual content and customer communication, and use AI-assisted workflows for e-commerce operations.",
    requirements_en:
      "Cross-border e-commerce, Shopify or marketplace operations, data analysis, campaign optimization, bilingual communication, and AI-assisted content workflow experience.",
    status: "open"
  }
];

const stageOptions: Array<{ value: InterviewStage; label: string; description: string }> = [
  { value: "general", label: "综合模拟（推荐）", description: "覆盖完整面试流程" },
  { value: "hr", label: "初次沟通", description: "侧重自我介绍、求职动机和基本匹配" },
  { value: "team_leader", label: "专业面试", description: "侧重岗位能力、项目经验和问题处理" },
  { value: "boss", label: "终轮面试", description: "侧重职业目标、业务判断和长期匹配" }
];

type PrepareStepId = "identity" | "cv" | "job" | "boost" | "interview";

const prepareSteps: Array<{
  id: PrepareStepId;
  stepNumber: string;
  title: string;
  description: string;
  optional?: boolean;
}> = [
  {
    id: "identity",
    stepNumber: "01",
    title: "选择目标岗位",
    description: "选择你想练习的岗位。"
  },
  {
    id: "cv",
    stepNumber: "02",
    title: "确认目标岗位",
    description: "确认岗位信息和岗位描述。"
  },
  {
    id: "job",
    stepNumber: "03",
    title: "选择简历",
    description: "选择本次面试使用的简历。"
  },
  {
    id: "boost",
    stepNumber: "04",
    title: "面试设置",
    description: "确认面试方式和练习时长。"
  }
];

const introFlowSteps = [
  {
    stepNumber: "01",
    title: "完善个人资料",
    description: "确认教育背景、工作经历和求职方向。"
  },
  {
    stepNumber: "02",
    title: "添加简历",
    description: "选择已有简历，或上传一份新简历。"
  },
  {
    stepNumber: "03",
    title: "设置目标岗位",
    description: "选择岗位并确认岗位描述，帮助 AI 理解岗位要求。"
  },
  {
    stepNumber: "04",
    title: "优化面试设置（可选）",
    description: "补充求职方向、个人优势或相关经历，让问题更贴近你的情况。"
  },
  {
    stepNumber: "05",
    title: "开始模拟面试",
    description: "选择面试难度和时长，进入 AI 模拟面试。"
  },
  {
    stepNumber: "06",
    title: "查看面试反馈",
    description: "完成后查看回答分析、表现总结和改进建议。"
  }
] as const;

const heroPreviewSteps = [
  { stepNumber: "01", title: "添加简历", hint: "选择已有简历或上传新的内容" },
  { stepNumber: "02", title: "确认岗位", hint: "选择岗位并检查岗位描述" },
  { stepNumber: "03", title: "开始模拟", hint: "设置难度和时长后进入面试" }
] as const;

const glassCardClass =
  "rounded-[14px] border border-[#e2e9f3] bg-white shadow-soft";
const surfaceCardClass =
  "rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft";
const softPanelClass =
  "rounded-[14px] border border-[#e2e9f3] bg-[#eef6ff] p-4 shadow-soft";
const infoPanelClass =
  "rounded-[12px] border border-[#e2e9f3] bg-[#eef3f8] px-4 py-3";
const fieldClass =
  "w-full rounded-[12px] border border-line bg-white px-4 py-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10";
const textAreaClass =
  "w-full rounded-[12px] border border-line bg-white px-4 py-3 text-sm leading-6 text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10";
const primaryButtonClass =
  "rounded-[14px] bg-brand text-sm font-semibold text-white shadow-[0_12px_26px_rgba(54,120,255,0.22)] transition active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none";
const secondaryButtonClass =
  "rounded-[14px] border border-line bg-white/90 text-sm font-semibold text-ink transition active:scale-[0.98] hover:border-brand/30 hover:text-brand";
const outlineActionClass =
  "rounded-lg border border-brand/30 bg-white text-sm font-semibold text-brand transition hover:border-brand hover:bg-cloud disabled:border-slate-300 disabled:text-slate-400";

export function PrepareScreen() {
  const { start, restore, loading } = useInterviewStore();
  const [userId, setUserId] = useState(getOrCreateLocalUserId);
  const [wizardStarted, setWizardStarted] = useState(false);
  const [activeStep, setActiveStep] = useState<PrepareStepId>("identity");
  const [jobs, setJobs] = useState<RecruitmentJob[]>(fallbackJobs);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [jdDraft, setJdDraft] = useState("");
  const [jdFilename, setJdFilename] = useState<string | null>(null);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newJobDescription, setNewJobDescription] = useState("");
  const [creatingJob, setCreatingJob] = useState(false);
  const [createJobError, setCreateJobError] = useState<string | null>(null);
  const [cvs, setCvs] = useState<CandidateCV[]>([]);
  const [selectedCvId, setSelectedCvId] = useState("");
  const [cvTitle, setCvTitle] = useState("我的简历");
  const [cvDraft, setCvDraft] = useState(defaultResume);
  const [cvFilename, setCvFilename] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [savingCv, setSavingCv] = useState(false);
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [generatingProfile, setGeneratingProfile] = useState(false);
  const [completionDrafts, setCompletionDrafts] = useState<Record<string, string>>({});
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [fitEvaluation, setFitEvaluation] = useState<JobFitEvaluation | null>(null);
  const [fitHistory, setFitHistory] = useState<JobFitEvaluation[]>([]);
  const [fitError, setFitError] = useState<string | null>(null);
  const [generatingFit, setGeneratingFit] = useState(false);
  const [applicationMaterial, setApplicationMaterial] = useState<ApplicationMaterial | null>(null);
  const [applicationHistory, setApplicationHistory] = useState<ApplicationMaterial[]>([]);
  const [applicationError, setApplicationError] = useState<string | null>(null);
  const [generatingApplication, setGeneratingApplication] = useState(false);
  const [materialLanguage, setMaterialLanguage] = useState<ApplicationMaterialLanguage>("en");
  const [materialStyle, setMaterialStyle] = useState<ApplicationMaterialStyle>("ats_friendly");
  const [history, setHistory] = useState<InterviewSession[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [interviewStage, setInterviewStage] = useState<InterviewStage>("general");
  const [duration, setDuration] = useState(20);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === selectedJobId),
    [jobs, selectedJobId]
  );
  const selectedCv = useMemo(
    () => cvs.find((cv) => cv.id === selectedCvId) || null,
    [cvs, selectedCvId]
  );
  const defaultJobDescription = useMemo(() => buildJobDescription(selectedJob), [selectedJob]);
  const jobDescription = jdDraft.trim() || defaultJobDescription;
  const roleTitle = selectedJob?.title_en || selectedJob?.title || "";
  const level = inferLevel(roleTitle);
  const trimmedUserId = userId.trim();
  const hasUserId = Boolean(trimmedUserId);
  const hasSelectedCv = Boolean(selectedCv);
  const hasSelectedJob = Boolean(selectedJob);
  const hasJobDescription = Boolean(jobDescription.trim());
  const canOpenBoost = hasUserId && hasSelectedCv && hasSelectedJob && hasJobDescription;
  const canStartInterview = canOpenBoost;
  const hasPreparationBoost = Boolean(profile || fitEvaluation || applicationMaterial);
  const hasSavedProgress = Boolean(
    cvs.length || history.length || fitHistory.length || applicationHistory.length
  );
  const suggestedStep: PrepareStepId = "identity";

  const stepCards = useMemo(
    () =>
      prepareSteps.map((step) => {
        switch (step.id) {
          case "identity":
            return {
              ...step,
              locked: false,
              complete: hasSelectedJob && hasJobDescription
            };
          case "cv":
            return {
              ...step,
              locked: !hasSelectedJob || !hasJobDescription,
              complete: hasSelectedJob && hasJobDescription
            };
          case "job":
            return {
              ...step,
              locked: !hasSelectedJob || !hasJobDescription,
              complete: hasSelectedCv
            };
          case "boost":
            return { ...step, locked: !canOpenBoost, complete: false };
          default:
            return { ...step, locked: true, complete: false };
        }
      }),
    [
      canOpenBoost,
      hasJobDescription,
      hasSelectedCv,
      hasSelectedJob
    ]
  );
  const completedStepCount = stepCards.filter((step) => step.complete).length;
  const progressPercent = Math.max(
    wizardStarted ? 12 : 0,
    Math.round((completedStepCount / prepareSteps.length) * 100)
  );

  useEffect(() => {
    let alive = true;
    listRecruitmentJobs()
      .then((data) => {
        if (!alive || data.jobs.length === 0) return;
        setJobs(data.jobs);
        setSelectedJobId((current) =>
          data.jobs.some((job) => job.id === current) ? current : ""
        );
        setJobsError(null);
      })
      .catch((error: Error) => {
        if (alive) setJobsError(error.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setJdDraft(defaultJobDescription);
  }, [defaultJobDescription]);

  useEffect(() => {
    if (!trimmedUserId) {
      setCvs([]);
      setHistory([]);
      setProfile(null);
      setFitEvaluation(null);
      setFitHistory([]);
      setApplicationMaterial(null);
      setApplicationHistory([]);
      setSelectedCvId("");
      return;
    }

    window.localStorage.setItem(userStorageKey, trimmedUserId);
    let alive = true;
    Promise.allSettled([
      listUserCvs(trimmedUserId),
      listUserInterviews(trimmedUserId),
      getCandidateProfile(trimmedUserId),
      listJobFitEvaluations(trimmedUserId),
      listApplicationMaterials(trimmedUserId)
    ]).then(([cvResult, historyResult, profileResult, fitResult, applicationResult]) => {
      if (!alive) return;

      if (cvResult.status === "fulfilled") {
        setCvs(cvResult.value.cvs);
        setSelectedCvId((current) =>
          cvResult.value.cvs.some((cv) => cv.id === current)
            ? current
            : cvResult.value.cvs[0]?.id || ""
        );
        setCvError(null);
      } else {
        setCvError(cvResult.reason instanceof Error ? cvResult.reason.message : "简历加载失败");
      }

      if (historyResult.status === "fulfilled") {
        setHistory(historyResult.value.sessions);
        setHistoryError(null);
      } else {
        setHistoryError(
          historyResult.reason instanceof Error
            ? historyResult.reason.message
            : "历史面试加载失败"
        );
      }

      if (profileResult.status === "fulfilled") {
        setProfile(profileResult.value.profile);
        setProfileError(null);
      } else {
        setProfile(null);
        setProfileError(null);
      }

      if (fitResult.status === "fulfilled") {
        setFitHistory(fitResult.value.evaluations);
        setFitEvaluation(fitResult.value.evaluations[0] || null);
        setFitError(null);
      } else {
        setFitHistory([]);
        setFitEvaluation(null);
        setFitError(null);
      }

      if (applicationResult.status === "fulfilled") {
        setApplicationHistory(applicationResult.value.materials);
        setApplicationMaterial(applicationResult.value.materials[0] || null);
        setApplicationError(null);
      } else {
        setApplicationHistory([]);
        setApplicationMaterial(null);
        setApplicationError(null);
      }
    });

    return () => {
      alive = false;
    };
  }, [trimmedUserId]);

  useEffect(() => {
    if (!wizardStarted) return;
    const current = stepCards.find((step) => step.id === activeStep);
    if (current && !current.locked) return;
    const fallback = stepCards.find((step) => !step.locked) || stepCards[0];
    if (fallback && fallback.id !== activeStep) {
      setActiveStep(fallback.id);
    }
  }, [activeStep, stepCards, wizardStarted]);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md|markdown)$/i.test(file.name)) {
      throw new Error("unsupported-file-type");
    }
    const content = await file.text();
    if (content.trim().length < 20) {
      throw new Error("empty-file");
    }
    setCvFilename(file.name);
    setCvTitle(file.name.replace(/\.[^.]+$/, "") || "已上传简历");
    setCvDraft(content);
  }

  async function handleJdUpload(file: File | undefined) {
    if (!file) return;
    const content = await file.text();
    setJdFilename(file.name);
    setJdDraft(content);
  }

  async function createJobFromForm() {
    const title = newJobTitle.trim();
    const nextJobDescription = newJobDescription.trim();
    if (!title || nextJobDescription.length < 20) return false;

    setCreatingJob(true);
    setCreateJobError(null);
    try {
      const data = await createRecruitmentJob({
        title,
        job_description: nextJobDescription
      });
      setJobs((current) => [data.job, ...current.filter((job) => job.id !== data.job.id)]);
      setSelectedJobId(data.job.id);
      setJdDraft(buildJobDescription(data.job));
      setJdFilename(null);
      setNewJobTitle("");
      setNewJobDescription("");
      setCreatingJob(false);
      return true;
    } catch (error) {
      setCreatingJob(false);
      setCreateJobError(error instanceof Error ? error.message : "岗位创建失败");
      return false;
    }
  }

  async function saveCv() {
    if (!trimmedUserId || !cvTitle.trim() || cvDraft.trim().length < 20) {
      setCvError("请先填写完整的简历内容");
      return false;
    }
    setSavingCv(true);
    setCvError(null);
    try {
      const data = await createUserCv(trimmedUserId, {
        title: cvTitle.trim() || cvFilename || "我的简历",
        content: cvDraft.trim(),
        source_filename: cvFilename
      });
      setCvs((current) => [data.cv, ...current.filter((cv) => cv.id !== data.cv.id)]);
      setSelectedCvId(data.cv.id);
      setSavingCv(false);
      void generateProfileForCv(data.cv.id);
      return true;
    } catch (error) {
      setSavingCv(false);
      setCvError(error instanceof Error ? error.message : "保存简历失败");
      return false;
    }
  }

  async function generateProfileForCv(cvId: string) {
    if (!trimmedUserId) return;
    setGeneratingProfile(true);
    setProfileError(null);
    try {
      const data = await generateCandidateProfileFromCv(trimmedUserId, cvId);
      setProfile(data.profile);
      setGeneratingProfile(false);
    } catch (error) {
      setGeneratingProfile(false);
      setProfileError(error instanceof Error ? error.message : "生成用户画像失败");
    }
  }

  async function generateProfile() {
    if (!selectedCv) return;
    await generateProfileForCv(selectedCv.id);
  }

  async function submitCompletionAnswers() {
    if (!trimmedUserId || !profile) return;
    const answers = profile.completion_questions
      .filter((question) => !question.answered)
      .map((question) => ({
        question_id: question.id,
        answer: completionDrafts[question.id]?.trim() || ""
      }))
      .filter((item) => item.answer);

    if (!answers.length) return;

    setSavingCompletion(true);
    setProfileError(null);
    try {
      const data = await recordCandidateProfileCompletionAnswers(trimmedUserId, answers);
      setProfile(data.profile);
      setCompletionDrafts({});
      setSavingCompletion(false);
    } catch (error) {
      setSavingCompletion(false);
      setProfileError(error instanceof Error ? error.message : "保存补充信息失败");
    }
  }

  async function generateFitEvaluation() {
    if (!trimmedUserId || !selectedCv || !selectedJob || !profile) return;
    setGeneratingFit(true);
    setFitError(null);
    try {
      const data = await createJobFitEvaluation(trimmedUserId, {
        job_description: jobDescription,
        role_title: roleTitle,
        company_name: null,
        level,
        job_id: selectedJob.id,
        cv_id: selectedCv.id
      });
      setFitEvaluation(data.evaluation);
      setFitHistory((current) => [
        data.evaluation,
        ...current.filter((item) => item.id !== data.evaluation.id)
      ]);
      setGeneratingFit(false);
    } catch (error) {
      setGeneratingFit(false);
      setFitError(error instanceof Error ? error.message : "岗位匹配生成失败");
    }
  }

  async function generateApplicationMaterial() {
    if (!trimmedUserId || !selectedCv || !selectedJob || !profile) return;
    setGeneratingApplication(true);
    setApplicationError(null);
    try {
      const data = await createApplicationMaterial(trimmedUserId, {
        job_description: jobDescription,
        role_title: roleTitle,
        company_name: null,
        job_id: selectedJob.id,
        cv_id: selectedCv.id,
        job_fit_evaluation_id: fitEvaluation?.id,
        language: materialLanguage,
        style: materialStyle
      });
      setApplicationMaterial(data.material);
      setApplicationHistory((current) => [
        data.material,
        ...current.filter((item) => item.id !== data.material.id)
      ]);
      setGeneratingApplication(false);
    } catch (error) {
      setGeneratingApplication(false);
      setApplicationError(error instanceof Error ? error.message : "投递材料生成失败");
    }
  }

  function openWizard(stepId = suggestedStep) {
    setWizardStarted(true);
    setActiveStep(stepId);
  }

  function goToStep(stepId: PrepareStepId) {
    const target = stepCards.find((step) => step.id === stepId);
    if (!target || target.locked) return;
    setActiveStep(stepId);
  }

  function goToNextStep(fromStep: PrepareStepId) {
    const currentIndex = prepareSteps.findIndex((step) => step.id === fromStep);
    const nextUnlocked = stepCards.slice(currentIndex + 1).find((step) => !step.locked);
    if (nextUnlocked) {
      setActiveStep(nextUnlocked.id);
    }
  }

  function startInterview() {
    if (!selectedCv || !selectedJob) return;
    void start({
      user_id: trimmedUserId,
      cv_id: selectedCv.id,
      industry_id: selectedJob.industry_id || undefined,
      job_id: selectedJob.id,
      fit_evaluation_id: fitEvaluation?.id,
      job_description: jobDescription,
      candidate_resume: selectedCv.content,
      role_title: roleTitle,
      level,
      interview_stage: interviewStage,
      company_focus:
        selectedJob.summary_en ||
        selectedJob.summary_cn ||
        "Assess fit against the selected job description.",
      target_duration_minutes: duration,
      min_duration_minutes: 10,
      max_duration_minutes: 30,
      max_questions: 7,
      max_followups: 2
    });
  }

  return (
    <PrepareWizard
      activeStep={activeStep}
      applicationError={applicationError}
      applicationHistory={applicationHistory}
      applicationMaterial={applicationMaterial}
      canStartInterview={canStartInterview}
      completionDrafts={completionDrafts}
      createJobError={createJobError}
      creatingJob={creatingJob}
      completedStepCount={completedStepCount}
      cvDraft={cvDraft}
      cvError={cvError}
      cvFilename={cvFilename}
      cvTitle={cvTitle}
      cvs={cvs}
      duration={duration}
      fitError={fitError}
      fitEvaluation={fitEvaluation}
      fitHistory={fitHistory}
      generatingApplication={generatingApplication}
      generatingFit={generatingFit}
      generatingProfile={generatingProfile}
      goToNextStep={goToNextStep}
      goToStep={goToStep}
      hasJobDescription={hasJobDescription}
      hasPreparationBoost={hasPreparationBoost}
      hasSavedProgress={hasSavedProgress}
      hasSelectedCv={hasSelectedCv}
      hasSelectedJob={hasSelectedJob}
      hasUserId={hasUserId}
      history={history}
      historyError={historyError}
      interviewStage={interviewStage}
      jdDraft={jdDraft}
      jdFilename={jdFilename}
      jobs={jobs}
      jobsError={jobsError}
      loading={loading}
      materialLanguage={materialLanguage}
      materialStyle={materialStyle}
      newJobDescription={newJobDescription}
      newJobTitle={newJobTitle}
      onCloseWizard={() => setWizardStarted(false)}
      onCreateJob={createJobFromForm}
      onCvDraftChange={setCvDraft}
      onCvTitleChange={setCvTitle}
      onDraftChange={(questionId, value) =>
        setCompletionDrafts((current) => ({ ...current, [questionId]: value }))
      }
      onDurationChange={setDuration}
      onGenerateApplicationMaterial={generateApplicationMaterial}
      onGenerateFitEvaluation={generateFitEvaluation}
      onGenerateProfile={generateProfile}
      onJdDraftChange={setJdDraft}
      onJdUpload={handleJdUpload}
      onJobDescriptionChange={setNewJobDescription}
      onJobTitleChange={setNewJobTitle}
      onLanguageChange={setMaterialLanguage}
      onOpenWizard={openWizard}
      onProfileCompletionSubmit={submitCompletionAnswers}
      onResetCvUpload={() => {
        setCvFilename(null);
        setCvTitle("我的简历");
        setCvDraft("");
        setCvError(null);
      }}
      onRestore={restore}
      onSaveCv={saveCv}
      onSelectApplicationMaterial={setApplicationMaterial}
      onSelectCv={setSelectedCvId}
      onSelectFitEvaluation={setFitEvaluation}
      onSelectInterviewStage={setInterviewStage}
      onSelectJob={setSelectedJobId}
      onStartInterview={startInterview}
      onStyleChange={setMaterialStyle}
      onSubmitCvUpload={handleFileUpload}
      onUserIdChange={setUserId}
      profile={profile}
      profileError={profileError}
      progressPercent={progressPercent}
      restore={restore}
      roleTitle={roleTitle}
      savingCompletion={savingCompletion}
      savingCv={savingCv}
      selectedCv={selectedCv}
      selectedCvId={selectedCvId}
      selectedJob={selectedJob}
      selectedJobId={selectedJobId}
      stepCards={stepCards}
      trimmedUserId={trimmedUserId}
      userId={userId}
      wizardStarted={wizardStarted}
    />
  );
}

function buildJobDescription(job: RecruitmentJob | undefined, includeTitle = true) {
  if (!job) return "";
  return [
    includeTitle ? `职位名称：${job.title_en || job.title}` : "",
    job.summary_en || job.summary_cn ? `职位概述：\n${job.summary_en || job.summary_cn}` : "",
    job.responsibilities_en || job.responsibilities_cn
      ? `岗位职责：\n${job.responsibilities_en || job.responsibilities_cn}`
      : "",
    job.requirements_en || job.requirements_cn
      ? `岗位要求：\n${job.requirements_en || job.requirements_cn}`
      : "",
    job.suitable_people_en || job.suitable_people_cn
      ? `适合人选：\n${job.suitable_people_en || job.suitable_people_cn}`
      : ""
  ]
    .filter(Boolean)
    .join("\n\n");
}

type PrepareWizardProps = {
  activeStep: PrepareStepId;
  applicationError: string | null;
  applicationHistory: ApplicationMaterial[];
  applicationMaterial: ApplicationMaterial | null;
  canStartInterview: boolean;
  completionDrafts: Record<string, string>;
  createJobError: string | null;
  creatingJob: boolean;
  completedStepCount: number;
  cvDraft: string;
  cvError: string | null;
  cvFilename: string | null;
  cvTitle: string;
  cvs: CandidateCV[];
  duration: number;
  fitError: string | null;
  fitEvaluation: JobFitEvaluation | null;
  fitHistory: JobFitEvaluation[];
  generatingApplication: boolean;
  generatingFit: boolean;
  generatingProfile: boolean;
  goToNextStep: (fromStep: PrepareStepId) => void;
  goToStep: (stepId: PrepareStepId) => void;
  hasJobDescription: boolean;
  hasPreparationBoost: boolean;
  hasSavedProgress: boolean;
  hasSelectedCv: boolean;
  hasSelectedJob: boolean;
  hasUserId: boolean;
  history: InterviewSession[];
  historyError: string | null;
  interviewStage: InterviewStage;
  jdDraft: string;
  jdFilename: string | null;
  jobs: RecruitmentJob[];
  jobsError: string | null;
  loading: boolean;
  materialLanguage: ApplicationMaterialLanguage;
  materialStyle: ApplicationMaterialStyle;
  newJobDescription: string;
  newJobTitle: string;
  onCloseWizard: () => void;
  onCreateJob: () => Promise<boolean>;
  onCvDraftChange: (value: string) => void;
  onCvTitleChange: (value: string) => void;
  onDraftChange: (questionId: string, value: string) => void;
  onDurationChange: (value: number) => void;
  onGenerateApplicationMaterial: () => void;
  onGenerateFitEvaluation: () => void;
  onGenerateProfile: () => void;
  onJdDraftChange: (value: string) => void;
  onJdUpload: (file: File | undefined) => Promise<void>;
  onJobDescriptionChange: (value: string) => void;
  onJobTitleChange: (value: string) => void;
  onLanguageChange: (value: ApplicationMaterialLanguage) => void;
  onOpenWizard: (stepId?: PrepareStepId) => void;
  onProfileCompletionSubmit: () => void;
  onResetCvUpload: () => void;
  onRestore: (sessionId: string) => Promise<void>;
  onSaveCv: () => Promise<boolean>;
  onSelectApplicationMaterial: (material: ApplicationMaterial | null) => void;
  onSelectCv: (value: string) => void;
  onSelectFitEvaluation: (evaluation: JobFitEvaluation | null) => void;
  onSelectInterviewStage: (value: InterviewStage) => void;
  onSelectJob: (value: string) => void;
  onStartInterview: () => void;
  onStyleChange: (value: ApplicationMaterialStyle) => void;
  onSubmitCvUpload: (file: File | undefined) => Promise<void>;
  onUserIdChange: (value: string) => void;
  profile: CandidateProfile | null;
  profileError: string | null;
  progressPercent: number;
  restore: (sessionId: string) => Promise<void>;
  roleTitle: string;
  savingCompletion: boolean;
  savingCv: boolean;
  selectedCv: CandidateCV | null;
  selectedCvId: string;
  selectedJob: RecruitmentJob | undefined;
  selectedJobId: string;
  stepCards: Array<{
    id: PrepareStepId;
    stepNumber: string;
    title: string;
    description: string;
    optional?: boolean;
    locked: boolean;
    complete: boolean;
  }>;
  trimmedUserId: string;
  userId: string;
  wizardStarted: boolean;
};

function PrepareWizard({
  activeStep,
  canStartInterview,
  completionDrafts,
  createJobError,
  creatingJob,
  cvDraft,
  cvError,
  cvFilename,
  cvTitle,
  cvs,
  duration,
  generatingProfile,
  goToNextStep,
  goToStep,
  history,
  historyError,
  interviewStage,
  jobs,
  jobsError,
  loading,
  newJobDescription,
  newJobTitle,
  onCloseWizard,
  onCreateJob,
  onCvDraftChange,
  onCvTitleChange,
  onDraftChange,
  onDurationChange,
  onGenerateProfile,
  onJobDescriptionChange,
  onJobTitleChange,
  onOpenWizard,
  onProfileCompletionSubmit,
  onResetCvUpload,
  onRestore,
  onSaveCv,
  onSelectCv,
  onSelectInterviewStage,
  onSelectJob,
  onStartInterview,
  onSubmitCvUpload,
  profile,
  profileError,
  roleTitle,
  savingCompletion,
  savingCv,
  selectedCv,
  selectedCvId,
  selectedJob,
  selectedJobId,
  wizardStarted
}: PrepareWizardProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [showCustomJob, setShowCustomJob] = useState(false);
  const [showGexJobs, setShowGexJobs] = useState(false);
  const [isJobDescriptionExpanded, setIsJobDescriptionExpanded] = useState(false);
  const [showResumeUpload, setShowResumeUpload] = useState(false);
  const [resumeInputMode, setResumeInputMode] = useState<"file" | "paste">("file");
  const [resumeUploadError, setResumeUploadError] = useState("");
  const [showMoreSettings, setShowMoreSettings] = useState(false);
  const [jobSearch, setJobSearch] = useState("");
  const [careerStageChoice, setCareerStageChoice] = useState<
    "graduate" | "transition" | "experienced"
  >("experienced");
  const [interviewLanguageChoice, setInterviewLanguageChoice] = useState<"en" | "zh">("en");
  const [answerModeChoice, setAnswerModeChoice] = useState<"text" | "voice">("text");
  const [customJobFilename, setCustomJobFilename] = useState("");
  const [customJobFileError, setCustomJobFileError] = useState("");
  const [advanceAfterCustomJob, setAdvanceAfterCustomJob] = useState(false);

  useEffect(() => {
    document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
  }, [activeStep, showCustomJob, showGexJobs, showHistory, showResumeUpload]);

  useEffect(() => {
    if (!advanceAfterCustomJob || !selectedJob) return;
    setAdvanceAfterCustomJob(false);
    setShowCustomJob(false);
    goToNextStep("identity");
  }, [advanceAfterCustomJob, goToNextStep, selectedJob]);

  async function handleCustomJobUpload(file: File | undefined) {
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setCustomJobFileError("暂不支持该文件格式，请上传 TXT 或 MD 文件。");
      return;
    }

    try {
      const content = await file.text();
      if (!content.trim()) {
        setCustomJobFileError("文件内容为空，请选择其他文件。");
        return;
      }
      setCustomJobFilename(file.name);
      setCustomJobFileError("");
      onJobDescriptionChange(content);
      if (!newJobTitle.trim()) {
        onJobTitleChange(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch {
      setCustomJobFileError("暂时无法读取该文件，请重新上传。");
    }
  }

  function resetResumeUpload() {
    onResetCvUpload();
    setResumeUploadError("");
  }

  function changeResumeInputMode(mode: "file" | "paste") {
    if (mode === resumeInputMode) return;
    resetResumeUpload();
    setResumeInputMode(mode);
  }

  async function handleResumeFile(file: File | undefined) {
    if (!file) return;
    setResumeUploadError("");
    try {
      await onSubmitCvUpload(file);
    } catch (error) {
      setResumeUploadError(
        error instanceof Error && error.message === "unsupported-file-type"
          ? "暂不支持该文件格式，请上传 TXT 或 Markdown 文件。"
          : "暂时无法读取这份简历，请检查文件内容后重试。"
      );
    }
  }

  async function saveAndUseResume() {
    if (!cvTitle.trim()) {
      setResumeUploadError("请填写简历名称。");
      return;
    }
    if (cvDraft.trim().length < 20) {
      setResumeUploadError(
        resumeInputMode === "file" ? "请先选择一份简历文件。" : "请粘贴完整的简历内容。"
      );
      return;
    }

    setResumeUploadError("");
    const saved = await onSaveCv();
    if (saved) setShowResumeUpload(false);
  }

  const normalizedJobSearch = jobSearch.trim().toLowerCase();
  const filteredGexJobs = normalizedJobSearch
    ? jobs.filter((job) =>
        [
          job.title,
          job.title_en,
          job.country_code,
          job.summary_cn,
          job.summary_en,
          job.responsibilities_cn,
          job.responsibilities_en,
          job.requirements_cn,
          job.requirements_en
        ].some((value) => value?.toLowerCase().includes(normalizedJobSearch))
      )
    : jobs;

  if (!wizardStarted && showHistory) {
    return (
      <section className="safe-bottom px-4 py-4">
        <div className="space-y-4">
          <PageHeading
            title="面试记录"
            description="继续未完成的练习，或查看已经生成的面试反馈。"
            onBack={() => setShowHistory(false)}
          />

          {history.length ? (
            <div className="space-y-3">
              {history.map((session) => {
                const answeredCount = session.turns.filter((turn) => turn.role === "candidate").length;
                const completed = session.status === "completed";
                return (
                  <article key={session.id} className={surfaceCardClass}>
                    <p className="text-[15px] font-semibold leading-6 text-ink">
                      {session.blueprint.role_title}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {formatDate(session.updated_at)} · {completed ? "已完成" : `已完成 ${answeredCount} 题`}
                    </p>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void onRestore(session.id)}
                      className={`${primaryButtonClass} mt-4 h-11 w-full px-4`}
                    >
                      {completed ? "查看反馈" : "继续面试"}
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className={`${glassCardClass} px-5 py-10 text-center`}>
              <History className="mx-auto text-brand" size={28} strokeWidth={1.8} />
              <h2 className="mt-4 text-lg font-semibold text-ink">还没有面试记录</h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                选择一个目标岗位，开始第一次模拟面试。
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowHistory(false);
                  onOpenWizard("identity");
                }}
                className={`${primaryButtonClass} mt-6 h-12 w-full px-4`}
              >
                开始模拟面试
              </button>
            </div>
          )}

          {historyError ? (
            <p className="rounded-[14px] bg-amber-50 px-4 py-3 text-sm text-amber-800">
              面试记录暂时无法加载，请稍后重试。
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  if (!wizardStarted) {
    return (
      <section className="safe-bottom flex min-h-[100dvh] flex-col px-5 pb-5 pt-3 md:min-h-full">
        <header className="relative flex h-11 shrink-0 items-center justify-center">
          <h1 className="text-[17px] font-semibold text-ink">AI 模拟面试</h1>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            aria-label="查看面试记录"
            className="absolute right-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
          >
            <History size={20} />
          </button>
        </header>

        <main className="pt-6">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-[0_10px_24px_rgba(54,120,255,0.2)]">
            <Sparkles size={25} strokeWidth={1.9} />
          </div>
          <h2 className="mt-6 text-center text-[22px] font-bold leading-8 tracking-[-0.025em] text-ink">
            为目标岗位，提前练一次真实面试
          </h2>
          <p className="mt-3 text-center text-[13px] leading-6 text-muted">
            AI 会结合岗位要求和你的简历进行提问，并根据你的回答继续追问。
          </p>

          <div className="mt-7 space-y-5">
            <BenefitItem
              icon={<Target size={19} />}
              title="围绕目标岗位提问"
              description="问题根据真实岗位要求生成。"
            />
            <BenefitItem
              icon={<Sparkles size={19} />}
              title="根据回答继续追问"
              description="让练习过程更接近真实面试。"
            />
            <BenefitItem
              icon={<CirclePlay size={19} />}
              title="获得逐题反馈"
              description="查看回答亮点和具体改进建议。"
            />
          </div>

          <div className="mt-7 rounded-[14px] border border-[#e2e9f3] bg-white px-4 py-3 shadow-soft">
            <p className="text-xs font-semibold text-ink">开始前准备</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-5 text-muted">
              <span>一个目标岗位</span>
              <span className="h-1 w-1 rounded-full bg-[#b9c5d6]" />
              <span>一份个人简历</span>
              <span className="h-1 w-1 rounded-full bg-[#b9c5d6]" />
              <span>约 10–20 分钟</span>
            </div>
          </div>
        </main>

        <footer className="mt-auto pt-7">
          <button
            type="button"
            onClick={() => onOpenWizard("identity")}
            className={`${primaryButtonClass} h-12 w-full px-5`}
          >
            开始模拟面试
          </button>
          <p className="mt-3 text-center text-[11px] leading-5 text-muted">
            建议在安静的环境中练习。AI 反馈仅供参考。
          </p>
        </footer>
      </section>
    );
  }

  if (activeStep === "identity" && showCustomJob) {
    return (
      <section className="safe-bottom px-4 py-4">
        <FlowHeading
          current={1}
          title="添加自定义岗位"
          description="上传文件或粘贴岗位描述，信息越完整，生成的问题越有针对性。"
          onBack={() => setShowCustomJob(false)}
        />
        <div className={`${surfaceCardClass} mt-4 space-y-4`}>
          <label className="grid cursor-pointer place-items-center rounded-[12px] border border-dashed border-brand/35 bg-cloud/70 px-4 py-6 text-center transition active:scale-[0.99]">
            <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-white text-brand shadow-soft">
              <Upload size={19} />
            </span>
            <span className="mt-3 text-sm font-semibold text-ink">上传岗位描述</span>
            <span className="mt-1 text-xs leading-5 text-muted">支持 TXT、MD 格式</span>
            <input
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              className="hidden"
              onChange={(event) => {
                void handleCustomJobUpload(event.target.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </label>
          {customJobFilename ? (
            <p className="text-xs font-medium text-brand">已读取：{customJobFilename}</p>
          ) : null}
          {customJobFileError ? (
            <p className="text-xs leading-5 text-red-600">{customJobFileError}</p>
          ) : null}
          <div className="flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            或直接粘贴
          </div>
          <label className="block">
            <span className="text-sm font-semibold text-ink">岗位名称</span>
            <input
              value={newJobTitle}
              onChange={(event) => onJobTitleChange(event.target.value)}
              placeholder="请输入岗位名称"
              className={`${fieldClass} mt-2`}
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold text-ink">岗位描述</span>
            <textarea
              value={newJobDescription}
              onChange={(event) => onJobDescriptionChange(event.target.value)}
              rows={11}
              placeholder="粘贴完整的岗位职责和申请要求"
              className={`${textAreaClass} mt-2 min-h-56`}
            />
          </label>
          {createJobError ? (
            <p className="text-sm text-red-600">暂时无法读取岗位信息，请检查内容后重试。</p>
          ) : null}
          <button
            type="button"
            disabled={creatingJob || !newJobTitle.trim() || newJobDescription.trim().length < 20}
            onClick={() => {
              void onCreateJob().then((created) => {
                if (created) setAdvanceAfterCustomJob(true);
              });
            }}
            className={`${primaryButtonClass} h-12 w-full px-4`}
          >
            {creatingJob ? "正在分析岗位要求..." : "使用这个岗位"}
          </button>
        </div>
      </section>
    );
  }

  if (activeStep === "identity" && showGexJobs) {
    return (
      <section className="safe-bottom px-4 py-4">
        <FlowHeading
          current={1}
          title="选择岗位"
          description="从 GEX Career 中选择目标岗位。"
          onBack={() => setShowGexJobs(false)}
        />

        <label className="relative mt-4 block">
          <span className="sr-only">搜索岗位</span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
            size={18}
          />
          <input
            type="search"
            value={jobSearch}
            onChange={(event) => setJobSearch(event.target.value)}
            placeholder="搜索岗位名称或关键词"
            className="h-11 w-full rounded-full border border-line bg-white px-11 pr-4 text-[13px] text-ink shadow-soft outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
        </label>

        <div className="mt-4 space-y-3">
          {filteredGexJobs.map((job) => {
            const selected = job.id === selectedJobId;
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => onSelectJob(job.id)}
                className={`w-full rounded-[14px] border p-4 text-left shadow-soft transition active:scale-[0.99] ${
                  selected
                    ? "border-brand bg-cloud"
                    : "border-[#e2e9f3] bg-white hover:border-brand/30"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold leading-6 text-ink">
                      {job.title_en || job.title}
                    </p>
                    <p className="mt-1 text-xs text-muted">{job.country_code} · 招聘中</p>
                  </div>
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${
                      selected
                        ? "border-brand bg-brand text-white"
                        : "border-line bg-white text-transparent"
                    }`}
                  >
                    <CheckCircle2 size={15} />
                  </span>
                </div>
                {job.summary_cn || job.summary_en ? (
                  <p className="mt-3 max-h-11 overflow-hidden text-xs leading-[1.35rem] text-[#66758c]">
                    {job.summary_cn || job.summary_en}
                  </p>
                ) : null}
                <p
                  className={`mt-3 text-sm font-semibold ${selected ? "text-brand" : "text-[#50607a]"}`}
                >
                  {selected ? "已选择" : "选择这个岗位"}
                </p>
              </button>
            );
          })}
          {filteredGexJobs.length === 0 ? (
            <div className="rounded-[14px] border border-line bg-white px-5 py-8 text-center shadow-soft">
              <Search className="mx-auto text-brand" size={24} strokeWidth={1.8} />
              <p className="mt-3 text-sm font-semibold text-ink">没有找到匹配的岗位</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                尝试更换关键词，或返回添加自定义岗位。
              </p>
            </div>
          ) : null}
        </div>

        {jobsError ? (
          <p className="mt-3 rounded-[14px] bg-amber-50 px-4 py-3 text-sm text-amber-800">
            岗位暂时无法加载，当前显示示例岗位。
          </p>
        ) : null}

        <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-5 border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
          <button
            type="button"
            disabled={!selectedJob}
            onClick={() => goToNextStep("identity")}
            className={`${primaryButtonClass} h-12 w-full px-5`}
          >
            下一步
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="safe-bottom px-4 py-4">
      {activeStep === "identity" ? (
        <div>
          <FlowHeading
            current={1}
            title="选择目标岗位"
            description="请选择岗位来源，之后可以查看并确认岗位信息。"
            onBack={onCloseWizard}
          />

          <div className="mt-6 space-y-4">
            <button
              type="button"
              onClick={() => {
                setShowCustomJob(false);
                setShowGexJobs(true);
              }}
              className="flex w-full items-center gap-4 rounded-[14px] border border-[#e2e9f3] bg-white p-4 text-left shadow-soft transition hover:border-brand/25 active:scale-[0.99]"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
                <BriefcaseBusiness size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink">选择 GEX 现有岗位</span>
                <span className="mt-1 block text-xs leading-5 text-muted">
                  从 GEX App 的岗位中选择，直接带入岗位信息。
                </span>
              </span>
              <ChevronRight className="shrink-0 text-brand" size={20} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGexJobs(false);
                setShowCustomJob(true);
              }}
              className="flex w-full items-center gap-4 rounded-[14px] border border-[#e2e9f3] bg-white p-4 text-left shadow-soft transition hover:border-brand/25 active:scale-[0.99]"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
                <Upload size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink">添加自定义岗位</span>
                <span className="mt-1 block text-xs leading-5 text-muted">
                  上传 TXT、MD 文件，或粘贴其他平台的岗位描述。
                </span>
              </span>
              <ChevronRight className="shrink-0 text-brand" size={20} />
            </button>
          </div>

          <p className="mt-5 text-center text-xs leading-5 text-muted">
            岗位信息仅用于生成本次模拟面试问题。
          </p>
        </div>
      ) : null}

      {activeStep === "cv" && selectedJob ? (
        <div>
          <FlowHeading
            current={2}
            title="确认目标岗位"
            description="AI 将根据这份岗位描述生成面试问题。"
            onBack={() => goToStep("identity")}
          />
          <article className="mt-4 overflow-hidden rounded-[14px] border border-[#e2e9f3] bg-white shadow-soft">
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-[#eef6ff] text-brand">
                  <BriefcaseBusiness size={20} />
                </div>
                <span className="rounded-full bg-[#eef9f4] px-2.5 py-1 text-xs font-medium text-[#16875f]">
                  招聘中
                </span>
              </div>
              <h2 className="mt-4 text-lg font-semibold leading-7 text-ink">{roleTitle}</h2>
              <p className="mt-1 text-sm text-muted">{selectedJob.country_code}</p>
            </div>

            <button
              type="button"
              aria-expanded={isJobDescriptionExpanded}
              onClick={() => setIsJobDescriptionExpanded((expanded) => !expanded)}
              className="flex h-12 w-full items-center justify-between border-t border-[#e5ebf4] bg-[#f8faff] px-5 text-sm font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/30"
            >
              岗位描述
              <ChevronDown
                className={`text-brand transition-transform ${isJobDescriptionExpanded ? "rotate-180" : ""}`}
                size={18}
              />
            </button>
            {isJobDescriptionExpanded ? (
              <div className="border-t border-[#e5ebf4] bg-[#f8faff] px-5 pb-5 pt-4">
                <div className="whitespace-pre-wrap text-sm leading-7 text-[#526985]">
                  {buildJobDescription(selectedJob, false)}
                </div>
              </div>
            ) : null}
          </article>

          <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-5 grid gap-2 border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
            <button
              type="button"
              onClick={() => goToNextStep("cv")}
              className={`${primaryButtonClass} h-12 px-5`}
            >
              确认并继续
            </button>
            <button
              type="button"
              onClick={() => goToStep("identity")}
              className="h-11 rounded-[12px] border border-[#e2e9f3] bg-white text-sm font-semibold text-brand transition active:scale-[0.98]"
            >
              更换岗位
            </button>
            </div>
        </div>
      ) : null}

      {activeStep === "job" ? (
        <div>
          <FlowHeading
            current={3}
            title={showResumeUpload || !cvs.length ? "上传简历" : "选择本次面试使用的简历"}
            description={
              showResumeUpload || !cvs.length
                ? "上传或粘贴一份内容清晰的简历。"
                : "AI 会结合你的教育背景、工作经历和技能进行提问。"
            }
            onBack={() => {
              if (showResumeUpload && cvs.length) {
                resetResumeUpload();
                setShowResumeUpload(false);
              } else {
                goToStep("cv");
              }
            }}
          />

          {showResumeUpload || !cvs.length ? (
            <div className="mt-4">
              <div className="grid grid-cols-2 rounded-[12px] bg-[#eaf0f8] p-1">
                {[
                  { value: "file" as const, label: "选择文件", icon: <Upload size={17} /> },
                  { value: "paste" as const, label: "粘贴文字", icon: <Clipboard size={17} /> }
                ].map((option) => {
                  const selected = resumeInputMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => changeResumeInputMode(option.value)}
                      className={`flex h-10 items-center justify-center gap-2 rounded-[9px] text-sm font-semibold transition ${
                        selected
                          ? "bg-white text-brand shadow-[0_2px_8px_rgba(67,91,126,0.1)]"
                          : "text-[#64748b]"
                      }`}
                    >
                      {option.icon}
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className={`${surfaceCardClass} mt-3 space-y-4`}>
                {resumeInputMode === "file" ? (
                  cvFilename ? (
                    <div className="rounded-[12px] border border-brand/25 bg-[#eef6ff] p-4">
                      <div className="flex items-start gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[11px] bg-white text-brand shadow-[0_2px_8px_rgba(54,120,255,0.08)]">
                          <FileText size={21} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{cvFilename}</p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-[#16875f]">
                            <CheckCircle2 size={14} />
                            已读取 {cvDraft.trim().length} 个字符
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <label className="flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#d7e3f4] bg-white text-sm font-semibold text-brand transition active:scale-[0.98]">
                          重新选择
                          <input
                            type="file"
                            accept=".txt,.md,.markdown,text/plain,text/markdown"
                            className="hidden"
                            onChange={(event) => {
                              const file = event.currentTarget.files?.[0];
                              event.currentTarget.value = "";
                              void handleResumeFile(file);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={resetResumeUpload}
                          className="h-10 rounded-[10px] text-sm font-semibold text-[#64748b] transition active:scale-[0.98]"
                        >
                          移除文件
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="grid min-h-44 cursor-pointer place-items-center rounded-[12px] border border-dashed border-[#b9cce8] bg-[#f8fbff] px-5 py-7 text-center transition active:bg-[#eef6ff]">
                      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#eef6ff] text-brand">
                        <Upload size={22} />
                      </span>
                      <span className="mt-3 text-sm font-semibold text-ink">选择简历文件</span>
                      <span className="mt-1 text-xs leading-5 text-muted">
                        支持 TXT、Markdown 格式
                      </span>
                      <input
                        type="file"
                        accept=".txt,.md,.markdown,text/plain,text/markdown"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          event.currentTarget.value = "";
                          void handleResumeFile(file);
                        }}
                      />
                    </label>
                  )
                ) : (
                  <label className="block">
                    <span className="text-sm font-semibold text-ink">简历内容</span>
                    <textarea
                      value={cvDraft}
                      onChange={(event) => {
                        onCvDraftChange(event.target.value);
                        setResumeUploadError("");
                      }}
                      rows={10}
                      placeholder="粘贴教育背景、工作经历、项目经验和技能等简历内容"
                      className={`${textAreaClass} mt-2 min-h-56 resize-none`}
                    />
                    <span className="mt-2 block text-right text-xs text-muted">
                      {cvDraft.trim().length} 个字符
                    </span>
                  </label>
                )}

                <label className="block">
                  <span className="text-sm font-semibold text-ink">简历名称</span>
                  <input
                    value={cvTitle}
                    onChange={(event) => {
                      onCvTitleChange(event.target.value);
                      setResumeUploadError("");
                    }}
                    placeholder="例如：产品经理简历"
                    className={`${fieldClass} mt-2`}
                  />
                </label>

                {resumeUploadError || cvError ? (
                  <p className="flex items-start gap-2 rounded-[10px] bg-[#fff4f5] px-3 py-2.5 text-xs leading-5 text-[#c53d52]">
                    <AlertTriangle className="mt-0.5 shrink-0" size={15} />
                    {resumeUploadError || "暂时无法保存这份简历，请检查内容后重试。"}
                  </p>
                ) : cvDraft.trim().length >= 20 ? (
                  <p className="flex items-center gap-2 text-xs text-[#16875f]">
                    <CheckCircle2 size={15} />
                    简历内容已准备，可以保存并使用
                  </p>
                ) : null}
              </div>

              <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-5 grid gap-2 border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
                {cvs.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      resetResumeUpload();
                      setShowResumeUpload(false);
                    }}
                    className={`${secondaryButtonClass} h-11 w-full px-4`}
                  >
                    取消上传
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={savingCv || !cvTitle.trim() || cvDraft.trim().length < 20}
                  onClick={() => void saveAndUseResume()}
                  className={`${primaryButtonClass} h-12 w-full px-4`}
                >
                  {savingCv ? "正在保存简历..." : "保存并使用"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {cvs.map((cv) => {
                const selected = cv.id === selectedCvId;
                return (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => onSelectCv(cv.id)}
                    className={`w-full rounded-[14px] border p-4 text-left shadow-soft ${
                      selected ? "border-brand bg-cloud" : "border-[#e2e9f3] bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[15px] font-semibold text-ink">{cv.title}</p>
                        <p className="mt-1 text-xs text-muted">更新于 {formatDate(cv.updated_at)}</p>
                      </div>
                      <CheckCircle2 className={selected ? "text-brand" : "text-slate-300"} size={20} />
                    </div>
                    <p className={`mt-3 text-sm font-semibold ${selected ? "text-brand" : "text-[#50607a]"}`}>
                      {selected ? "已选择" : "使用这份简历"}
                    </p>
                  </button>
                );
              })}

              <MobileProfileCard
                profile={profile}
                selectedCv={selectedCv}
                generating={generatingProfile}
                error={profileError}
                completionDrafts={completionDrafts}
                onGenerate={onGenerateProfile}
                onDraftChange={onDraftChange}
                onSubmitCompletion={onProfileCompletionSubmit}
                savingCompletion={savingCompletion}
              />

              <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-5 grid gap-2 border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    resetResumeUpload();
                    setResumeInputMode("file");
                    setShowResumeUpload(true);
                  }}
                  className={`${secondaryButtonClass} h-11 w-full px-4`}
                >
                  上传新简历
                </button>
                <button
                  type="button"
                  disabled={!selectedCv}
                  onClick={() => goToNextStep("job")}
                  className={`${primaryButtonClass} h-12 w-full px-5`}
                >
                  下一步
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {activeStep === "boost" ? (
        <div>
          <FlowHeading
            current={4}
            title="这次想怎么练？"
            description="选择面试语言、回答方式和练习时长。"
            onBack={() => goToStep("job")}
          />

          <div className="mt-5">
            <h2 className="text-sm font-semibold text-ink">当前求职状态</h2>
            <p className="mt-1 text-xs leading-5 text-muted">选择最符合你当前情况的一项。</p>
            <div className="mt-3 grid gap-2">
              {[
                {
                  value: "graduate" as const,
                  label: "准备进入职场",
                  description: "正在寻找第一份正式工作",
                  icon: <GraduationCap size={19} />
                },
                {
                  value: "transition" as const,
                  label: "计划转换方向",
                  description: "希望进入新的职业领域",
                  icon: <RefreshCw size={19} />
                },
                {
                  value: "experienced" as const,
                  label: "寻找下一步机会",
                  description: "已经积累了一定工作经验",
                  icon: <BriefcaseBusiness size={19} />
                }
              ].map((option) => {
                const selected = careerStageChoice === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCareerStageChoice(option.value)}
                    className={`flex items-center gap-3 rounded-[12px] border p-3 text-left transition active:scale-[0.99] ${
                      selected
                        ? "border-brand bg-cloud"
                        : "border-[#e2e9f3] bg-white"
                    }`}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-[#eef6ff] text-brand">
                      {option.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{option.label}</span>
                      <span className="mt-0.5 block text-xs text-muted">{option.description}</span>
                    </span>
                    <CheckCircle2
                      className={selected ? "text-brand" : "text-slate-300"}
                      size={20}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <SettingChoiceCard
              icon={<Languages size={18} />}
              label="面试语言"
              value={interviewLanguageChoice}
              options={[
                { value: "en", label: "英文面试" },
                { value: "zh", label: "中文面试" }
              ]}
              onChange={(value) => setInterviewLanguageChoice(value as "en" | "zh")}
            />
            <SettingChoiceCard
              icon={<FileText size={18} />}
              label="回答方式"
              value={answerModeChoice}
              options={[
                { value: "text", label: "文字回答" },
                { value: "voice", label: "语音回答" }
              ]}
              onChange={(value) => setAnswerModeChoice(value as "text" | "voice")}
            />
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">
            选择结果会显示在开始前确认页。
          </p>

          <div className="mt-6">
            <h2 className="text-sm font-semibold text-ink">面试时长</h2>
            <div className="mt-3 grid gap-2">
              {[
                { minutes: 10, label: "快速练习" },
                { minutes: 20, label: "标准面试" },
                { minutes: 30, label: "深度面试" }
              ].map((option) => {
                const selected = duration === option.minutes;
                return (
                  <button
                    key={option.minutes}
                    type="button"
                    onClick={() => onDurationChange(option.minutes)}
                    className={`flex items-center justify-between rounded-[12px] border px-4 py-3 text-left ${
                      selected
                        ? "border-brand bg-cloud"
                        : "border-[#e2e9f3] bg-white shadow-soft"
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-ink">{option.label}</span>
                      <span className="mt-1 block text-xs text-muted">约 {option.minutes} 分钟</span>
                    </span>
                    <CheckCircle2 className={selected ? "text-brand" : "text-slate-300"} size={20} />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMoreSettings((current) => !current)}
            className={`${secondaryButtonClass} mt-5 h-11 w-full px-4`}
          >
            {showMoreSettings ? "收起面试设置" : "更多面试设置"}
          </button>

          {showMoreSettings ? (
            <div className={`${surfaceCardClass} mt-3`}>
              <h2 className="text-sm font-semibold text-ink">面试阶段（可选）</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                如果你知道即将参加哪一轮，可以选择对应阶段；不确定时使用综合模拟。
              </p>
              <div className="mt-3 grid gap-2">
                {stageOptions.map((option) => {
                  const selected = interviewStage === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => onSelectInterviewStage(option.value)}
                      className={`flex items-center gap-3 rounded-[14px] border px-3 py-3 text-left ${
                        selected ? "border-brand bg-cloud" : "border-line bg-white"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="text-sm font-semibold text-ink">{option.label}</span>
                        <span className="mt-1 block text-xs leading-5 text-muted">
                          {option.description}
                        </span>
                      </span>
                      <CheckCircle2
                        className={selected ? "text-brand" : "text-slate-300"}
                        size={19}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="mt-4 rounded-[12px] border border-[#dbe8ff] bg-cloud px-4 py-4 text-[13px] leading-6 text-[#2956a6]">
            AI 将根据岗位要求和你的简历进行提问。完成后，你可以查看逐题反馈和改进建议。
          </div>
          <p className="mt-3 text-center text-xs leading-5 text-muted">
            AI 反馈仅作为面试练习参考，请根据个人真实经历调整回答。
          </p>

          <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-5 border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
            <button
              type="button"
              disabled={!canStartInterview || loading}
              onClick={onStartInterview}
              className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-5`}
            >
              <CirclePlay size={18} />
              {loading ? "正在生成面试问题..." : "开始模拟面试"}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function PageHeading({
  title,
  description,
  onBack
}: {
  title: string;
  description: string;
  onBack: () => void;
}) {
  return (
    <div>
      <div className="relative flex h-10 items-center justify-center">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[17px] font-semibold text-ink">{title}</h1>
      </div>
      <p className="mt-2 text-[13px] leading-6 text-muted">{description}</p>
    </div>
  );
}

function FlowHeading({
  current,
  title,
  description,
  onBack
}: {
  current: number;
  title: string;
  description: string;
  onBack: () => void;
}) {
  return (
    <div>
      <div className="relative flex h-10 items-center justify-center">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
        >
          <ChevronLeft size={22} />
        </button>
        <p className="text-[17px] font-semibold text-ink">AI 模拟面试</p>
      </div>
      <div className="mt-3 rounded-[14px] border border-[#e2e9f3] bg-white px-4 py-3 shadow-soft">
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e6edf7]" aria-hidden="true">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300"
              style={{ width: `${(current / prepareSteps.length) * 100}%` }}
            />
          </div>
          <span className="shrink-0 text-[13px] font-semibold text-[#50607a]">
            {current}/{prepareSteps.length}
          </span>
        </div>
      </div>
      <h2 className="mt-5 text-[22px] font-bold leading-8 tracking-[-0.025em] text-ink">{title}</h2>
      <p className="mt-2 text-[13px] leading-6 text-muted">{description}</p>
    </div>
  );
}

function BenefitItem({
  icon,
  title,
  description
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[13px] bg-cloud text-brand">
        {icon}
      </span>
      <span>
        <span className="block text-[14px] font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-[12px] leading-5 text-muted">{description}</span>
      </span>
    </div>
  );
}

function MobileProfileCard({
  profile,
  selectedCv,
  generating,
  error,
  completionDrafts,
  onGenerate,
  onDraftChange,
  onSubmitCompletion,
  savingCompletion
}: {
  profile: CandidateProfile | null;
  selectedCv: CandidateCV | null;
  generating: boolean;
  error: string | null;
  completionDrafts: Record<string, string>;
  onGenerate: () => void;
  onDraftChange: (questionId: string, value: string) => void;
  onSubmitCompletion: () => void;
  savingCompletion: boolean;
}) {
  const usesSelectedCv = Boolean(
    profile && selectedCv && profile.source_cv_ids.includes(selectedCv.id)
  );
  const currentProfile = usesSelectedCv ? profile : null;
  const completeness = currentProfile
    ? Math.round(currentProfile.completeness_score * 100)
    : 0;
  const pendingQuestions =
    currentProfile?.completion_questions.filter((question) => !question.answered) || [];
  const hasDraftAnswers = pendingQuestions.some((question) =>
    completionDrafts[question.id]?.trim()
  );

  return (
    <section className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
          <BrainCircuit size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">个人资料</h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                从简历维护长期个人资料，补齐岗位匹配和面试准备所需信息。
              </p>
            </div>
            {generating || profile ? (
              <span className="shrink-0 rounded-full bg-cloud px-2.5 py-1 text-[11px] font-semibold text-brand">
                {generating ? "更新中" : currentProfile ? `完整度 ${completeness}%` : "待更新"}
              </span>
            ) : null}
          </div>

          {currentProfile ? (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-[#e6edf7]">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${completeness}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted">
                {generating ? "正在读取当前简历" : "个人资料已与当前简历同步"}
              </p>
            </div>
          ) : selectedCv ? (
            <p className="mt-3 text-[11px] leading-5 text-muted">
              {generating ? "正在根据当前简历生成个人资料..." : "当前简历尚未同步到个人资料"}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        disabled={!selectedCv || generating}
        onClick={onGenerate}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-brand/30 bg-white text-sm font-semibold text-brand transition active:scale-[0.98] disabled:border-slate-300 disabled:text-slate-400"
      >
        <Sparkles size={16} />
        {generating
          ? "正在读取这份简历..."
          : currentProfile
            ? "重新读取这份简历"
            : "用这份简历更新个人资料"}
      </button>

      {currentProfile ? (
        <div className="mt-4 rounded-[12px] bg-[#f6f8fc] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">
              {currentProfile.headline || "个人经历概览"}
            </h3>
            {currentProfile.years_of_experience != null ? (
              <span className="rounded-full bg-white px-2 py-1 text-[11px] font-medium text-muted">
                {currentProfile.years_of_experience} 年经验
              </span>
            ) : null}
          </div>
          {currentProfile.summary ? (
            <p className="mt-2 line-clamp-3 text-xs leading-5 text-[#66758c]">
              {currentProfile.summary}
            </p>
          ) : null}
          {currentProfile.skills.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {currentProfile.skills.slice(0, 8).map((skill) => (
                <span
                  key={skill.name}
                  className="rounded-[8px] border border-[#e2e9f3] bg-white px-2 py-1 text-[11px] font-medium text-[#50607a]"
                >
                  {skill.name}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {pendingQuestions.length ? (
        <div className="mt-4 border-t border-[#e5ebf4] pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-amber-600" size={16} />
              <h3 className="text-sm font-semibold text-ink">补充问题</h3>
            </div>
            <span className="text-xs font-medium text-muted">{pendingQuestions.length} 项</span>
          </div>
          <div className="mt-3 space-y-3">
            {pendingQuestions.map((question) => (
              <label key={question.id} className="block">
                <span className="text-xs leading-5 text-[#50607a]">
                  {localizeProfileQuestion(question.question)}
                </span>
                <textarea
                  value={completionDrafts[question.id] || ""}
                  onChange={(event) => onDraftChange(question.id, event.target.value)}
                  rows={2}
                  placeholder="填写你的实际情况"
                  className="mt-2 w-full rounded-[12px] border border-[#e2e9f3] bg-[#fbfcfe] px-3 py-2 text-sm leading-5 text-ink outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={savingCompletion || !hasDraftAnswers}
            onClick={onSubmitCompletion}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:bg-slate-300"
          >
            <Save size={16} />
            {savingCompletion ? "正在保存..." : "保存补充信息"}
          </button>
        </div>
      ) : currentProfile && completeness < 100 ? (
        <p className="mt-4 border-t border-[#e5ebf4] pt-3 text-xs leading-5 text-muted">
          暂时没有新的补充问题，可以从当前简历重新更新个人资料。
        </p>
      ) : currentProfile ? (
        <p className="mt-4 flex items-center gap-2 border-t border-[#e5ebf4] pt-3 text-xs text-[#16875f]">
          <CheckCircle2 size={15} />
          个人资料已完善
        </p>
      ) : null}

      {error ? <p className="mt-2 text-xs leading-5 text-amber-700">个人资料暂时无法更新，请稍后重试。</p> : null}
    </section>
  );
}

function localizeProfileQuestion(value: string) {
  const questions: Record<string, string> = {
    "What roles are you targeting next, and which ones are lower priority?":
      "你接下来主要考虑哪些岗位？哪些岗位的优先级较低？",
    "What work modes and locations are acceptable for you?":
      "你可以接受哪些工作方式和工作地点？",
    "Which project best shows your ownership, and what measurable result did it produce?":
      "哪个项目最能体现你的责任担当？它取得了哪些可量化的结果？"
  };
  return questions[value] || value;
}

function SettingChoiceCard({
  icon,
  label,
  value,
  options,
  onChange
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
      <div className="flex items-center gap-3 text-sm font-semibold text-ink">
        <span className="text-brand">{icon}</span>
        {label}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-[12px] border text-sm font-semibold transition active:scale-[0.98] ${
                selected
                  ? "border-brand bg-cloud text-brand"
                  : "border-[#e5ebf4] bg-[#f8faff] text-muted"
              }`}
            >
              <CheckCircle2
                className={selected ? "text-brand" : "text-slate-300"}
                size={16}
              />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LegacyPrepareWizard({
  activeStep,
  applicationError,
  applicationHistory,
  applicationMaterial,
  canStartInterview,
  completionDrafts,
  createJobError,
  creatingJob,
  completedStepCount,
  cvDraft,
  cvError,
  cvFilename,
  cvTitle,
  cvs,
  duration,
  fitError,
  fitEvaluation,
  fitHistory,
  generatingApplication,
  generatingFit,
  generatingProfile,
  goToNextStep,
  goToStep,
  hasJobDescription,
  hasPreparationBoost,
  hasSelectedCv,
  hasSelectedJob,
  hasUserId,
  history,
  historyError,
  interviewStage,
  jdDraft,
  jdFilename,
  jobs,
  jobsError,
  loading,
  materialLanguage,
  materialStyle,
  newJobDescription,
  newJobTitle,
  onCloseWizard,
  onCreateJob,
  onCvDraftChange,
  onCvTitleChange,
  onDraftChange,
  onDurationChange,
  onGenerateApplicationMaterial,
  onGenerateFitEvaluation,
  onGenerateProfile,
  onJdDraftChange,
  onJdUpload,
  onJobDescriptionChange,
  onJobTitleChange,
  onLanguageChange,
  onOpenWizard,
  onProfileCompletionSubmit,
  onRestore,
  onSaveCv,
  onSelectApplicationMaterial,
  onSelectCv,
  onSelectFitEvaluation,
  onSelectInterviewStage,
  onSelectJob,
  onStartInterview,
  onStyleChange,
  onSubmitCvUpload,
  onUserIdChange,
  profile,
  profileError,
  progressPercent,
  roleTitle,
  savingCompletion,
  savingCv,
  selectedCv,
  selectedCvId,
  selectedJobId,
  stepCards,
  trimmedUserId,
  userId,
  wizardStarted
}: PrepareWizardProps) {
  return (
    <section className="safe-bottom bg-transparent px-4 py-4">
      <div className="mx-auto space-y-4">
        {!wizardStarted ? (
          <section className={`${glassCardClass} relative overflow-hidden`}>
            <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_top_left,rgba(54,120,255,0.18),transparent_44%),linear-gradient(180deg,rgba(238,246,255,0.85),rgba(255,255,255,0))]" />
            <div className="relative grid gap-4 p-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-brand/10 bg-cloud px-3 py-1 text-[13px] font-semibold text-brand">
                  <BriefcaseBusiness size={16} />
                  开始前，请先完成面试设置
                </div>
                <h1 className="mt-4 max-w-none text-[24px] font-semibold leading-[1.2] tracking-[-0.03em] text-ink">
                  准备好简历和目标岗位，开始一次针对性模拟面试
                </h1>
                <p className="mt-3 max-w-xl text-[15px] leading-7 text-muted">
                  我们会根据你的简历和目标岗位生成面试问题。完成基础设置后，你可以直接开始模拟面试；提供的信息越完整，问题会越贴近真实岗位。
                </p>

                <div className="hidden mt-8 grid gap-3 md:grid-cols-3">
                  <div className={infoPanelClass}>
                    <p className="text-sm font-semibold text-slate-900">1. 添加简历</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      选择已有简历或上传新简历，帮助 AI 了解你的教育背景、工作经历和技能。
                    </p>
                  </div>
                  <div className={infoPanelClass}>
                    <p className="text-sm font-semibold text-slate-900">2. 设置目标岗位</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      选择想要申请的岗位，并确认岗位描述，让面试问题围绕真实招聘要求生成。
                    </p>
                  </div>
                  <div className={infoPanelClass}>
                    <p className="text-sm font-semibold text-slate-900">3. 开始模拟面试</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      选择面试难度和时长，完成模拟后查看表现分析与改进建议。
                    </p>
                  </div>
                </div>

                <div className="mt-5 inline-flex rounded-full border border-brand/10 bg-white/90 px-3 py-1.5 text-[13px] font-medium text-[#50607a] shadow-[0_10px_24px_rgba(14,52,106,0.04)]">
                  完成 3 步设置后即可开始模拟面试
                </div>

                <div className="mt-5 grid gap-2.5">
                  {heroPreviewSteps.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="rounded-[22px] border border-white/80 bg-[linear-gradient(180deg,#ffffff_0%,#fcfdff_100%)] px-4 py-3 shadow-[0_10px_24px_rgba(37,56,89,0.05)]"
                    >
                      <p className="text-[12px] font-semibold text-brand">{step.stepNumber}</p>
                      <p className="mt-1 text-[15px] font-semibold text-ink">{step.title}</p>
                      <p className="mt-1 text-[13px] leading-6 text-muted">{step.hint}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenWizard()}
                    className={`${primaryButtonClass} flex h-11 items-center justify-center px-6 text-[15px]`}
                  >
                    开始设置
                  </button>
                  {history.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void onRestore(history[0].id)}
                      className={`${secondaryButtonClass} flex h-11 items-center justify-center px-6 text-[15px]`}
                    >
                      继续最近一次面试
                    </button>
                  ) : null}
                </div>
              </div>

              <aside className={`${softPanelClass} space-y-4`}>
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">准备材料</p>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">开始前请准备</p>
                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-white bg-white p-3">
                      <p className="text-[15px] font-medium text-slate-900">个人资料</p>
                      <p className="mt-1 text-[13px] leading-6 text-slate-600">
                        用于识别本次面试记录，并保存你的练习进度。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white bg-white p-3">
                      <p className="text-[15px] font-medium text-slate-900">一份简历</p>
                      <p className="mt-1 text-[13px] leading-6 text-slate-600">
                        可以选择已有简历，也可以上传或粘贴简历文本。
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white bg-white p-3">
                      <p className="text-[15px] font-medium text-slate-900">目标岗位描述</p>
                      <p className="mt-1 text-[13px] leading-6 text-slate-600">
                        可以选择 GEX App 内的岗位，也可以粘贴其他岗位的岗位描述。
                      </p>
                    </div>
                  </div>
                </div>

                <div className="hidden rounded-[22px] border border-white/80 bg-white/90 p-4 shadow-[0_12px_28px_rgba(14,52,106,0.05)]">
                  <p className="text-sm font-semibold text-slate-900">面试流程</p>
                  <div className="mt-3 space-y-2">
                    {introFlowSteps.map((step) => (
                      <div
                        key={`${step.stepNumber}-${step.title}`}
                        className="flex items-start gap-3 rounded-2xl bg-safe/75 px-3 py-2"
                      >
                        <span className="mt-0.5 text-xs font-semibold text-brand">
                          {step.stepNumber}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-slate-900">{step.title}</p>
                          <p className="mt-1 text-xs leading-5 text-slate-600">{step.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <InfoGrid duration={duration} cvCount={cvs.length} historyCount={history.length} />
              </aside>
            </div>
          </section>
        ) : (
          <div className="grid gap-4">
            <aside className="space-y-4">
              <section className={`${surfaceCardClass} p-4`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">准备步骤</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      只需要处理当前这一步，后面的步骤会逐步解锁。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseWizard}
                    className="text-xs font-semibold text-muted transition hover:text-brand"
                  >
                    返回介绍
                  </button>
                </div>

                <div className="mt-4 rounded-[22px] border border-white/70 bg-cloud/80 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-brand">准备进度</p>
                    <p className="text-xs text-muted">
                      {completedStepCount} / {prepareSteps.length}
                    </p>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white/90">
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,#3678ff_0%,#67a6ff_100%)] transition-[width] duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {stepCards.map((step) => (
                    <button
                      key={step.id}
                      type="button"
                      disabled={step.locked}
                      onClick={() => goToStep(step.id)}
                      className={`w-full rounded-[20px] border px-4 py-3 text-left transition ${
                        step.locked
                          ? "cursor-not-allowed border-line bg-safe/70 text-slate-400"
                          : activeStep === step.id
                            ? "border-brand bg-cloud text-ink shadow-[0_12px_24px_rgba(54,120,255,0.12)]"
                            : "border-line bg-white/92 text-slate-700 hover:border-brand/20 hover:bg-safe/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold tracking-[0.12em] text-slate-400">
                            步骤 {step.stepNumber}
                          </p>
                          <p className="mt-1 text-sm font-semibold">
                            {step.title}
                            {step.optional ? "（可选）" : ""}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">{step.description}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                            step.locked
                              ? "bg-slate-100 text-slate-400"
                              : step.complete
                                ? "bg-cloud text-brand"
                                : activeStep === step.id
                                  ? "bg-white text-brand"
                                  : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {step.locked
                            ? "未解锁"
                            : step.complete
                              ? "已准备"
                              : activeStep === step.id
                                ? "当前"
                                : "待处理"}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section className={`${surfaceCardClass} p-4`}>
                <p className="text-sm font-semibold text-slate-900">当前资料</p>
                <div className="mt-4 space-y-3">
                  <SummaryItem label="个人资料" value={trimmedUserId || "还没输入"} ready={hasUserId} />
                  <SummaryItem
                    label="当前简历"
                    value={selectedCv?.title || "还没选定"}
                    ready={hasSelectedCv}
                  />
                  <SummaryItem
                    label="目标岗位"
                    value={roleTitle || "还没确认"}
                    ready={hasSelectedJob && hasJobDescription}
                  />
                  <SummaryItem
                    label="准备增强"
                    value={
                      hasPreparationBoost
                        ? [profile ? "画像" : null, fitEvaluation ? "匹配" : null, applicationMaterial ? "材料" : null]
                            .filter(Boolean)
                            .join(" / ")
                        : "可选"
                    }
                    ready={hasPreparationBoost}
                  />
                </div>
              </section>
            </aside>

            <div className={`${glassCardClass} p-4`}>
              {activeStep === "identity" ? (
                <div className="space-y-6">
                  <WizardStepHeader
                    stepNumber="01"
                    title="先完善个人资料"
                    description="开始前，先确认这次练习对应的候选人资料。当前版本会用一个资料标识来区分不同候选人记录。"
                  />

                  <div className="grid gap-4">
                    <section className={softPanelClass}>
                      <label className="block">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <UserRound size={16} />
                          资料标识
                        </span>
                        <input
                          value={userId}
                          onChange={(event) => onUserIdChange(event.target.value)}
                          placeholder="例如 候选人_001"
                          className={`${fieldClass} mt-3`}
                        />
                      </label>
                      <p className="mt-3 text-sm leading-6 text-slate-600">
                        建议使用稳定的标识，例如候选人编号、姓名缩写或团队内部统一 ID。
                      </p>
                      <div
                        className={`mt-4 rounded-2xl px-4 py-3 text-sm ${
                          hasUserId ? "bg-cloud text-brand" : "bg-white/85 text-slate-600"
                        }`}
                      >
                        {hasUserId
                          ? `当前会把资料保存到：${trimmedUserId}`
                          : "输入后就可以读取这个用户的历史简历、画像和面试记录。"}
                      </div>
                    </section>

                    <section className={surfaceCardClass}>
                      <p className="text-sm font-semibold text-slate-900">这一步完成后会解锁</p>
                      <div className="mt-4 space-y-3">
                        <div className="rounded-2xl bg-safe/70 px-4 py-3">
                          <p className="text-sm font-medium text-slate-900">简历管理</p>
                          <p className="mt-1 text-xs leading-5 text-slate-600">
                            读取已保存简历，或保存一份新的简历。
                          </p>
                        </div>
                        <div className="rounded-2xl bg-safe/70 px-4 py-3">
                          <p className="text-sm font-medium text-slate-900">历史记录</p>
                          <p className="mt-1 text-xs leading-5 text-slate-600">
                            如果这个用户做过面试，可以直接恢复最近一次会话。
                          </p>
                        </div>
                        <div className="rounded-2xl bg-safe/70 px-4 py-3">
                          <p className="text-sm font-medium text-slate-900">后续 AI 准备</p>
                          <p className="mt-1 text-xs leading-5 text-slate-600">
                            用户画像、岗位匹配和投递材料都会继续沿用这个 ID。
                          </p>
                        </div>
                      </div>
                    </section>
                  </div>

                  <section className={surfaceCardClass}>
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <History size={16} />
                      历史面试
                    </div>
                    {history.length > 0 ? (
                      <div className="mt-4 grid gap-3">
                        {history.slice(0, 3).map((session) => (
                          <button
                            key={session.id}
                            type="button"
                            onClick={() => void onRestore(session.id)}
                            className="min-h-24 rounded-[20px] border border-line bg-white/90 px-4 py-3 text-left transition hover:border-brand/30 hover:bg-cloud/55"
                          >
                            <span className="block text-sm font-semibold text-slate-900">
                              {session.blueprint.role_title}
                            </span>
                            <span className="mt-2 block text-xs leading-5 text-slate-500">
                              {interviewStatusLabel(session.status)} · {formatDate(session.created_at)}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : historyError && trimmedUserId ? (
                      <p className="mt-3 text-xs leading-5 text-amber-700">
                        历史面试加载失败：{historyError}
                      </p>
                    ) : (
                      <p className="mt-3 text-sm text-slate-600">
                        {hasUserId ? "这位候选人暂时没有历史面试。" : "输入资料标识后可以查看这位候选人的历史面试。"}
                      </p>
                    )}
                  </section>

                  <div className="flex flex-col gap-3 border-t border-line pt-5">
                    <button
                      type="button"
                      onClick={onCloseWizard}
                      className={`${secondaryButtonClass} h-11 px-5`}
                    >
                      返回介绍
                    </button>
                    <button
                      type="button"
                      disabled={!hasUserId}
                      onClick={() => goToNextStep("identity")}
                      className={`${primaryButtonClass} h-11 px-6`}
                    >
                      下一步：准备简历
                    </button>
                  </div>
                </div>
              ) : null}

              {activeStep === "cv" ? (
                <div className="space-y-6">
                  <WizardStepHeader
                    stepNumber="02"
                    title="准备一份这次要用的简历"
                    description="你可以直接选择已保存的简历，也可以上传或粘贴新的简历内容并保存。只要选定一份，后面的步骤就会基于它继续。"
                  />

                  <div className="grid gap-4">
                    <section className={surfaceCardClass}>
                      <p className="text-sm font-semibold text-slate-900">先看看这个用户已有的简历</p>
                      <label className="mt-4 block">
                        <span className="text-sm font-medium text-slate-700">已保存简历</span>
                        <select
                          value={selectedCvId}
                          onChange={(event) => onSelectCv(event.target.value)}
                          disabled={!trimmedUserId || cvs.length === 0}
                          className={`${fieldClass} mt-2 disabled:bg-slate-100`}
                        >
                          <option value="">请选择已保存的简历</option>
                          {cvs.map((cv) => (
                            <option key={cv.id} value={cv.id}>
                              {cv.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p className="mt-3 text-xs leading-5 text-slate-500">
                        如果这个用户之前保存过简历，可以直接选用，不需要重新上传。
                      </p>
                    </section>

                    <section className={softPanelClass}>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">没有现成的，就新增一份</p>
                          <p className="mt-1 text-xs leading-5 text-slate-600">
                            支持粘贴文本，或上传 txt / md 文件。
                          </p>
                        </div>
                        <label className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-line bg-white text-slate-600">
                          <Upload size={16} />
                          <input
                            type="file"
                            accept=".txt,.md,.markdown,text/plain,text/markdown"
                            className="hidden"
                            onChange={(event) => void onSubmitCvUpload(event.target.files?.[0])}
                          />
                        </label>
                      </div>
                      <input
                        value={cvTitle}
                        onChange={(event) => onCvTitleChange(event.target.value)}
                        placeholder="例如：2026 奥克兰电商运营简历"
                        className={`${fieldClass} mt-4`}
                      />
                      <textarea
                        value={cvDraft}
                        onChange={(event) => onCvDraftChange(event.target.value)}
                        rows={10}
                        placeholder="粘贴简历文本，或上传 txt / md 文件"
                        className={`${textAreaClass} mt-3`}
                      />
                      {cvFilename ? (
                        <p className="mt-2 text-xs text-slate-500">已载入文件：{cvFilename}</p>
                      ) : null}
                      <button
                        type="button"
                        disabled={!trimmedUserId || savingCv || cvDraft.trim().length < 20}
                        onClick={() => void onSaveCv()}
                        className={`${outlineActionClass} mt-3 flex h-11 w-full items-center justify-center gap-2 px-4`}
                      >
                        <Save size={16} />
                        {savingCv ? "正在保存简历..." : "保存这份简历"}
                      </button>
                      {cvError ? <p className="mt-2 text-xs leading-5 text-amber-700">{cvError}</p> : null}
                    </section>
                  </div>

                  <section className={surfaceCardClass}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">当前选中的简历</p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          后面的用户画像、岗位匹配和面试问题都会基于这份内容。
                        </p>
                      </div>
                      {selectedCv ? (
                        <span className="rounded-full bg-cloud px-3 py-1 text-xs font-semibold text-brand">
                          已选中
                        </span>
                      ) : null}
                    </div>
                    {selectedCv ? (
                      <div className="mt-4 rounded-[20px] bg-safe/75 p-4">
                        <p className="text-sm font-semibold text-slate-900">{selectedCv.title}</p>
                        <div className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap text-sm leading-6 text-slate-700">
                          {selectedCv.content}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 grid min-h-40 place-items-center rounded-[20px] border border-dashed border-line bg-safe/75 text-sm text-slate-500">
                        先选择一份已保存简历，或者保存一份新的简历。
                      </div>
                    )}
                  </section>

                  <div className="flex flex-col gap-3 border-t border-line pt-5">
                    <button
                      type="button"
                      onClick={() => goToStep("identity")}
                      className={`${secondaryButtonClass} h-11 px-5`}
                    >
                      上一步
                    </button>
                    <button
                      type="button"
                      disabled={!hasSelectedCv}
                      onClick={() => goToNextStep("cv")}
                      className={`${primaryButtonClass} h-11 px-6`}
                    >
                      下一步：确认岗位
                    </button>
                  </div>
                </div>
              ) : null}

              {activeStep === "job" ? (
                <div className="space-y-6">
                  <WizardStepHeader
                    stepNumber="03"
                    title="确认这次模拟对应的岗位"
                    description="先选一个岗位，再检查或补充岗位描述。后面的岗位匹配、投递材料和模拟问题都会围绕这里的内容展开。"
                  />

                  <div className="grid gap-4">
                    <section className={`${surfaceCardClass} space-y-4`}>
                      <label className="block">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <BriefcaseBusiness size={16} />
                          选择岗位
                        </span>
                        <select
                          value={selectedJobId}
                          onChange={(event) => onSelectJob(event.target.value)}
                          className={`${fieldClass} mt-3`}
                        >
                          {jobs.map((job) => (
                            <option key={job.id} value={job.id}>
                              {job.title_en || job.title}
                            </option>
                          ))}
                        </select>
                        {jobsError ? (
                          <p className="mt-2 text-xs leading-5 text-amber-700">
                            岗位列表暂时使用本地默认数据：{jobsError}
                          </p>
                        ) : null}
                      </label>

                      <div className="rounded-[20px] border border-white/70 bg-safe/75 p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <Plus size={16} />
                          没有合适岗位，就自己新建
                        </div>
                        <input
                          value={newJobTitle}
                          onChange={(event) => onJobTitleChange(event.target.value)}
                          placeholder="岗位名称"
                          className={`${fieldClass} mt-3`}
                        />
                        <textarea
                          value={newJobDescription}
                          onChange={(event) => onJobDescriptionChange(event.target.value)}
                          rows={7}
                          placeholder="粘贴完整岗位描述"
                          className={`${textAreaClass} mt-3`}
                        />
                        <button
                          type="button"
                          disabled={creatingJob || !newJobTitle.trim() || newJobDescription.trim().length < 20}
                          onClick={() => void onCreateJob()}
                          className={`${primaryButtonClass} mt-3 flex h-11 w-full items-center justify-center gap-2 px-4`}
                        >
                          <Plus size={15} />
                          {creatingJob ? "创建中..." : "创建岗位"}
                        </button>
                        {createJobError ? (
                          <p className="mt-2 text-xs leading-5 text-amber-700">{createJobError}</p>
                        ) : null}
                      </div>
                    </section>

                    <section className={surfaceCardClass}>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">检查岗位描述</p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            这里的岗位描述会直接影响后面的提问方向和岗位匹配结果。
                          </p>
                        </div>
                        <label className="flex h-10 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-xs font-semibold text-slate-600">
                          <Upload size={14} />
                          上传岗位描述
                          <input
                            type="file"
                            accept=".txt,.md,.markdown,text/plain,text/markdown"
                            className="hidden"
                            onChange={(event) => void onJdUpload(event.target.files?.[0])}
                          />
                        </label>
                      </div>

                      <div className="mt-4 rounded-[20px] bg-safe/75 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand">
                            {roleTitle || "未命名岗位"}
                          </span>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                            {inferLevel(roleTitle)}
                          </span>
                        </div>
                        <textarea
                          value={jdDraft}
                          onChange={(event) => onJdDraftChange(event.target.value)}
                          rows={12}
                          placeholder="选择岗位后会自动填入岗位描述，也可以在这里粘贴或上传自定义岗位描述。"
                          className={`${textAreaClass} mt-4 h-72`}
                        />
                        {jdFilename ? (
                          <p className="mt-2 text-xs text-slate-500">已载入文件：{jdFilename}</p>
                        ) : null}
                      </div>
                    </section>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-line pt-5">
                    <button
                      type="button"
                      onClick={() => goToStep("cv")}
                      className={`${secondaryButtonClass} h-11 px-5`}
                    >
                      上一步
                    </button>
                    <button
                      type="button"
                      disabled={!hasSelectedJob || !hasJobDescription}
                      onClick={() => goToNextStep("job")}
                      className={`${primaryButtonClass} h-11 px-6`}
                    >
                      下一步：可选增强
                    </button>
                  </div>
                </div>
              ) : null}

              {activeStep === "boost" ? (
                <div className="space-y-6">
                  <WizardStepHeader
                    stepNumber="04"
                    title="可选：先让 AI 帮你做准备"
                    description="这一步不是必做，但做完后，后面的模拟面试会更聚焦。你可以只做其中一项，也可以直接跳过。"
                    optional
                  />

                  <div className="rounded-[22px] border border-brand/10 bg-cloud px-4 py-3 text-sm leading-6 text-[#2956a6]">
                    推荐顺序是：先生成用户画像，再做岗位匹配，最后按需生成定制版简历和求职信。
                  </div>

                  <div className="grid gap-4">
                    <section className={surfaceCardClass}>
                      <SectionTitle
                        icon={<BrainCircuit size={18} />}
                        title="用户画像"
                        description="从简历提取长期候选人画像，补齐后续准备需要的背景信息。"
                      />
                      <div className="mt-5">
                        <ProfilePanel
                          profile={profile}
                          selectedCv={selectedCv}
                          generating={generatingProfile}
                          savingCompletion={savingCompletion}
                          error={profileError}
                          completionDrafts={completionDrafts}
                          onGenerate={() => void onGenerateProfile()}
                          onDraftChange={onDraftChange}
                          onSubmitCompletion={onProfileCompletionSubmit}
                        />
                      </div>
                    </section>

                    <section className={surfaceCardClass}>
                      <SectionTitle
                        icon={<Target size={18} />}
                        title="岗位匹配"
                        description="对照当前岗位描述，看看匹配项、风险点和建议重点。"
                      />
                      <div className="mt-5">
                        <FitEvaluationPanel
                          evaluation={fitEvaluation}
                          history={fitHistory}
                          profile={profile}
                          selectedCv={selectedCv}
                          generating={generatingFit}
                          error={fitError}
                          onGenerate={() => void onGenerateFitEvaluation()}
                          onSelect={(evaluation) => onSelectFitEvaluation(evaluation)}
                        />
                      </div>
                    </section>
                  </div>

                  <section className={surfaceCardClass}>
                    <SectionTitle
                      icon={<Clipboard size={18} />}
                      title="定制简历 / 求职信"
                      description="按当前岗位生成定制化投递材料，方便你同步检查简历和求职信。"
                    />
                    <div className="mt-5">
                      <ApplicationMaterialPanel
                        material={applicationMaterial}
                        history={applicationHistory}
                        profile={profile}
                        selectedCv={selectedCv}
                        fitEvaluation={fitEvaluation}
                        generating={generatingApplication}
                        error={applicationError}
                        language={materialLanguage}
                        style={materialStyle}
                        onLanguageChange={onLanguageChange}
                        onStyleChange={onStyleChange}
                        onGenerate={onGenerateApplicationMaterial}
                        onSelect={(material) => onSelectApplicationMaterial(material)}
                      />
                    </div>
                  </section>

                  <div className="flex flex-col gap-3 border-t border-line pt-5">
                    <button
                      type="button"
                      onClick={() => goToStep("job")}
                      className={`${secondaryButtonClass} h-11 px-5`}
                    >
                      上一步
                    </button>
                    <div className="flex flex-col gap-3">
                      <button
                        type="button"
                        onClick={() => goToStep("interview")}
                        className={`${secondaryButtonClass} h-11 px-5`}
                      >
                        先跳过这一步
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep("interview")}
                        className={`${primaryButtonClass} h-11 px-6`}
                      >
                        下一步：开始面试
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              {activeStep === "interview" ? (
                <div className="space-y-6">
                  <WizardStepHeader
                    stepNumber="05"
                    title="确认面试方式，然后开始"
                    description="最后只需要选定面试阶段和目标时长。系统会使用你当前选中的简历、岗位描述，以及可选的岗位匹配结果来生成问题。"
                  />

                  <div className="grid gap-4">
                    <section className={surfaceCardClass}>
                      <div>
                        <span className="text-sm font-semibold text-slate-900">选择面试阶段</span>
                        <div className="mt-3 grid grid-cols-1 gap-2">
                          {stageOptions.map((option) => (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => onSelectInterviewStage(option.value)}
                              className={`min-h-20 rounded-[20px] border px-4 py-3 text-left ${
                                interviewStage === option.value
                                  ? "border-brand bg-cloud text-brand shadow-[0_10px_24px_rgba(54,120,255,0.12)]"
                                  : "border-line bg-white/92 text-slate-700 hover:border-brand/20 hover:bg-safe/55"
                              }`}
                            >
                              <span className="flex items-center gap-2 text-sm font-semibold">
                                <UsersRound size={15} />
                                {option.label}
                              </span>
                              <span className="mt-2 block text-xs leading-5 text-slate-500">
                                {option.description}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="mt-6 block">
                        <span className="flex items-center justify-between text-sm font-semibold text-slate-900">
                          目标时长
                          <span className="text-slate-500">{duration} 分钟</span>
                        </span>
                        <input
                          type="range"
                          min={30}
                          max={45}
                          step={5}
                          value={duration}
                          onChange={(event) => onDurationChange(Number(event.target.value))}
                          className="mt-3 w-full accent-brand"
                        />
                      </label>

                      <div className="mt-6 rounded-[20px] bg-safe/75 p-4 text-sm leading-6 text-slate-600">
                        {fitEvaluation
                          ? "这次会优先使用当前岗位匹配结果里的面试重点来生成问题。"
                          : "你还没有生成岗位匹配，也可以直接开始，系统会只基于简历和岗位描述来生成问题。"}
                      </div>
                    </section>

                    <aside className={softPanelClass}>
                      <p className="text-sm font-semibold text-slate-900">开始前确认</p>
                      <div className="mt-4 space-y-3">
                        <SummaryItem label="资料标识" value={trimmedUserId || "未填写"} ready={hasUserId} />
                        <SummaryItem
                          label="简历"
                          value={selectedCv?.title || "未选择"}
                          ready={hasSelectedCv}
                        />
                        <SummaryItem
                          label="岗位"
                          value={roleTitle || "未确认"}
                          ready={hasSelectedJob && hasJobDescription}
                        />
                        <SummaryItem
                          label="准备增强"
                          value={fitEvaluation ? "会带入岗位匹配结果" : "直接基于简历和岗位描述"}
                          ready={Boolean(fitEvaluation)}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={!canStartInterview || loading}
                        onClick={onStartInterview}
                        className={`${primaryButtonClass} mt-6 flex h-12 w-full items-center justify-center gap-2 px-4 disabled:cursor-not-allowed`}
                      >
                        <CirclePlay size={17} />
                        {loading ? "正在生成面试方案..." : "开始模拟面试"}
                      </button>
                    </aside>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-line pt-5">
                    <button
                      type="button"
                      onClick={() => goToStep("boost")}
                      className={`${secondaryButtonClass} h-11 px-5`}
                    >
                      上一步
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

void LegacyPrepareWizard;

function WizardStepHeader({
  stepNumber,
  title,
  description,
  optional = false
}: {
  stepNumber: string;
  title: string;
  description: string;
  optional?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5">
      <div className="max-w-3xl">
        <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-brand">
          步骤 {stepNumber}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">
            {title}
          </h1>
          {optional ? (
            <span className="rounded-full bg-safe/80 px-3 py-1 text-xs font-semibold text-muted">
              可选
            </span>
          ) : null}
        </div>
        <p className="mt-3 text-sm leading-7 text-slate-600">{description}</p>
      </div>
    </div>
  );
}

function SummaryItem({
  label,
  value,
  ready
}: {
  label: string;
  value: string;
  ready: boolean;
}) {
  return (
    <div className="rounded-[18px] border border-white/70 bg-white/88 px-4 py-3 shadow-[0_10px_24px_rgba(14,52,106,0.04)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</p>
        <span
          className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
            ready ? "bg-cloud text-brand" : "bg-slate-100 text-slate-500"
          }`}
        >
          {ready ? "已就绪" : "待准备"}
        </span>
      </div>
      <p className="mt-2 text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}

function SectionTitle({
  icon,
  title,
  description
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-cloud text-brand shadow-[0_10px_24px_rgba(54,120,255,0.12)]">
        {icon}
      </div>
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
      </div>
    </div>
  );
}

function ProfilePanel({
  profile,
  selectedCv,
  generating,
  savingCompletion,
  error,
  completionDrafts,
  onGenerate,
  onDraftChange,
  onSubmitCompletion
}: {
  profile: CandidateProfile | null;
  selectedCv: CandidateCV | null;
  generating: boolean;
  savingCompletion: boolean;
  error: string | null;
  completionDrafts: Record<string, string>;
  onGenerate: () => void;
  onDraftChange: (questionId: string, value: string) => void;
  onSubmitCompletion: () => void;
}) {
  const pendingQuestions =
    profile?.completion_questions.filter((question) => !question.answered) || [];
  const hasDraftAnswers = pendingQuestions.some((question) => completionDrafts[question.id]?.trim());

  return (
    <div>
      {profile ? (
        <div className="mb-3 flex justify-end">
          <span className="shrink-0 rounded-md bg-cloud px-2 py-1 text-xs font-semibold text-brand">
            完整度 {Math.round(profile.completeness_score * 100)}%
          </span>
        </div>
      ) : null}

      <button
        type="button"
        disabled={!selectedCv || generating}
        onClick={onGenerate}
        className={`${outlineActionClass} mt-3 flex h-10 w-full items-center justify-center gap-2 px-3`}
      >
        <Sparkles size={16} />
        {generating ? "正在生成用户画像..." : profile ? "重新生成用户画像" : "从简历生成用户画像"}
      </button>

      {profile ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-[20px] bg-safe/75 p-3">
            <p className="text-sm font-semibold">{profile.headline || "候选人"}</p>
            {profile.summary ? (
              <p className="mt-1 line-clamp-3 text-xs leading-5 text-muted">{profile.summary}</p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {profile.skills.slice(0, 8).map((skill) => (
                <span
                  key={skill.name}
                  className="rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-700"
                >
                  {skill.name}
                </span>
              ))}
            </div>
          </div>

          {pendingQuestions.length ? (
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle size={15} className="text-amber-700" />
                待补充问题
              </div>
              <div className="mt-2 space-y-2">
                {pendingQuestions.slice(0, 3).map((question) => (
                  <label key={question.id} className="block rounded-lg border border-line p-3">
                    <span className="text-xs leading-5 text-slate-700">{question.question}</span>
                    <textarea
                      value={completionDrafts[question.id] || ""}
                      onChange={(event) => onDraftChange(question.id, event.target.value)}
                      rows={2}
                      placeholder="补充你的真实情况..."
                      className="mt-2 w-full rounded-lg border border-line bg-white/95 px-3 py-2 text-sm leading-5 outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={savingCompletion || !hasDraftAnswers}
                onClick={onSubmitCompletion}
                className={`${primaryButtonClass} mt-2 flex h-10 w-full items-center justify-center gap-2`}
              >
                <Save size={15} />
                {savingCompletion ? "正在保存补充信息..." : "保存补充信息"}
              </button>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-brand">
              <CheckCircle2 size={15} />
              当前没有待补充问题。
            </p>
          )}
        </div>
      ) : null}

      {error ? <p className="mt-2 text-xs leading-5 text-amber-700">{error}</p> : null}
    </div>
  );
}

function FitEvaluationPanel({
  evaluation,
  history,
  profile,
  selectedCv,
  generating,
  error,
  onGenerate,
  onSelect
}: {
  evaluation: JobFitEvaluation | null;
  history: JobFitEvaluation[];
  profile: CandidateProfile | null;
  selectedCv: CandidateCV | null;
  generating: boolean;
  error: string | null;
  onGenerate: () => void;
  onSelect: (evaluation: JobFitEvaluation) => void;
}) {
  return (
    <div>
      {history.length > 0 ? (
        <select
          value={evaluation?.id || ""}
          onChange={(event) => {
            const next = history.find((item) => item.id === event.target.value);
            if (next) onSelect(next);
          }}
          className="mt-3 w-full rounded-lg border border-line bg-white/95 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
        >
          {history.map((item) => (
            <option key={item.id} value={item.id}>
              {item.role_title} · {verdictLabel(item.verdict)} · {Math.round(item.overall_score)}
            </option>
          ))}
        </select>
      ) : null}

      <button
        type="button"
        disabled={!profile || !selectedCv || generating}
        onClick={onGenerate}
        className={`${outlineActionClass} mt-3 flex h-10 w-full items-center justify-center gap-2 px-3`}
      >
        <Gauge size={16} />
        {generating ? "正在评估岗位匹配..." : evaluation ? "重新评估当前岗位" : "生成岗位匹配"}
      </button>

      {evaluation ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-[20px] bg-safe/75 p-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{verdictLabel(evaluation.verdict)}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{evaluation.summary}</p>
              </div>
              <p className={fitScoreTone(evaluation.overall_score)}>
                {Math.round(evaluation.overall_score)}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Metric label="岗位能力" value={evaluation.technical_score} />
              <Metric label="资历匹配" value={evaluation.experience_score} />
              <Metric label="业务场景" value={evaluation.domain_score} />
            </div>
          </div>

          {evaluation.score_breakdown.length ? (
            <ScoreBreakdownPanel items={evaluation.score_breakdown} />
          ) : null}

          {evaluation.requirement_coverage.length ? (
            <RequirementCoveragePanel items={evaluation.requirement_coverage} />
          ) : null}

          {evaluation.gaps.length ? (
            <div>
              <p className="text-xs font-semibold text-amber-700">待重点追问的缺口</p>
              <ul className="mt-2 space-y-1.5">
                {evaluation.gaps.slice(0, 3).map((gap) => (
                  <li key={gap.requirement} className="text-xs leading-5 text-slate-700">
                    {gap.requirement}: {gap.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <FocusList items={evaluation.interview_focus_areas} />
        </div>
      ) : null}

      {error ? <p className="mt-2 text-xs leading-5 text-amber-700">{error}</p> : null}
    </div>
  );
}

function ApplicationMaterialPanel({
  material,
  history,
  profile,
  selectedCv,
  fitEvaluation,
  generating,
  error,
  language,
  style,
  onLanguageChange,
  onStyleChange,
  onGenerate,
  onSelect
}: {
  material: ApplicationMaterial | null;
  history: ApplicationMaterial[];
  profile: CandidateProfile | null;
  selectedCv: CandidateCV | null;
  fitEvaluation: JobFitEvaluation | null;
  generating: boolean;
  error: string | null;
  language: ApplicationMaterialLanguage;
  style: ApplicationMaterialStyle;
  onLanguageChange: (value: ApplicationMaterialLanguage) => void;
  onStyleChange: (value: ApplicationMaterialStyle) => void;
  onGenerate: () => void;
  onSelect: (material: ApplicationMaterial) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3">
        <label className="block">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Languages size={15} />
            语言
          </span>
          <select
            value={language}
            onChange={(event) => onLanguageChange(event.target.value as ApplicationMaterialLanguage)}
            className="mt-2 w-full rounded-lg border border-line bg-white/95 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
          >
            <option value="en">英文</option>
            <option value="zh">中文</option>
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">风格</span>
          <select
            value={style}
            onChange={(event) => onStyleChange(event.target.value as ApplicationMaterialStyle)}
            className="mt-2 w-full rounded-lg border border-line bg-white/95 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
          >
            <option value="ats_friendly">ATS 友好</option>
            <option value="impact_driven">成果导向</option>
            <option value="concise">简洁版本</option>
          </select>
        </label>

        <button
          type="button"
          disabled={!profile || !selectedCv || generating}
          onClick={onGenerate}
          className={`${outlineActionClass} flex h-10 items-center justify-center gap-2 px-4`}
        >
          <Sparkles size={16} />
          {generating ? "正在生成..." : material ? "重新生成" : "生成投递材料"}
        </button>
      </div>

      <div className="rounded-[20px] bg-safe/75 p-3 text-xs leading-5 text-muted">
        {fitEvaluation
          ? "会使用当前岗位匹配结果中的匹配项、能力缺口和面试重点来调整简历与求职信。"
          : "如果还没有生成岗位匹配，会仅基于用户画像和岗位描述生成，建议先做岗位匹配。"}
      </div>

      {history.length > 0 ? (
        <select
          value={material?.id || ""}
          onChange={(event) => {
            const next = history.find((item) => item.id === event.target.value);
            if (next) onSelect(next);
          }}
          className="w-full rounded-lg border border-line bg-white/95 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
        >
          {history.map((item) => (
            <option key={item.id} value={item.id}>
              {item.role_title} · {materialLanguageLabel(item.language)} · {formatDate(item.created_at)}
            </option>
          ))}
        </select>
      ) : null}

      {material ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-white p-3">
            <p className="text-xs font-semibold text-brand">投递定位</p>
            {material.application_headline ? (
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {material.application_headline}
              </p>
            ) : null}
            <p className="mt-1 text-sm leading-6 text-slate-700">{material.positioning_summary}</p>
          </div>

          {material.quality_check ? <QualityReview material={material} /> : null}

          <div className="grid gap-4">
            <MaterialPreview title="定制简历" content={material.tailored_cv} />
            <MaterialPreview title="求职信" content={material.cover_letter} />
          </div>

          {material.missing_info_questions.length ? (
            <div>
              <p className="text-xs font-semibold text-amber-700">还可以补充的信息</p>
              <div className="mt-2 grid gap-2">
                {material.missing_info_questions.slice(0, 4).map((question) => (
                  <div
                    key={`${question.field}-${question.question}`}
                    className="rounded-lg border border-line p-3"
                  >
                    <p className="text-xs font-semibold text-slate-800">{question.question}</p>
                    <p className="mt-1 text-xs leading-5 text-muted">{question.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="text-xs leading-5 text-amber-700">{error}</p> : null}
    </div>
  );
}

function QualityReview({ material }: { material: ApplicationMaterial }) {
  const check = material.quality_check;
  if (!check) return null;
  const findings = material.reviewer_notes?.length ? material.reviewer_notes : check.reviewer_findings;
  return (
    <div className="grid gap-3 rounded-[20px] border border-white/70 bg-safe/75 p-3">
      <div>
        <p className="text-xs font-semibold text-brand">质量检查</p>
        <p
          className={`mt-2 inline-flex rounded-md px-2 py-1 text-xs font-semibold ${qualityTone(check.verdict)}`}
        >
          {qualityVerdictLabel(check.verdict)}
        </p>
        {check.missing_high_value_details.length ? (
          <ul className="mt-3 space-y-1 text-xs leading-5 text-muted">
            {check.missing_high_value_details.slice(0, 2).map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-700">关键词覆盖</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {check.keyword_coverage.slice(0, 10).map((item) => (
              <span
                key={`${item.keyword}-${item.status}`}
                className={`rounded-md px-2 py-1 text-xs ${keywordTone(item.status)}`}
              >
                {item.keyword} · {keywordStatusLabel(item.status)}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700">审阅建议</p>
          <div className="mt-2 space-y-1.5">
            {findings.slice(0, 3).map((finding) => (
              <div key={`${finding.area}-${finding.finding}`} className="rounded-md bg-white px-2 py-1.5">
                <p className="text-xs font-semibold text-slate-800">
                  {reviewAreaLabel(finding.area)} · {reviewSeverityLabel(finding.severity)}
                </p>
                <p className="mt-0.5 text-xs leading-5 text-muted">{finding.recommendation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function qualityTone(verdict: string) {
  if (verdict === "ready") return "bg-cloud text-brand";
  if (verdict === "too_thin" || verdict === "risky") return "bg-red-100 text-red-800";
  return "bg-amber-100 text-amber-800";
}

function keywordTone(status: string) {
  if (status === "covered") return "bg-cloud text-brand";
  if (status === "synonym_only") return "bg-blue-100 text-blue-800";
  if (status === "missing_have_it") return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-800";
}

function interviewStatusLabel(status: InterviewSession["status"]) {
  const labels: Record<InterviewSession["status"], string> = {
    blueprint_generated: "已生成方案",
    in_progress: "进行中",
    scoring: "评分中",
    completed: "已完成"
  };
  return labels[status];
}

function materialLanguageLabel(language: ApplicationMaterialLanguage) {
  return language === "zh" ? "中文" : "英文";
}

function qualityVerdictLabel(verdict: string) {
  const labels: Record<string, string> = {
    ready: "可直接使用",
    needs_user_input: "需要补充信息",
    too_thin: "内容偏薄",
    risky: "需要谨慎核对"
  };
  return labels[verdict] || "需人工确认";
}

function keywordStatusLabel(status: string) {
  const labels: Record<string, string> = {
    covered: "已覆盖",
    synonym_only: "同义表达",
    missing_have_it: "建议补强表述",
    missing_gap: "能力缺口"
  };
  return labels[status] || "待补充";
}

function reviewAreaLabel(area: string) {
  const labels: Record<string, string> = {
    headline: "标题",
    summary: "个人简介",
    experience: "经历",
    experiences: "经历",
    skills: "技能",
    achievements: "成果",
    education: "教育背景",
    tailored_cv: "定制简历",
    cover_letter: "求职信",
    keyword_coverage: "关键词覆盖",
    factuality: "事实准确性",
    structure: "结构",
    formatting: "格式",
    clarity: "表达清晰度"
  };
  return labels[area] || "其他内容";
}

function reviewSeverityLabel(severity: string) {
  const labels: Record<string, string> = {
    high: "高优先级",
    medium: "中优先级",
    low: "低优先级"
  };
  return labels[severity] || "需关注";
}

function MaterialPreview({ title, content }: { title: string; content: string }) {
  return (
    <div className="rounded-lg border border-line">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
        <p className="text-sm font-semibold">{title}</p>
        <button
          type="button"
          onClick={() => void navigator.clipboard.writeText(content)}
          className="flex h-8 items-center gap-2 rounded-lg border border-line px-3 text-xs font-medium text-slate-700"
        >
          <Clipboard size={14} />
          复制
        </button>
      </div>
      <pre className="max-h-96 overflow-auto whitespace-pre-wrap p-3 text-xs leading-5 text-slate-700">
        {content}
      </pre>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-white p-2">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-sm font-semibold">{Math.round(value)}</p>
    </div>
  );
}

function ScoreBreakdownPanel({ items }: { items: ScoreBreakdownItem[] }) {
  const positives = items.filter((item) => item.impact === "positive").slice(0, 5);
  const negatives = items.filter((item) => item.impact === "negative").slice(0, 5);
  return (
    <div className="grid gap-3">
      <ScoreBreakdownList title="加分项" tone="positive" items={positives} />
      <ScoreBreakdownList title="扣分项" tone="negative" items={negatives} />
    </div>
  );
}

function ScoreBreakdownList({
  title,
  tone,
  items
}: {
  title: string;
  tone: "positive" | "negative";
  items: ScoreBreakdownItem[];
}) {
  const titleClass = tone === "positive" ? "text-brand" : "text-amber-700";
  const deltaClass =
    tone === "positive" ? "bg-cloud text-brand" : "bg-amber-100 text-amber-800";
  return (
    <div>
      <p className={`text-xs font-semibold ${titleClass}`}>{title}</p>
      {items.length ? (
        <div className="mt-2 space-y-2">
          {items.map((item) => (
            <div
              key={`${item.impact}-${item.dimension}-${item.label}`}
              className="rounded-lg border border-line p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                  <p className="mt-0.5 text-[11px] uppercase text-muted">
                    {dimensionLabel(item.dimension)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${deltaClass}`}
                >
                  {item.score_delta > 0 ? "+" : ""}
                  {Math.round(item.score_delta)}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-700">{item.reason}</p>
              {item.evidence ? (
                <p className="mt-1 text-xs leading-5 text-muted">{item.evidence}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 rounded-lg border border-line p-3 text-xs leading-5 text-muted">
          {tone === "positive" ? "暂未识别出明显加分项。" : "暂未识别出明显扣分项。"}
        </p>
      )}
    </div>
  );
}

function RequirementCoveragePanel({ items }: { items: RequirementCoverageItem[] }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-700">岗位要求覆盖度</p>
      <div className="mt-2 space-y-2">
        {items.slice(0, 8).map((item) => (
          <div
            key={`${item.requirement}-${item.status}`}
            className="rounded-lg border border-line p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-800">{item.requirement}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{item.note}</p>
              </div>
              <span
                className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${coverageTone(item.status)}`}
              >
                {coverageLabel(item.status)}
              </span>
            </div>
            {item.action ? (
              <p className="mt-1 text-xs leading-5 text-slate-600">{item.action}</p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function coverageLabel(status: RequirementCoverageItem["status"]) {
  const labels: Record<RequirementCoverageItem["status"], string> = {
    covered: "已覆盖",
    synonym_only: "同义表达",
    missing_have_it: "建议补强表述",
    true_gap: "能力缺口",
    covered_by_senior_evidence: "资深经历可覆盖",
    not_applicable: "不适用"
  };
  return labels[status];
}

function coverageTone(status: RequirementCoverageItem["status"]) {
  if (status === "covered" || status === "covered_by_senior_evidence") {
    return "bg-cloud text-brand";
  }
  if (status === "synonym_only" || status === "missing_have_it") {
    return "bg-blue-100 text-blue-800";
  }
  if (status === "true_gap") return "bg-amber-100 text-amber-800";
  return "bg-slate-100 text-slate-700";
}

function dimensionLabel(dimension: string) {
  const labels: Record<string, string> = {
    role_capability: "岗位能力",
    seniority: "资历匹配",
    context: "业务场景",
    communication: "沟通表达",
    career_alignment: "求职方向一致性",
    calibration: "匹配校准"
  };
  return labels[dimension] || "其他维度";
}

function FocusList({ items }: { items: InterviewFocusArea[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-brand">面试重点</p>
      <div className="mt-2 space-y-2">
        {items.slice(0, 3).map((item) => (
          <div key={item.name} className="rounded-lg border border-line p-3">
            <p className="text-xs font-semibold">
              {item.name} · {priorityLabel(item.priority)}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">{item.reason}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function verdictLabel(verdict: JobFitEvaluation["verdict"]) {
  const labels: Record<JobFitEvaluation["verdict"], string> = {
    strong_fit: "高度匹配",
    good_fit: "匹配良好",
    moderate_fit: "基本匹配",
    weak_fit: "匹配偏弱",
    poor_fit: "匹配较低"
  };
  return labels[verdict];
}

function priorityLabel(priority: InterviewFocusArea["priority"]) {
  const labels: Record<InterviewFocusArea["priority"], string> = {
    high: "高优先级",
    medium: "中优先级",
    low: "低优先级"
  };
  return labels[priority];
}

function fitScoreTone(score: number) {
  if (score >= 80) return "text-2xl font-semibold text-brand";
  if (score >= 60) return "text-2xl font-semibold text-amber-700";
  return "text-2xl font-semibold text-red-700";
}

function inferLevel(roleTitle: string) {
  const normalized = roleTitle.toLowerCase();
  if (normalized.includes("senior") || normalized.includes("architect") || roleTitle.includes("高级")) {
    return "高级 / 架构方向";
  }
  if (normalized.includes("lead") || normalized.includes("manager")) {
    return "负责人 / 管理方向";
  }
  return "中级 / 资深执行岗";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function InfoGrid({
  duration,
  cvCount,
  historyCount
}: {
  duration: number;
  cvCount: number;
  historyCount: number;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <div className="rounded-[20px] border border-white/80 bg-white/92 p-3 shadow-[0_10px_24px_rgba(14,52,106,0.04)]">
        <Clock3 className="text-brand" size={17} />
        <p className="mt-2 text-[12px] text-muted">预计时长</p>
        <p className="text-[15px] font-semibold text-ink">{duration} 分钟</p>
      </div>
      <div className="rounded-[20px] border border-white/80 bg-white/92 p-3 shadow-[0_10px_24px_rgba(14,52,106,0.04)]">
        <FileText className="text-brand" size={17} />
        <p className="mt-2 text-[12px] text-muted">我的简历</p>
        <p className="text-[15px] font-semibold text-ink">{cvCount} 份</p>
      </div>
      <div className="rounded-[20px] border border-white/80 bg-white/92 p-3 shadow-[0_10px_24px_rgba(14,52,106,0.04)]">
        <History className="text-brand" size={17} />
        <p className="mt-2 text-[12px] text-muted">面试记录</p>
        <p className="text-[15px] font-semibold text-ink">{historyCount} 次</p>
      </div>
    </div>
  );
}
