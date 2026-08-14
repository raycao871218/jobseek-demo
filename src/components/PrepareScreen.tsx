import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import DOMPurify from "dompurify";
import {
  AlertTriangle,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  CirclePlay,
  Clipboard,
  Clock3,
  Eye,
  FileUp,
  FileText,
  Gauge,
  GraduationCap,
  History,
  Languages,
  MapPin,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Pencil,
  Trash2,
  Upload,
  UserRound,
  UsersRound,
  X
} from "lucide-react";
import {
  analyzeCandidateProfile,
  analyzeJobDescription,
  createApplicationMaterial,
  createJobFitEvaluation,
  createRecruitmentJob,
  createUserCv,
  deleteInterviewRule,
  deletePromptTemplate,
  extractCvText,
  generateCandidateProfileFromCv,
  getApplicationMaterial,
  getInterviewRule,
  getJobDescriptionProfile,
  getJobFitEvaluation,
  getPromptTemplate,
  listEffectiveInterviewRules,
  listApplicationMaterials,
  listCandidateProfiles,
  listInterviewRules,
  listJobFitEvaluations,
  listPromptTemplates,
  listRecruitmentJobs,
  listUserCvs,
  listUserInterviews,
  recordCandidateProfileCompletionAnswers,
  renameUserCv,
  seedDefaultInterviewRules,
  seedDefaultPromptTemplates,
  updateInterviewRule,
  updatePromptTemplate,
  upsertInterviewRule,
  upsertPromptTemplate
} from "../api";
import type { ListRecruitmentJobsParams } from "../api";
import { useInterviewStore } from "../store";
import type {
  ApplicationMaterial,
  ApplicationMaterialLanguage,
  ApplicationMaterialStyle,
  CandidateCV,
  CandidateProfile,
  EffectiveRulesResponse,
  InterviewFocusArea,
  InterviewSession,
  InterviewStage,
  JobDescriptionAnalysis,
  JobDescriptionProfile,
  JobFitEvaluation,
  PromptTemplatesResponse,
  RecruitmentJob,
  RequirementCoverageItem,
  RulesResponse,
  ScoreBreakdownItem
} from "../types";
import interviewHeroBackground from "../assets/interview-hero-background.png";
import interviewFeatureIcons from "../assets/interview-feature-icons.png";

const defaultResume = "";

const userStorageKey = "ai-interview-user-id";
const defaultProfileStorageKey = "ai-interview-default-profile-id";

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

type InterviewDurationProfile = {
  duration: 10 | 20 | 30;
  minDuration: number;
  maxDuration: number;
  maxQuestions: number;
  maxFollowups: number;
  labelZh: string;
  labelEn: string;
  descriptionZh: string;
  descriptionEn: string;
};

const interviewDurationProfiles: Record<number, InterviewDurationProfile> = {
  10: {
    duration: 10,
    minDuration: 8,
    maxDuration: 12,
    maxQuestions: 3,
    maxFollowups: 0,
    labelZh: "10 分钟",
    labelEn: "10 min",
    descriptionZh: "快筛 · 3题 · 不追问",
    descriptionEn: "Quick · 3 Q · no follow-up"
  },
  20: {
    duration: 20,
    minDuration: 16,
    maxDuration: 24,
    maxQuestions: 5,
    maxFollowups: 1,
    labelZh: "20 分钟",
    labelEn: "20 min",
    descriptionZh: "标准 · 5题 · 1次追问",
    descriptionEn: "Standard · 5 Q · 1 follow-up"
  },
  30: {
    duration: 30,
    minDuration: 25,
    maxDuration: 35,
    maxQuestions: 7,
    maxFollowups: 3,
    labelZh: "30 分钟",
    labelEn: "30 min",
    descriptionZh: "深度 · 7题 · 3次追问",
    descriptionEn: "Deep · 7 Q · 3 follow-ups"
  }
};

function getInterviewDurationProfile(duration: number) {
  return interviewDurationProfiles[duration] || interviewDurationProfiles[20];
}

function getDurationOptions(isEnglish: boolean) {
  return Object.values(interviewDurationProfiles).map((profile) => ({
    value: String(profile.duration),
    label: isEnglish ? profile.labelEn : profile.labelZh,
    description: isEnglish ? profile.descriptionEn : profile.descriptionZh
  }));
}

type PrepareStepId = "identity" | "cv" | "job" | "profile" | "boost" | "interview";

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
    id: "profile",
    stepNumber: "04",
    title: "完善个人资料",
    description: "同步简历信息，并按需补充个人资料。"
  },
  {
    id: "boost",
    stepNumber: "05",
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

const coreFunctionLabels: Record<string, string> = {
  administration: "行政支持",
  construction: "建筑与施工",
  customer_support: "客户服务",
  customer_service: "客户服务",
  data_analytics: "数据分析",
  education: "教育",
  engineering: "工程",
  fmcg_r_and_d: "FMCG 研发",
  fmcg_r_d: "FMCG 研发",
  fmcg_rd: "FMCG 研发",
  food_science_product_development_packaging_manufacturing:
    "FMCG 研发 / 食品科学 / 产品开发 / 包装 / 制造",
  food_science: "食品科学",
  product_development: "产品开发",
  packaging: "包装",
  manufacturing: "制造",
  finance_accounting: "财务与会计",
  healthcare: "医疗健康",
  hospitality: "酒店与服务",
  human_resources: "人力资源",
  marketing: "市场营销",
  operations: "运营",
  project_management: "项目管理",
  retail: "零售",
  sales: "销售",
  software_engineering: "软件工程",
  technology: "技术"
};

const coreFunctionLabelsEn: Record<string, string> = {
  administration: "Administration",
  construction: "Construction",
  customer_support: "Customer support",
  customer_service: "Customer service",
  data_analytics: "Data analytics",
  education: "Education",
  engineering: "Engineering",
  fmcg_r_and_d: "FMCG R&D",
  fmcg_r_d: "FMCG R&D",
  fmcg_rd: "FMCG R&D",
  food_science_product_development_packaging_manufacturing:
    "FMCG R&D / Food Science / Product Development / Packaging / Manufacturing",
  food_science: "Food Science",
  product_development: "Product Development",
  packaging: "Packaging",
  manufacturing: "Manufacturing",
  finance_accounting: "Finance and accounting",
  healthcare: "Healthcare",
  hospitality: "Hospitality",
  human_resources: "Human resources",
  marketing: "Marketing",
  operations: "Operations",
  project_management: "Project management",
  retail: "Retail",
  sales: "Sales",
  software_engineering: "Software engineering",
  technology: "Technology"
};

const seniorityLabels: Record<string, string> = {
  entry: "入门岗位",
  executive: "高管岗位",
  graduate: "毕业生岗位",
  intermediate: "中级岗位",
  junior: "初级岗位",
  lead: "负责人岗位",
  manager: "管理岗位",
  mid: "中级岗位",
  senior: "高级岗位"
};

const seniorityLabelsEn: Record<string, string> = {
  entry: "Entry level",
  executive: "Executive",
  graduate: "Graduate",
  intermediate: "Intermediate",
  junior: "Junior",
  lead: "Lead",
  manager: "Manager",
  mid: "Mid-level",
  senior: "Senior"
};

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
const jobDescriptionRichTextClass =
  "mt-2 text-[12px] leading-5 text-[#526985] [&_b]:font-bold [&_em]:italic [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-5";

export function PrepareScreen({ language = "zh" }: { language?: "zh" | "en" }) {
  const { start, restore, loading, settingsReturnVersion } = useInterviewStore();
  const [userId, setUserId] = useState(getOrCreateLocalUserId);
  const [wizardStarted, setWizardStarted] = useState(false);
  const [activeStep, setActiveStep] = useState<PrepareStepId>("identity");
  const [jobs, setJobs] = useState<RecruitmentJob[]>(fallbackJobs);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [jdDraft, setJdDraft] = useState("");
  const [jdFilename, setJdFilename] = useState<string | null>(null);
  const [refreshingJobs, setRefreshingJobs] = useState(false);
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
  const [profiles, setProfiles] = useState<CandidateProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [profilePreview, setProfilePreview] = useState<CandidateProfile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [generatingProfile, setGeneratingProfile] = useState(false);
  const [previewingProfile, setPreviewingProfile] = useState(false);
  const profileRequestRef = useRef("");
  const [completionDrafts, setCompletionDrafts] = useState<Record<string, string>>({});
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [fitEvaluation, setFitEvaluation] = useState<JobFitEvaluation | null>(null);
  const [fitHistory, setFitHistory] = useState<JobFitEvaluation[]>([]);
  const [fitError, setFitError] = useState<string | null>(null);
  const [generatingFit, setGeneratingFit] = useState(false);
  const [loadingFitDetail, setLoadingFitDetail] = useState(false);
  const [applicationMaterial, setApplicationMaterial] = useState<ApplicationMaterial | null>(null);
  const [applicationHistory, setApplicationHistory] = useState<ApplicationMaterial[]>([]);
  const [applicationError, setApplicationError] = useState<string | null>(null);
  const [generatingApplication, setGeneratingApplication] = useState(false);
  const [loadingApplicationDetail, setLoadingApplicationDetail] = useState(false);
  const [materialLanguage, setMaterialLanguage] = useState<ApplicationMaterialLanguage>("en");
  const [materialStyle, setMaterialStyle] = useState<ApplicationMaterialStyle>("ats_friendly");
  const [history, setHistory] = useState<InterviewSession[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [interviewStage, setInterviewStage] = useState<InterviewStage>("general");
  const [duration, setDuration] = useState(20);

  useEffect(() => {
    if (!settingsReturnVersion) return;
    setWizardStarted(true);
    setActiveStep("boost");
  }, [settingsReturnVersion]);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === selectedJobId),
    [jobs, selectedJobId]
  );
  const selectedCv = useMemo(
    () => cvs.find((cv) => cv.id === selectedCvId) || null,
    [cvs, selectedCvId]
  );
  const selectedProfile = useMemo(
    () => profiles.find((item) => item.id === selectedProfileId) || profile,
    [profile, profiles, selectedProfileId]
  );
  const defaultJobDescription = useMemo(() => buildJobDescription(selectedJob), [selectedJob]);
  const jobDescription = jdDraft.trim() || defaultJobDescription;
  const roleTitle = selectedJob ? getJobTitle(selectedJob, language) : "";
  const level = inferLevel(roleTitle);
  const trimmedUserId = userId.trim();
  const hasUserId = Boolean(trimmedUserId);
  const hasSelectedCv = Boolean(selectedCv);
  const hasSelectedJob = Boolean(selectedJob);
  const hasJobDescription = Boolean(jobDescription.trim());
  const canOpenBoost = hasUserId && Boolean(selectedProfile) && hasSelectedJob && hasJobDescription;
  const canStartInterview = canOpenBoost;
  const hasPreparationBoost = Boolean(selectedProfile || fitEvaluation || applicationMaterial);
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
          case "profile":
            return {
              ...step,
              locked: !hasSelectedCv,
              complete: Boolean(
                selectedProfile && selectedCv && selectedProfile.source_cv_ids.includes(selectedCv.id)
              )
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
      hasSelectedJob,
      selectedProfile,
      selectedCv
    ]
  );
  const completedStepCount = stepCards.filter((step) => step.complete).length;
  const progressPercent = Math.max(
    wizardStarted ? 12 : 0,
    Math.round((completedStepCount / prepareSteps.length) * 100)
  );

  async function refreshJobs(params: ListRecruitmentJobsParams = {}) {
    setRefreshingJobs(true);
    try {
      const data = await listRecruitmentJobs(params);
      if (data.jobs.length > 0) {
        setJobs(data.jobs);
        setSelectedJobId((current) =>
          data.jobs.some((job) => job.id === current) ? current : ""
        );
      }
      setJobsError(null);
    } catch (error) {
      setJobsError(error instanceof Error ? error.message : "岗位列表加载失败");
    } finally {
      setRefreshingJobs(false);
    }
  }

  useEffect(() => {
    void refreshJobs();
  }, []);

  useEffect(() => {
    setJdDraft(defaultJobDescription);
  }, [defaultJobDescription]);

  useEffect(() => {
    if (!trimmedUserId) {
      setCvs([]);
      setHistory([]);
      setProfile(null);
      setProfiles([]);
      setSelectedProfileId("");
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
      listCandidateProfiles(trimmedUserId),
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
        const nextProfiles = profileResult.value.profiles;
        const storedDefaultProfileId = window.localStorage.getItem(
          `${defaultProfileStorageKey}:${trimmedUserId}`
        );
        const preferredProfile =
          nextProfiles.find((item) => item.id === storedDefaultProfileId) ||
          nextProfiles[0] ||
          null;
        setProfiles(nextProfiles);
        setSelectedProfileId((current) =>
          nextProfiles.some((item) => item.id === current)
            ? current
            : preferredProfile?.id || ""
        );
        setProfile((current) =>
          nextProfiles.find((item) => item.id === current?.id) || preferredProfile
        );
        setProfileError(null);
      } else {
        setProfiles([]);
        setSelectedProfileId("");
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
    if (!/\.(pdf|doc|docx|txt|md|markdown)$/i.test(file.name)) {
      throw new Error("unsupported-file-type");
    }
    const isDocumentFile = /\.(pdf|doc|docx)$/i.test(file.name);
    const extracted = isDocumentFile ? await extractCvText(file) : null;
    const content = extracted?.content || (await file.text());
    if (content.trim().length < 20) {
      throw new Error("empty-file");
    }
    setCvFilename(extracted?.source_filename || file.name);
    setCvTitle(extracted?.title || file.name.replace(/\.[^.]+$/, "") || "已上传简历");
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

  async function saveEmployerGeneratedJob(title: string, description: string) {
    const data = await createRecruitmentJob({
      title,
      job_description: description
    });
    setJobs((current) => [data.job, ...current.filter((job) => job.id !== data.job.id)]);
    setSelectedJobId(data.job.id);
    setJdDraft(buildJobDescription(data.job));
    setJdFilename(null);
    return data.job;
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

  function applyProfile(nextProfile: CandidateProfile) {
    setProfiles((current) => [
      nextProfile,
      ...current.filter((item) => item.id !== nextProfile.id)
    ]);
    setSelectedProfileId(nextProfile.id);
    setProfile(nextProfile);
  }

  function selectProfile(profileId: string) {
    const nextProfile = profiles.find((item) => item.id === profileId) || null;
    setSelectedProfileId(profileId);
    setProfile(nextProfile);
    if (trimmedUserId && nextProfile) {
      window.localStorage.setItem(`${defaultProfileStorageKey}:${trimmedUserId}`, profileId);
    }
    setCompletionDrafts({});
    setFitEvaluation((current) =>
      current && current.profile_id === profileId ? current : null
    );
    setApplicationMaterial((current) =>
      current && current.profile_id === profileId ? current : null
    );
  }

  async function generateProfileForCv(cvId: string, profileId?: string | null) {
    if (!trimmedUserId) return;
    const currentJobContext =
      selectedJob && jobDescription.trim().length >= 20
        ? {
            job_description: jobDescription,
            role_title: roleTitle,
            company_name: selectedJob.company_name || selectedJob.company?.name || null,
            level,
            job_id: selectedJob.id
          }
        : undefined;
    const requestKey = `${trimmedUserId}:${cvId}:${profileId || "new"}:${
      currentJobContext?.job_id || "no-job"
    }`;
    profileRequestRef.current = requestKey;
    setGeneratingProfile(true);
    setProfileError(null);
    try {
      const data = await generateCandidateProfileFromCv(
        trimmedUserId,
        cvId,
        profileId,
        currentJobContext
      );
      if (profileRequestRef.current !== requestKey) return;
      applyProfile(data.profile);
      setGeneratingProfile(false);
    } catch (error) {
      if (profileRequestRef.current !== requestKey) return;
      setGeneratingProfile(false);
      setProfileError(error instanceof Error ? error.message : "生成用户画像失败");
    }
  }

  function selectCv(cvId: string) {
    if (!cvId || cvId === selectedCvId) return;
    setSelectedCvId(cvId);
    setCompletionDrafts({});
    const matchingProfile = profiles.find((item) => item.source_cv_ids.includes(cvId));
    if (matchingProfile) {
      selectProfile(matchingProfile.id);
      return;
    }
    void generateProfileForCv(cvId);
  }

  function removeCvFromCurrentList(cvId: string) {
    const remainingCvs = cvs.filter((cv) => cv.id !== cvId);
    setCvs(remainingCvs);
    if (selectedCvId === cvId) {
      setSelectedCvId(remainingCvs[0]?.id || "");
    }
  }

  async function renameCv(cvId: string, title: string) {
    if (!trimmedUserId) return false;
    const nextTitle = title.trim();
    if (!nextTitle) {
      setCvError("请填写简历名称");
      return false;
    }
    setCvError(null);
    try {
      const data = await renameUserCv(trimmedUserId, cvId, nextTitle);
      setCvs((current) => [
        data.cv,
        ...current.filter((cv) => cv.id !== data.cv.id)
      ]);
      return true;
    } catch (error) {
      setCvError(error instanceof Error ? error.message : "重命名简历失败");
      return false;
    }
  }

  async function generateProfile() {
    if (!selectedCv) return;
    await generateProfileForCv(selectedCv.id);
  }

  async function updateSelectedProfileFromCv() {
    if (!selectedCv || !selectedProfile) return;
    await generateProfileForCv(selectedCv.id, selectedProfile.id);
  }

  async function previewProfileFromDraft() {
    if (cvDraft.trim().length < 20) {
      setCvError("请先填写完整的简历内容");
      return;
    }
    setPreviewingProfile(true);
    setCvError(null);
    try {
      const data = await analyzeCandidateProfile({
        cv_content: cvDraft.trim(),
        source_filename: cvFilename,
        title: cvTitle.trim() || cvFilename || "简历预览"
      });
      setProfilePreview(data.profile);
    } catch (error) {
      setCvError(error instanceof Error ? error.message : "简历画像预览失败");
    } finally {
      setPreviewingProfile(false);
    }
  }

  async function submitCompletionAnswers() {
    if (!trimmedUserId || !selectedProfile) return;
    const answers = selectedProfile.completion_questions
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
      const data = await recordCandidateProfileCompletionAnswers(
        trimmedUserId,
        answers,
        selectedProfile.id
      );
      applyProfile(data.profile);
      setCompletionDrafts({});
      setSavingCompletion(false);
    } catch (error) {
      setSavingCompletion(false);
      setProfileError(error instanceof Error ? error.message : "保存补充信息失败");
    }
  }

  async function generateFitEvaluation() {
    if (!trimmedUserId || !selectedJob || !selectedProfile) return;
    setGeneratingFit(true);
    setFitError(null);
    try {
      const data = await createJobFitEvaluation(trimmedUserId, {
        job_description: jobDescription,
        role_title: roleTitle,
        company_name: null,
        level,
        job_id: selectedJob.id,
        cv_id: selectedCv?.id,
        profile_id: selectedProfile.id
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

  async function selectFitEvaluationWithDetail(evaluation: JobFitEvaluation | null) {
    if (!evaluation || !trimmedUserId) {
      setFitEvaluation(evaluation);
      return;
    }
    setFitEvaluation(evaluation);
    setLoadingFitDetail(true);
    setFitError(null);
    try {
      const data = await getJobFitEvaluation(trimmedUserId, evaluation.id);
      setFitEvaluation(data.evaluation);
      setFitHistory((current) =>
        current.map((item) => (item.id === data.evaluation.id ? data.evaluation : item))
      );
    } catch (error) {
      setFitError(error instanceof Error ? error.message : "岗位匹配详情加载失败");
    } finally {
      setLoadingFitDetail(false);
    }
  }

  async function generateApplicationMaterial() {
    if (!trimmedUserId || !selectedCv || !selectedJob || !selectedProfile) return;
    setGeneratingApplication(true);
    setApplicationError(null);
    try {
      const data = await createApplicationMaterial(trimmedUserId, {
        job_description: jobDescription,
        role_title: roleTitle,
        company_name: null,
        job_id: selectedJob.id,
        cv_id: selectedCv.id,
        profile_id: selectedProfile.id,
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

  async function selectApplicationMaterialWithDetail(material: ApplicationMaterial | null) {
    if (!material || !trimmedUserId) {
      setApplicationMaterial(material);
      return;
    }
    setApplicationMaterial(material);
    setLoadingApplicationDetail(true);
    setApplicationError(null);
    try {
      const data = await getApplicationMaterial(trimmedUserId, material.id);
      setApplicationMaterial(data.material);
      setApplicationHistory((current) =>
        current.map((item) => (item.id === data.material.id ? data.material : item))
      );
    } catch (error) {
      setApplicationError(error instanceof Error ? error.message : "投递材料详情加载失败");
    } finally {
      setLoadingApplicationDetail(false);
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
    if (!selectedJob || !selectedProfile) return;
    const durationProfile = getInterviewDurationProfile(duration);
    const jobFitEvaluation =
      fitEvaluation?.job_id === selectedJob.id
        ? fitEvaluation
        : fitHistory.find((evaluation) => evaluation.job_id === selectedJob.id) || null;
    void start({
      user_id: trimmedUserId,
      cv_id: selectedCv?.id,
      profile_id: selectedProfile?.id,
      industry_id: selectedJob.industry_id || undefined,
      job_id: selectedJob.id,
      fit_evaluation_id: jobFitEvaluation?.id,
      job_description: jobDescription,
      candidate_resume: selectedCv?.content || buildCandidateProfileResume(selectedProfile),
      role_title: roleTitle,
      level,
      interview_stage: interviewStage,
      company_focus:
        getJobSummary(selectedJob, language) ||
        "Assess fit against the selected job description.",
      target_duration_minutes: durationProfile.duration,
      min_duration_minutes: durationProfile.minDuration,
      max_duration_minutes: durationProfile.maxDuration,
      max_questions: durationProfile.maxQuestions,
      max_followups: durationProfile.maxFollowups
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
      loadingApplicationDetail={loadingApplicationDetail}
      loadingFitDetail={loadingFitDetail}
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
      language={language}
      loading={loading}
      materialLanguage={materialLanguage}
      materialStyle={materialStyle}
      newJobDescription={newJobDescription}
      newJobTitle={newJobTitle}
      onCloseWizard={() => setWizardStarted(false)}
      onCreateJob={createJobFromForm}
      onCvDraftChange={setCvDraft}
      onCvTitleChange={setCvTitle}
      onDeleteCv={removeCvFromCurrentList}
      onDraftChange={(questionId, value) =>
        setCompletionDrafts((current) => ({ ...current, [questionId]: value }))
      }
      onDurationChange={setDuration}
      onGenerateApplicationMaterial={generateApplicationMaterial}
      onGenerateFitEvaluation={generateFitEvaluation}
      onGenerateProfile={generateProfile}
      onSelectProfile={selectProfile}
      onUpdateSelectedProfile={updateSelectedProfileFromCv}
      onJdDraftChange={setJdDraft}
      onJdUpload={handleJdUpload}
      onJobDescriptionChange={setNewJobDescription}
      onJobTitleChange={setNewJobTitle}
      onLanguageChange={setMaterialLanguage}
      onOpenWizard={openWizard}
      onProfileCompletionSubmit={submitCompletionAnswers}
      onPreviewProfile={previewProfileFromDraft}
      onRenameCv={renameCv}
      onSaveEmployerGeneratedJob={saveEmployerGeneratedJob}
      onResetCvUpload={() => {
        setCvFilename(null);
        setCvTitle("我的简历");
        setCvDraft("");
        setCvError(null);
      }}
      onRestore={restore}
      onSaveCv={saveCv}
      onRefreshJobs={refreshJobs}
      onSelectApplicationMaterial={selectApplicationMaterialWithDetail}
      onSelectCv={selectCv}
      onSelectFitEvaluation={selectFitEvaluationWithDetail}
      onSelectInterviewStage={setInterviewStage}
      onSelectJob={setSelectedJobId}
      onStartInterview={startInterview}
      onStyleChange={setMaterialStyle}
      onSubmitCvUpload={handleFileUpload}
      onUserIdChange={setUserId}
      profile={selectedProfile}
      profileError={profileError}
      profiles={profiles}
      profilePreview={profilePreview}
      progressPercent={progressPercent}
      previewingProfile={previewingProfile}
      refreshingJobs={refreshingJobs}
      restore={restore}
      roleTitle={roleTitle}
      savingCompletion={savingCompletion}
      savingCv={savingCv}
      selectedCv={selectedCv}
      selectedCvId={selectedCvId}
      selectedJob={selectedJob}
      selectedJobId={selectedJobId}
      selectedProfileId={selectedProfileId}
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

function getJobTitle(job: RecruitmentJob, language: "zh" | "en") {
  return language === "en" ? job.title_en || job.title : job.title || job.title_en || "";
}

function getJobSummary(job: RecruitmentJob, language: "zh" | "en") {
  return language === "en"
    ? job.summary_en || job.summary_cn || ""
    : job.summary_cn || job.summary_en || "";
}

function getJobResponsibilities(job: RecruitmentJob, language: "zh" | "en") {
  return language === "en"
    ? job.responsibilities_en || job.responsibilities_cn || ""
    : job.responsibilities_cn || job.responsibilities_en || "";
}

function getJobRequirements(job: RecruitmentJob, language: "zh" | "en") {
  return language === "en"
    ? job.requirements_en || job.requirements_cn || ""
    : job.requirements_cn || job.requirements_en || "";
}

function getJobSuitablePeople(job: RecruitmentJob, language: "zh" | "en") {
  return language === "en"
    ? job.suitable_people_en || job.suitable_people_cn || ""
    : job.suitable_people_cn || job.suitable_people_en || "";
}

function sanitizeJobDescriptionHtml(value?: string | null) {
  if (!value) return "";
  const hasHtmlTags = /<\/?[a-z][^>]*>/i.test(value);
  const source = hasHtmlTags
    ? value
    : value.replace(/\r?\n/g, "<br />");

  return DOMPurify.sanitize(source, {
    ALLOWED_TAGS: ["p", "br", "strong", "b", "em", "i", "ul", "ol", "li"],
    ALLOWED_ATTR: []
  });
}

type RecruitmentOptionValue =
  | RecruitmentJob["city"]
  | RecruitmentJob["industry"]
  | RecruitmentJob["job_type"]
  | RecruitmentJob["work_mode"];

function getRecruitmentOptionLabel(
  value: RecruitmentOptionValue,
  language: "zh" | "en" = "zh"
) {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  return (
    language === "en" ? value.en_name || value.name || "" : value.name || value.en_name || ""
  ).trim();
}

function localizeJobType(
  value: RecruitmentJob["job_type"] | string | null | undefined,
  language: "zh" | "en" = "zh"
) {
  const label = getRecruitmentOptionLabel(value, language);
  if (/^unspecified$|^unknown$|^not[\s_-]?specified$/i.test(label)) {
    return language === "en" ? "Not specified" : "未明确说明";
  }
  if (/full[\s_-]?time|全职/i.test(label)) return language === "en" ? "Full-time" : "全职";
  if (/part[\s_-]?time|兼职/i.test(label)) return language === "en" ? "Part-time" : "兼职";
  if (/intern|实习/i.test(label)) return language === "en" ? "Internship" : "实习";
  if (/contract|合同/i.test(label)) return language === "en" ? "Contract" : "合同工";
  if (/casual|临时/i.test(label)) return language === "en" ? "Casual" : "临时岗位";
  if (/temporary|短期/i.test(label)) return language === "en" ? "Temporary" : "短期工";
  if (/graduate|毕业/i.test(label)) return language === "en" ? "Graduate" : "毕业生岗位";
  return label;
}

function localizeWorkMode(
  value: RecruitmentJob["work_mode"],
  language: "zh" | "en" = "zh"
) {
  const label = getRecruitmentOptionLabel(value, language);
  if (/^unspecified$|^unknown$|^not[\s_-]?specified$/i.test(label)) {
    return language === "en" ? "Not specified" : "未明确说明";
  }
  if (/on[\s_-]?site|现场/i.test(label)) return language === "en" ? "On-site" : "现场办公";
  if (/remote|远程/i.test(label)) return language === "en" ? "Remote" : "远程";
  if (/hybrid|混合/i.test(label)) return language === "en" ? "Hybrid" : "混合办公";
  if (/flexible|灵活/i.test(label)) return language === "en" ? "Flexible" : "灵活安排";
  return label;
}

function localizeCountryCode(countryCode: string, language: "zh" | "en" = "zh") {
  switch (countryCode.trim().toUpperCase()) {
    case "NZ":
      return language === "en" ? "New Zealand" : "新西兰";
    case "AU":
      return language === "en" ? "Australia" : "澳大利亚";
    default:
      return countryCode.trim().toUpperCase();
  }
}

function getJobLocationLabel(job: RecruitmentJob) {
  if (!job.city) return "";
  const city =
    typeof job.city === "string"
      ? job.city.trim()
      : (job.city.en_name || job.city.name || "").trim();
  return city.split(city.includes("/") ? "/" : "·")[0]?.trim() || "";
}

function getJobCompanyName(job: RecruitmentJob, language: "zh" | "en" = "zh") {
  return (
    language === "en"
      ? job.company?.en_name || job.company?.name || job.company_name || ""
      : job.company?.name || job.company?.en_name || job.company_name || ""
  ).trim();
}

function getJobIndustryLabel(job: RecruitmentJob, language: "zh" | "en" = "zh") {
  return (
    getRecruitmentOptionLabel(job.industry, language) ||
    job.industry_name?.trim() ||
    job.industry_id?.trim() ||
    ""
  );
}

function getJobBadgeLabels(job: RecruitmentJob, language: "zh" | "en" = "zh") {
  const labels = (job.badges || [])
    .map((badge) =>
      (
        language === "en"
          ? badge.en_name || badge.name || ""
          : badge.name || badge.en_name || ""
      ).trim()
    )
    .filter(Boolean)
    .map((label) =>
      /international student|student[\s-]?friendly|留学生友好/i.test(label)
        ? language === "en"
          ? "International student friendly"
          : "留学生友好"
        : label
    );

  return Array.from(new Set(labels));
}

function isStudentFriendlyJob(job: RecruitmentJob) {
  return getJobBadgeLabels(job).some((label) => label === "留学生友好");
}

function buildTextFilterOptions(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).sort(
    (left, right) => left.localeCompare(right, "zh-CN")
  );
}

function splitEmployerInput(value: string) {
  return value
    .split(/[、,，;；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeEmployerText(value: string, fallback: string) {
  return value.trim() || fallback;
}

function inferEmployerCapabilitySet(draft: EmployerJdDraft) {
  const source = [
    draft.roleTitle,
    draft.hiringGoal,
    draft.businessContext,
    draft.keyOutcomes
  ]
    .join(" ")
    .toLowerCase();

  if (/销售|商务|渠道|客户|增长|sale|bd|channel|growth|account/.test(source)) {
    return {
      core: ["客户需求判断", "复杂沟通与推进", "商机转化", "资源协调"],
      transferable: ["从陌生行业快速理解客户决策链", "把成熟渠道打法迁移到新业务场景", "用数据复盘增长动作"],
      responsibilities: ["设计并推进目标客户或渠道拓展计划", "沉淀客户分层、线索跟进和成交复盘机制"],
      questions: ["请讲一次你从 0 到 1 打开新客户或新渠道的经历。你如何判断优先级？"],
      risks: ["只看原行业资源，忽略其学习新产品和理解新客户的能力"]
    };
  }

  if (/运营|交付|项目|供应链|流程|operation|delivery|project|supply/.test(source)) {
    return {
      core: ["流程拆解", "项目推进", "跨部门协作", "问题闭环"],
      transferable: ["把高标准执行习惯迁移到新行业", "在信息不完整时建立协作节奏", "用指标识别流程瓶颈"],
      responsibilities: ["搭建关键业务流程和协作机制", "跟踪项目节点、风险和交付质量"],
      questions: ["请描述一次你接手混乱流程并把它稳定下来的经历。你先改了什么？"],
      risks: ["过度要求行业经验，反而忽略候选人的流程化和推进能力"]
    };
  }

  if (/产品|技术|数据|系统|ai|software|data|product|tech/.test(source)) {
    return {
      core: ["需求抽象", "技术与业务翻译", "数据判断", "方案落地"],
      transferable: ["把用户问题转化为可执行需求", "在不同业务语境中识别共性问题", "用实验验证方案价值"],
      responsibilities: ["梳理业务需求并推动产品、数据或系统方案落地", "建立效果指标并持续优化关键功能或流程"],
      questions: ["请讲一个你把业务问题转成产品或数据方案的案例。你如何证明方案有效？"],
      risks: ["只筛工具栈关键词，忽略候选人是否能真正理解业务目标"]
    };
  }

  if (/管理|负责人|总监|搭建|团队|manager|lead|director|head/.test(source)) {
    return {
      core: ["目标拆解", "团队搭建", "经营判断", "组织协同"],
      transferable: ["把成熟管理方法迁移到新的组织阶段", "识别不同业务模型下的关键约束", "建立可复制的人才和流程机制"],
      responsibilities: ["制定团队目标、组织分工和阶段性里程碑", "建立招聘、培养、复盘和绩效管理机制"],
      questions: ["请讲一次你搭建或重组团队的经历。你如何设定前三个月目标？"],
      risks: ["只看头衔大小，忽略候选人是否亲自做过组织从 0 到 1"]
    };
  }

  return {
    core: ["业务理解", "学习迁移", "沟通协作", "结果交付"],
    transferable: ["快速学习新行业规则", "把过往方法论迁移到当前业务", "围绕目标主动补齐信息"],
    responsibilities: ["围绕业务目标拆解工作计划并推进落地", "与相关团队协作，持续复盘问题和改进动作"],
    questions: ["请讲一次你进入陌生领域并快速做出结果的经历。你如何学习和判断？"],
    risks: ["把行业背景当作唯一门槛，导致错过具备迁移能力的人"]
  };
}

function buildEmployerJdResult(draft: EmployerJdDraft): EmployerJdResult {
  const roleTitle = normalizeEmployerText(draft.roleTitle, "跨行业招聘岗位");
  const companyName = normalizeEmployerText(draft.companyName, "公司");
  const businessContext = normalizeEmployerText(draft.businessContext, "当前业务正在寻找新的增长或组织能力");
  const hiringGoal = normalizeEmployerText(draft.hiringGoal, "补齐关键岗位能力，并推动业务结果落地");
  const currentIndustry = normalizeEmployerText(draft.currentIndustry, "当前行业");
  const seniority = normalizeEmployerText(draft.seniority, "中高级");
  const keyOutcomes = splitEmployerInput(draft.keyOutcomes);
  const targetSources = splitEmployerInput(draft.targetSources);
  const capabilitySet = inferEmployerCapabilitySet(draft);
  const sourceText = targetSources.length ? targetSources.join("、") : "相邻行业或方法论成熟的行业";
  const outcomeList = keyOutcomes.length
    ? keyOutcomes.slice(0, 4)
    : ["完成岗位关键目标拆解", "建立可复用的工作机制", "推动阶段性业务结果"];
  const titleBase = roleTitle.replace(/负责人|经理|专家|主管|总监/g, "").trim() || roleTitle;
  const suggestedTitles = Array.from(
    new Set([
      roleTitle,
      `${titleBase}负责人`,
      `${titleBase}增长经理`,
      `${titleBase}解决方案顾问`
    ])
  ).slice(0, 4);
  const competencies = Array.from(new Set([...capabilitySet.core, "行业学习能力"])).slice(0, 5);
  const transferableAbilities = Array.from(
    new Set([
      ...capabilitySet.transferable,
      `能把 ${sourceText} 的成熟经验转化为 ${currentIndustry} 的可执行动作`
    ])
  ).slice(0, 4);
  const mustHaves = [
    `有与“${hiringGoal}”相关的真实项目或业务结果`,
    "能清楚说明过往方法如何迁移到新行业",
    ...competencies.slice(0, 3).map((item) => `具备${item}`)
  ].slice(0, 5);
  const niceToHaves = [
    `来自 ${sourceText} 背景`,
    `理解 ${currentIndustry} 的客户、渠道或业务链条`,
    "有从 0 到 1 搭建机制或进入陌生业务的经验"
  ];
  const responsibilities = [
    `结合 ${companyName} 的业务现状，拆解“${hiringGoal}”的阶段目标和行动计划`,
    ...capabilitySet.responsibilities,
    ...outcomeList.map((item) => `对“${item}”进行过程跟踪、复盘和优化`)
  ].slice(0, 6);
  const interviewQuestions = [
    ...capabilitySet.questions,
    `如果你来自 ${sourceText}，你会如何在前 30 天理解 ${currentIndustry} 的业务规则？`,
    `请举例说明你过去最能证明“${competencies[0]}”的项目。结果如何衡量？`,
    "如果入职后三个月结果不达预期，你会如何定位问题并调整计划？"
  ];
  const riskChecks = Array.from(
    new Set([
      ...capabilitySet.risks,
      "需要验证候选人是否真的愿意学习新行业，而不是只复制旧经验",
      "区分“行业知识可培养”和“岗位核心能力必须已有”"
    ])
  );
  const positioning = `${companyName} 需要一位${seniority}的 ${roleTitle}，在 ${businessContext} 的背景下，重点负责 ${hiringGoal}。这个岗位欢迎来自 ${sourceText} 的跨行业候选人，但会重点考察可迁移能力、学习速度和结果闭环能力。`;
  const fullText = [
    `职位名称：${roleTitle}`,
    `公司 / 业务背景：${businessContext}`,
    `岗位定位：${positioning}`,
    "岗位职责：",
    ...responsibilities.map((item, index) => `${index + 1}. ${item}`),
    "任职要求：",
    ...mustHaves.map((item, index) => `${index + 1}. ${item}`),
    "加分项：",
    ...niceToHaves.map((item, index) => `${index + 1}. ${item}`),
    "跨行业候选人说明：",
    `我们欢迎来自 ${sourceText} 的候选人。相比单一行业经验，我们更看重候选人是否能理解业务目标、迁移过往方法，并在新场景中快速验证和迭代。`,
    "面试重点：",
    ...interviewQuestions.map((item, index) => `${index + 1}. ${item}`)
  ].join("\n");

  return {
    title: roleTitle,
    suggestedTitles,
    positioning,
    competencies,
    transferableAbilities,
    mustHaves,
    niceToHaves,
    responsibilities,
    interviewQuestions,
    riskChecks,
    fullText
  };
}

const employerBusinessContextOptions = [
  {
    label: "传统业务转型增长",
    value: "传统业务正在做数字化、渠道或增长转型，需要引入外部成熟打法。"
  },
  {
    label: "从 0 到 1 搭建新业务",
    value: "公司正在启动新业务，需要有人从 0 到 1 搭建流程、客户和团队机制。"
  },
  {
    label: "团队执行不稳定",
    value: "现有团队已经有方向，但缺少稳定执行、过程管理和结果复盘能力。"
  },
  {
    label: "进入新市场 / 新渠道",
    value: "公司准备进入新的市场或渠道，需要候选人带来可迁移的市场进入经验。"
  },
  {
    label: "管理升级",
    value: "业务规模扩大后，原有管理方式不够系统，需要补齐组织和管理能力。"
  }
];

const employerRoleOptions = [
  "渠道增长负责人",
  "大客户销售负责人",
  "业务运营负责人",
  "项目交付经理",
  "产品 / 解决方案经理",
  "数字化转型负责人",
  "区域业务负责人",
  "团队管理负责人"
];

const employerIndustryOptions = [
  "制造业",
  "新能源",
  "教育培训",
  "跨境电商",
  "本地生活服务",
  "医疗健康",
  "连锁零售",
  "企业服务"
];

const employerSourceIndustryOptions = [
  "SaaS、咨询、工业服务",
  "快消、连锁零售、本地生活",
  "互联网运营、平台业务、跨境电商",
  "金融、支付、企业服务",
  "制造、供应链、项目交付",
  "教育、服务业、客户成功"
];

const employerHiringGoalOptions = [
  "搭建从线索获取到客户成交的流程，并形成可复制的增长打法",
  "把现有业务流程标准化，提升交付质量、响应速度和团队协作效率",
  "完成新市场进入策略，建立目标客户、渠道伙伴和阶段性增长指标",
  "把业务需求转化为产品、系统或数据方案，并推动跨部门落地",
  "搭建团队目标、分工、复盘和绩效机制，让业务从个人驱动变成组织驱动"
];

const employerOutcomeOptions = [
  "完成目标客户分层；跑通 20 个有效线索；建立渠道复盘机制",
  "梳理核心流程；明确负责人和节点；把关键指标纳入周/月度复盘",
  "完成新市场调研；确定首批渠道或客户名单；输出 90 天行动计划",
  "完成需求地图；上线或试运行关键方案；用数据验证业务效果",
  "完成团队分工；建立招聘和培养标准；形成可执行的目标管理节奏"
];

function JobFilterSelect({
  label,
  value,
  options,
  onChange,
  allLabel = "全部",
  className = ""
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  allLabel?: string;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-[11px] font-medium text-[#71819a]">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-[11px] border border-[#dce5f1] bg-white px-3 text-[13px] font-medium text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
      >
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

type AiJobHighlight = {
  label: string;
  description: string;
};

type JobFilterValues = {
  country: string;
  city: string;
  industry: string;
  jobType: string;
  workMode: string;
};

type WorkspaceTab = "jobs" | "profile" | "employerJd";

type EmployerJdDraft = {
  companyName: string;
  businessContext: string;
  roleTitle: string;
  hiringGoal: string;
  currentIndustry: string;
  targetSources: string;
  seniority: string;
  keyOutcomes: string;
};

type EmployerJdResult = {
  title: string;
  suggestedTitles: string[];
  positioning: string;
  competencies: string[];
  transferableAbilities: string[];
  mustHaves: string[];
  niceToHaves: string[];
  responsibilities: string[];
  interviewQuestions: string[];
  riskChecks: string[];
  fullText: string;
};

const emptyJobFilters: JobFilterValues = {
  country: "",
  city: "",
  industry: "",
  jobType: "",
  workMode: ""
};

function normalizeAnalysisCode(value?: string | null) {
  return (value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function localizeCoreFunction(value?: string | null, language: "zh" | "en" = "zh") {
  if (!value) return "";
  if (/^unspecified$|^unknown$|^not[\s_-]?specified$/i.test(value.trim())) {
    return language === "en" ? "Not specified" : "未明确说明";
  }
  const labels = language === "en" ? coreFunctionLabelsEn : coreFunctionLabels;
  return labels[normalizeAnalysisCode(value)] || value.trim();
}

function localizeSeniority(value?: string | null, language: "zh" | "en" = "zh") {
  if (!value) return "";
  if (/^unspecified$|^unknown$|^not[\s_-]?specified$/i.test(value.trim())) {
    return language === "en" ? "Not specified" : "未明确说明";
  }
  const labels = language === "en" ? seniorityLabelsEn : seniorityLabels;
  return labels[normalizeAnalysisCode(value)] || value.trim();
}

const jobAnalysisTextZh: Record<string, string> = {
  "welcome guests and assist with check-in and check-out": "接待宾客并协助办理入住和退房",
  "manage reservations, cancellations and booking changes": "管理预订、取消和订单变更",
  "guest welcome and reception": "宾客接待",
  "check-in and check-out assistance": "入住与退房协助",
  "reservation management": "预订管理",
  "customer service": "客户服务",
  "customer support": "客户支持",
  "communication skills": "沟通能力",
  "problem solving": "问题处理能力",
  "problem-solving": "问题处理能力",
  "administrative capability": "行政执行能力",
  "ms office suite": "Office 办公软件",
  "teamwork": "团队协作",
  "attention to detail": "细节关注",
  "relationship building": "关系维护"
};

const jobAnalysisFallbackZh: Record<
  string,
  { responsibility: string; requirements: string[]; focus: string[] }
> = {
  customer_support: {
    responsibility: "负责客户接待、咨询处理及日常服务支持",
    requirements: ["沟通表达能力", "客户服务意识", "问题处理能力"],
    focus: ["客户沟通", "服务意识", "问题处理"]
  },
  customer_service: {
    responsibility: "负责客户接待、咨询处理及日常服务支持",
    requirements: ["沟通表达能力", "客户服务意识", "问题处理能力"],
    focus: ["客户沟通", "服务意识", "问题处理"]
  },
  hospitality: {
    responsibility: "负责宾客接待、预订处理及现场服务协调",
    requirements: ["宾客沟通能力", "服务意识", "现场协调能力"],
    focus: ["宾客接待", "服务沟通", "现场应变"]
  },
  administration: {
    responsibility: "负责日常行政支持、信息整理及工作协调",
    requirements: ["行政执行能力", "沟通协调能力", "细节关注"],
    focus: ["行政协调", "执行能力", "沟通表达"]
  }
};

const defaultJobAnalysisFallbackZh = {
  responsibility: "围绕岗位职责完成日常工作，并与相关人员保持有效协作",
  requirements: ["岗位相关经验", "沟通协作能力", "执行与问题处理能力"],
  focus: ["岗位理解", "经历表达", "能力匹配"]
};

function localizeJobAnalysisText(value: string, language: "zh" | "en" = "zh") {
  const text = value.trim();
  if (!text || language === "en" || containsChineseText(text)) return text;
  return jobAnalysisTextZh[text.toLowerCase()] || "";
}

function getJobAnalysisFallback(analysis: JobDescriptionAnalysis) {
  return (
    jobAnalysisFallbackZh[normalizeAnalysisCode(analysis.core_function)] ||
    defaultJobAnalysisFallbackZh
  );
}

function isHighPriorityRequirement(priority: string) {
  return /required|must|essential|mandatory|high|核心|必需|必须/i.test(priority);
}

function buildAiJobHighlights(
  analysis: JobDescriptionAnalysis,
  language: "zh" | "en" = "zh"
): AiJobHighlight[] {
  const isEnglish = language === "en";
  const highlights: AiJobHighlight[] = [];
  const coreFunction = localizeCoreFunction(analysis.core_function, language);
  const seniority = localizeSeniority(analysis.seniority || analysis.level, language);
  const employmentType = localizeJobType(analysis.employment_type, language);
  const positioning = [coreFunction, seniority, employmentType].filter(Boolean).join(" · ");

  if (positioning) {
    highlights.push({
      label: isEnglish ? "Role profile" : "岗位定位",
      description: positioning
    });
  }

  const responsibilities = analysis.responsibilities
    .map((item) => localizeJobAnalysisText(item, language))
    .filter(Boolean)
    .slice(0, 2);
  if (!responsibilities.length && !isEnglish) {
    responsibilities.push(getJobAnalysisFallback(analysis).responsibility);
  }
  if (responsibilities.length) {
    highlights.push({
      label: isEnglish ? "Core responsibilities" : "核心职责",
      description: responsibilities.join(isEnglish ? "; " : "；")
    });
  }

  const prioritizedRequirements = [
    ...analysis.requirements.filter((item) => isHighPriorityRequirement(item.priority)),
    ...analysis.requirements.filter((item) => !isHighPriorityRequirement(item.priority))
  ];
  const requirementNames = Array.from(
    new Set(
      prioritizedRequirements
        .map((item) => localizeJobAnalysisText(item.name, language))
        .filter(Boolean)
    )
  ).slice(0, 3);
  if (!requirementNames.length && !isEnglish) {
    requirementNames.push(...getJobAnalysisFallback(analysis).requirements);
  }
  if (requirementNames.length) {
    highlights.push({
      label: isEnglish ? "Key requirements" : "关键要求",
      description: requirementNames.join(isEnglish ? ", " : "、")
    });
  }

  if (!highlights.length && analysis.compound_terms.length) {
    highlights.push({
      label: isEnglish ? "Role keywords" : "岗位关键词",
      description: analysis.compound_terms.slice(0, 4).join(isEnglish ? ", " : "、")
    });
  }

  return highlights.slice(0, 3);
}

function buildAiInterviewFocusTags(
  analysis: JobDescriptionAnalysis,
  language: "zh" | "en" = "zh"
) {
  const unsuitableForPractice =
    /work authori[sz]ation|visa|citizenship|location|country|employment type|city|title|summary|apply|工作许可|签证|公民身份|地点|城市/i;
  const requirementTerms = [
    ...analysis.requirements.filter((item) => isHighPriorityRequirement(item.priority)),
    ...analysis.requirements
  ]
    .map((item) => item.name.trim())
    .filter((name) => name && !unsuitableForPractice.test(name));
  const candidates = [...requirementTerms, ...analysis.compound_terms.map((item) => item.trim())];
  const uniqueTerms = candidates.filter(
    (term, index) =>
      term.length <= 36 &&
      candidates.findIndex((candidate) => candidate.toLowerCase() === term.toLowerCase()) ===
        index
  );

  if (language === "en") return uniqueTerms.slice(0, 3);

  const localizedTerms = uniqueTerms
    .map((term) => localizeJobAnalysisText(term, language))
    .filter(Boolean);
  return localizedTerms.length
    ? localizedTerms.slice(0, 3)
    : getJobAnalysisFallback(analysis).focus;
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
  loadingApplicationDetail: boolean;
  loadingFitDetail: boolean;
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
  language: "zh" | "en";
  loading: boolean;
  materialLanguage: ApplicationMaterialLanguage;
  materialStyle: ApplicationMaterialStyle;
  newJobDescription: string;
  newJobTitle: string;
  onCloseWizard: () => void;
  onCreateJob: () => Promise<boolean>;
  onCvDraftChange: (value: string) => void;
  onCvTitleChange: (value: string) => void;
  onDeleteCv: (cvId: string) => void;
  onDraftChange: (questionId: string, value: string) => void;
  onDurationChange: (value: number) => void;
  onGenerateApplicationMaterial: () => void;
  onGenerateFitEvaluation: () => void;
  onGenerateProfile: () => void;
  onSelectProfile: (profileId: string) => void;
  onUpdateSelectedProfile: () => void;
  onJdDraftChange: (value: string) => void;
  onJdUpload: (file: File | undefined) => Promise<void>;
  onJobDescriptionChange: (value: string) => void;
  onJobTitleChange: (value: string) => void;
  onLanguageChange: (value: ApplicationMaterialLanguage) => void;
  onOpenWizard: (stepId?: PrepareStepId) => void;
  onProfileCompletionSubmit: () => void;
  onPreviewProfile: () => Promise<void>;
  onRefreshJobs: (params?: ListRecruitmentJobsParams) => Promise<void>;
  onRenameCv: (cvId: string, title: string) => Promise<boolean>;
  onResetCvUpload: () => void;
  onRestore: (sessionId: string) => Promise<void>;
  onSaveCv: () => Promise<boolean>;
  onSaveEmployerGeneratedJob: (title: string, description: string) => Promise<RecruitmentJob>;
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
  profiles: CandidateProfile[];
  profilePreview: CandidateProfile | null;
  progressPercent: number;
  previewingProfile: boolean;
  refreshingJobs: boolean;
  restore: (sessionId: string) => Promise<void>;
  roleTitle: string;
  savingCompletion: boolean;
  savingCv: boolean;
  selectedCv: CandidateCV | null;
  selectedCvId: string;
  selectedJob: RecruitmentJob | undefined;
  selectedJobId: string;
  selectedProfileId: string;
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
  applicationError,
  applicationHistory,
  applicationMaterial,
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
  fitError,
  fitEvaluation,
  fitHistory,
  generatingApplication,
  generatingFit,
  generatingProfile,
  loadingApplicationDetail,
  loadingFitDetail,
  goToNextStep,
  goToStep,
  history,
  historyError,
  interviewStage,
  jobs,
  jobsError,
  language,
  loading,
  materialLanguage,
  materialStyle,
  newJobDescription,
  newJobTitle,
  onCloseWizard,
  onCreateJob,
  onCvDraftChange,
  onCvTitleChange,
  onDeleteCv,
  onDraftChange,
  onDurationChange,
  onGenerateApplicationMaterial,
  onGenerateFitEvaluation,
  onGenerateProfile,
  onSelectProfile,
  onUpdateSelectedProfile,
  onJobDescriptionChange,
  onJobTitleChange,
  onOpenWizard,
  onProfileCompletionSubmit,
  onPreviewProfile,
  onRefreshJobs,
  onRenameCv,
  onResetCvUpload,
  onRestore,
  onSaveCv,
  onSaveEmployerGeneratedJob,
  onSelectCv,
  onSelectApplicationMaterial,
  onSelectFitEvaluation,
  onSelectInterviewStage,
  onSelectJob,
  onStartInterview,
  onLanguageChange,
  onStyleChange,
  onSubmitCvUpload,
  onUserIdChange,
  profile,
  profileError,
  profiles,
  profilePreview,
  roleTitle,
  previewingProfile,
  refreshingJobs,
  savingCompletion,
  savingCv,
  selectedCv,
  selectedCvId,
  selectedJob,
  selectedJobId,
  selectedProfileId,
  userId,
  wizardStarted
}: PrepareWizardProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [showCustomJob, setShowCustomJob] = useState(false);
  const [isJobDescriptionExpanded, setIsJobDescriptionExpanded] = useState(false);
  const [showResumeUpload, setShowResumeUpload] = useState(false);
  const [previewCv, setPreviewCv] = useState<CandidateCV | null>(null);
  const [cvPendingRename, setCvPendingRename] = useState<CandidateCV | null>(null);
  const [cvPendingDeletion, setCvPendingDeletion] = useState<CandidateCV | null>(null);
  const [resumeInputMode, setResumeInputMode] = useState<"file" | "paste">("file");
  const [resumeUploadError, setResumeUploadError] = useState("");
  const [pendingResumeFile, setPendingResumeFile] = useState<{
    name: string;
    format: "PDF" | "Word";
    status: "extracting";
  } | null>(null);
  const [showMoreSettings, setShowMoreSettings] = useState(false);
  const [showJobFilters, setShowJobFilters] = useState(false);
  const [jobSearch, setJobSearch] = useState("");
  const [jobListFilter, setJobListFilter] = useState<"all" | "studentFriendly">("all");
  const [jobFilters, setJobFilters] = useState<JobFilterValues>(emptyJobFilters);
  const [careerStageChoice, setCareerStageChoice] = useState<
    "graduate" | "transition" | "experienced"
  >("experienced");
  const [answerModeChoice, setAnswerModeChoice] = useState<"text" | "voice">("voice");
  const [customJobFilename, setCustomJobFilename] = useState("");
  const [pendingCustomJobFile, setPendingCustomJobFile] = useState<{
    name: string;
    format: "PDF" | "Word";
  } | null>(null);
  const [customJobFileError, setCustomJobFileError] = useState("");
  const [advanceAfterCustomJob, setAdvanceAfterCustomJob] = useState(false);
  const [jobAnalysis, setJobAnalysis] = useState<JobDescriptionAnalysis | null>(null);
  const [jobAnalysisStatus, setJobAnalysisStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [jobAnalysisRefreshKey, setJobAnalysisRefreshKey] = useState(0);
  const [jobDetailId, setJobDetailId] = useState("");
  const [showInterviewSetup, setShowInterviewSetup] = useState(false);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspaceTab>("jobs");
  const isEnglish = language === "en";

  useEffect(() => {
    document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
  }, [activeStep, activeWorkspaceTab, jobDetailId, showCustomJob, showHistory, showResumeUpload]);

  useEffect(() => {
    setJobFilters(emptyJobFilters);
  }, [language]);

  useEffect(() => {
    if (!advanceAfterCustomJob || !selectedJob) return;
    setAdvanceAfterCustomJob(false);
    setShowCustomJob(false);
    goToNextStep("identity");
  }, [advanceAfterCustomJob, goToNextStep, selectedJob]);

  useEffect(() => {
    if (activeStep !== "cv" || !selectedJob) {
      setJobAnalysis(null);
      setJobAnalysisStatus("idle");
      return;
    }

    let cancelled = false;
    const job = selectedJob;
    const jobDescription = buildJobDescription(job);

    async function loadJobAnalysis() {
      setJobAnalysis(null);
      setJobAnalysisStatus("loading");

      try {
        try {
          const cached = await getJobDescriptionProfile(job.id);
          if (!cancelled) {
            setJobAnalysis(cached.profile.analysis);
            setJobAnalysisStatus("ready");
          }
          return;
        } catch {
          // A missing saved profile is expected for jobs that have not been analyzed yet.
        }

        const result = await analyzeJobDescription({
          job_description: jobDescription,
          role_title: getJobTitle(job, "en"),
          company_name: getJobCompanyName(job, "en") || null,
          level: inferLevel(getJobTitle(job, "en")),
          job_id: job.id,
          persist: true,
          force_refresh: false
        });

        if (!cancelled) {
          setJobAnalysis(result.analysis);
          setJobAnalysisStatus("ready");
        }
      } catch {
        if (!cancelled) {
          setJobAnalysisStatus("error");
        }
      }
    }

    void loadJobAnalysis();
    return () => {
      cancelled = true;
    };
  }, [activeStep, jobAnalysisRefreshKey, selectedJob]);

  async function handleCustomJobUpload(file: File | undefined) {
    if (!file) return;

    if (/\.pdf$/i.test(file.name) || /\.docx?$/i.test(file.name)) {
      setCustomJobFilename(file.name);
      setPendingCustomJobFile({
        name: file.name,
        format: /\.pdf$/i.test(file.name) ? "PDF" : "Word"
      });
      setCustomJobFileError("");
      if (!newJobTitle.trim()) {
        onJobTitleChange(file.name.replace(/\.[^.]+$/, ""));
      }
      return;
    }

    if (!/\.(txt|md)$/i.test(file.name)) {
      setCustomJobFileError("暂不支持该文件格式，请上传 PDF、Word、TXT 或 MD 文件。");
      return;
    }

    try {
      const content = await file.text();
      if (!content.trim()) {
        setCustomJobFileError("文件内容为空，请选择其他文件。");
        return;
      }
      if (content.length > 5000) {
        setCustomJobFileError("岗位描述超过 5000 字，请精简内容后重新上传。");
        return;
      }
      setCustomJobFilename(file.name);
      setPendingCustomJobFile(null);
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
    setPendingResumeFile(null);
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

    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    if (["pdf", "doc", "docx"].includes(extension)) {
      onResetCvUpload();
      onCvTitleChange(file.name.replace(/\.[^.]+$/, "") || "已上传简历");
      setPendingResumeFile({
        name: file.name,
        format: extension === "pdf" ? "PDF" : "Word",
        status: "extracting"
      });
      try {
        const extracted = await extractCvText(file);
        onCvTitleChange(extracted.title || file.name.replace(/\.[^.]+$/, "") || "已上传简历");
        onCvDraftChange(extracted.content);
        setPendingResumeFile(null);
      } catch (error) {
        setPendingResumeFile(null);
        setResumeUploadError(
          error instanceof Error
            ? error.message
            : "暂时无法解析这份 PDF/Word 简历，请尝试转换为 TXT 后上传。"
        );
      }
      return;
    }

    setPendingResumeFile(null);
    try {
      await onSubmitCvUpload(file);
    } catch (error) {
      setResumeUploadError(
        error instanceof Error && error.message === "unsupported-file-type"
          ? "暂不支持该文件格式，请选择 PDF、Word、TXT 或 Markdown 文件。"
          : "暂时无法读取这份简历，请检查文件内容后重试。"
      );
    }
  }

  async function saveAndUseResume() {
    if (!cvTitle.trim()) {
      setResumeUploadError("请填写简历名称。");
      return;
    }
    if (pendingResumeFile) {
      setResumeUploadError("文件正在解析，请稍候。");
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
  const countryOptions = buildTextFilterOptions(jobs.map((job) => job.country_code));
  const cityOptions = buildTextFilterOptions(
    jobs
      .filter((job) => !jobFilters.country || job.country_code === jobFilters.country)
      .map(getJobLocationLabel)
  );
  const industryOptions = buildTextFilterOptions(
    jobs.map((job) => getJobIndustryLabel(job, language))
  );
  const jobTypeOptions = buildTextFilterOptions(
    jobs.map((job) => localizeJobType(job.job_type, language))
  );
  const workModeOptions = buildTextFilterOptions(
    jobs.map((job) => localizeWorkMode(job.work_mode, language))
  );
  const activeJobFilterCount = Object.values(jobFilters).filter(Boolean).length;
  const serverJobFilterParams = useMemo<ListRecruitmentJobsParams>(() => {
    const cityJob = jobs.find((job) => getJobLocationLabel(job) === jobFilters.city);
    const industryJob = jobs.find(
      (job) => getJobIndustryLabel(job, language) === jobFilters.industry
    );
    const jobTypeJob = jobs.find(
      (job) => localizeJobType(job.job_type, language) === jobFilters.jobType
    );
    const workModeJob = jobs.find(
      (job) => localizeWorkMode(job.work_mode, language) === jobFilters.workMode
    );
    return {
      country_code: jobFilters.country || undefined,
      city_id: cityJob?.city_id || undefined,
      industry_id: industryJob?.industry_id || undefined,
      job_type_id: jobTypeJob?.job_type_id || undefined,
      work_mode_id: workModeJob?.work_mode_id || undefined,
      limit: 200
    };
  }, [jobFilters, jobs, language]);
  const filteredGexJobs = jobs.filter((job) => {
    if (jobListFilter === "studentFriendly" && !isStudentFriendlyJob(job)) return false;
    if (jobFilters.country && job.country_code !== jobFilters.country) return false;
    if (jobFilters.city && getJobLocationLabel(job) !== jobFilters.city) return false;
    if (jobFilters.industry && getJobIndustryLabel(job, language) !== jobFilters.industry) {
      return false;
    }
    if (
      jobFilters.jobType &&
      localizeJobType(job.job_type, language) !== jobFilters.jobType
    ) {
      return false;
    }
    if (
      jobFilters.workMode &&
      localizeWorkMode(job.work_mode, language) !== jobFilters.workMode
    ) {
      return false;
    }
    const matchesSearch =
      !normalizedJobSearch ||
      [
        job.title,
        job.title_en,
        job.country_code,
        getJobCompanyName(job, language),
        getJobLocationLabel(job),
        getJobIndustryLabel(job, language),
        getJobBadgeLabels(job, language).join(" "),
        (job.tags || [])
          .map((tag) => getRecruitmentOptionLabel(tag, language))
          .join(" "),
        job.summary_cn,
        job.summary_en,
        job.responsibilities_cn,
        job.responsibilities_en,
        job.requirements_cn,
        job.requirements_en
      ].some((value) => value?.toLowerCase().includes(normalizedJobSearch));
    return matchesSearch;
  });
  const selectedJobCompany = selectedJob
    ? getJobCompanyName(selectedJob, language) || jobAnalysis?.company_name || ""
    : "";
  const selectedJobLocation = selectedJob ? getJobLocationLabel(selectedJob) : "";
  const selectedJobType = selectedJob
    ? localizeJobType(selectedJob.job_type, language) ||
      localizeJobType(jobAnalysis?.employment_type, language)
    : "";
  const selectedJobWorkMode = selectedJob
    ? localizeWorkMode(selectedJob.work_mode, language)
    : "";
  const selectedJobBadges = selectedJob ? getJobBadgeLabels(selectedJob, language) : [];
  const aiJobHighlights = jobAnalysis ? buildAiJobHighlights(jobAnalysis, language) : [];
  const aiInterviewFocusTags = jobAnalysis
    ? buildAiInterviewFocusTags(jobAnalysis, language)
    : [];
  const selectedJobResponsibilitiesHtml = selectedJob
    ? sanitizeJobDescriptionHtml(getJobResponsibilities(selectedJob, language))
    : "";
  const selectedJobRequirementsHtml = selectedJob
    ? sanitizeJobDescriptionHtml(getJobRequirements(selectedJob, language))
    : "";
  const selectedJobAudienceHtml = selectedJob
    ? sanitizeJobDescriptionHtml(getJobSuitablePeople(selectedJob, language))
    : "";
  const selectedJobSummaryHtml = selectedJob
    ? sanitizeJobDescriptionHtml(getJobSummary(selectedJob, language))
    : "";
  const selectedJobFitHistory = selectedJob
    ? fitHistory.filter((evaluation) => evaluation.job_id === selectedJob.id)
    : [];
  const currentJobFitEvaluation =
    selectedJob && fitEvaluation?.job_id === selectedJob.id
      ? fitEvaluation
      : selectedJobFitHistory[0] || null;
  const selectedJobInterviewHistory = selectedJob
    ? history.filter((session) => session.material?.job_id === selectedJob.id)
    : [];

  function openJobDetail(jobId: string) {
    onSelectJob(jobId);
    setJobDetailId(jobId);
    setShowInterviewSetup(false);
  }

  function closeJobDetail() {
    setJobDetailId("");
    setShowInterviewSetup(false);
  }

  if (jobDetailId && selectedJob) {
    return (
      <section className="safe-bottom flex min-h-full flex-col bg-white px-4 pb-24 pt-4">
        <PageHeading
          title={roleTitle || (isEnglish ? "Role details" : "岗位详情")}
          description={
            isEnglish
              ? "Review the JD, evaluate fit, then start a mock interview after the match is ready."
              : "先查看 JD，再评估匹配度；匹配完成后才可以进入模拟面试。"
          }
          onBack={closeJobDetail}
        />

        <article className="mt-5 rounded-[16px] border border-[#dce4ef] bg-white p-4 shadow-soft">
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[12px] bg-[#eef6ff] text-brand">
              <BriefcaseBusiness size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[17px] font-bold leading-6 text-ink">{roleTitle}</h2>
              {selectedJobCompany ? (
                <p className="mt-1 text-[13px] text-[#71819a]">{selectedJobCompany}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2 text-[12px] text-[#60718a]">
                {selectedJobLocation ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={14} />
                    {selectedJobLocation}
                  </span>
                ) : null}
                {selectedJobType ? (
                  <span className="inline-flex items-center gap-1">
                    <BriefcaseBusiness size={14} />
                    {selectedJobType}
                  </span>
                ) : null}
                {selectedJobWorkMode ? (
                  <span className="inline-flex items-center gap-1">
                    <Monitor size={14} />
                    {selectedJobWorkMode}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {selectedJobBadges.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedJobBadges.map((badge) => (
                <span
                  key={badge}
                  className="rounded-md bg-[#eef6ff] px-2 py-1 text-[11px] font-semibold text-brand"
                >
                  {badge}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-5 divide-y divide-[#e5ebf4] rounded-[14px] border border-[#e5ebf4] bg-[#fbfcfe] px-4">
            {selectedJobSummaryHtml ? (
              <section className="py-4">
                <h3 className="text-[13px] font-bold text-ink">
                  {isEnglish ? "Overview" : "岗位概述"}
                </h3>
                <div
                  className={jobDescriptionRichTextClass}
                  dangerouslySetInnerHTML={{ __html: selectedJobSummaryHtml }}
                />
              </section>
            ) : null}
            {selectedJobResponsibilitiesHtml ? (
              <section className="py-4">
                <h3 className="text-[13px] font-bold text-ink">
                  {isEnglish ? "Responsibilities" : "岗位职责"}
                </h3>
                <div
                  className={jobDescriptionRichTextClass}
                  dangerouslySetInnerHTML={{ __html: selectedJobResponsibilitiesHtml }}
                />
              </section>
            ) : null}
            {selectedJobRequirementsHtml ? (
              <section className="py-4">
                <h3 className="text-[13px] font-bold text-ink">
                  {isEnglish ? "Requirements" : "岗位要求"}
                </h3>
                <div
                  className={jobDescriptionRichTextClass}
                  dangerouslySetInnerHTML={{ __html: selectedJobRequirementsHtml }}
                />
              </section>
            ) : null}
            {selectedJobAudienceHtml ? (
              <section className="py-4">
                <h3 className="text-[13px] font-bold text-ink">
                  {isEnglish ? "Who it suits" : "适合人群"}
                </h3>
                <div
                  className={jobDescriptionRichTextClass}
                  dangerouslySetInnerHTML={{ __html: selectedJobAudienceHtml }}
                />
              </section>
            ) : null}
          </div>
        </article>

        <section className={`${surfaceCardClass} mt-4`}>
          <SectionTitle
            icon={<UserRound size={18} />}
            title={isEnglish ? "Profile for this role" : "本岗位使用的 Profile"}
            description={
              isEnglish
                ? "Choose the profile used to evaluate this JD and generate the mock interview."
                : "选择用于评估这个 JD、并生成本岗位模拟面试的 profile。"
            }
          />
          <CompactProfilePicker
            profiles={profiles}
            selectedProfileId={selectedProfileId}
            language={language}
            onSelectProfile={onSelectProfile}
          />
        </section>

        <section className={`${surfaceCardClass} mt-4`}>
          <SectionTitle
            icon={<Gauge size={18} />}
            title={isEnglish ? "Fit evaluation" : "匹配度评估"}
            description={
              profile
                ? isEnglish
                  ? "Generate or view fit records for this role."
                  : "生成或查看这个岗位下的匹配记录。"
                : isEnglish
                  ? "Select or create a profile before evaluating fit."
                  : "请先选择或创建 profile，再评估匹配度。"
            }
          />
          <div className="mt-4">
            <FitEvaluationPanel
              evaluation={currentJobFitEvaluation}
              history={selectedJobFitHistory}
              profile={profile}
              generating={generatingFit}
              loadingDetail={loadingFitDetail}
              error={fitError}
              onGenerate={() => void onGenerateFitEvaluation()}
              onSelect={(evaluation) => onSelectFitEvaluation(evaluation)}
            />
          </div>
        </section>

        {currentJobFitEvaluation ? (
          <section className={`${surfaceCardClass} mt-4`}>
            <SectionTitle
              icon={<CirclePlay size={18} />}
              title={isEnglish ? "Mock interview" : "模拟面试"}
              description={
                isEnglish
                  ? "Choose the requirements for this practice, then start."
                  : "只需要简单选择本次面试要求，然后进入模拟面试。"
              }
            />

            {!showInterviewSetup ? (
              <button
                type="button"
                onClick={() => setShowInterviewSetup(true)}
                className={`${primaryButtonClass} mt-4 flex h-12 w-full items-center justify-center gap-2 px-4`}
              >
                <CirclePlay size={18} />
                {isEnglish ? "Set up mock interview" : "选择要求并开始模拟面试"}
              </button>
            ) : (
              <div className="mt-4 space-y-4">
                <SettingChoiceCard
                  icon={<UsersRound size={18} />}
                  label={isEnglish ? "Interview round" : "面试轮次"}
                  value={interviewStage}
                  options={stageOptions.map((option) => ({
                    value: option.value,
                    label: option.label,
                    description: option.value === "general" ? "推荐" : undefined
                  }))}
                  onChange={(value) => onSelectInterviewStage(value as InterviewStage)}
                />
                <SettingChoiceCard
                  icon={<Clock3 size={18} />}
                  label={isEnglish ? "Duration" : "面试时长"}
                  value={String(duration)}
                  options={getDurationOptions(isEnglish)}
                  columns={3}
                  onChange={(value) => onDurationChange(Number(value))}
                />
                <button
                  type="button"
                  disabled={!canStartInterview || loading}
                  onClick={onStartInterview}
                  className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-4`}
                >
                  <CirclePlay size={18} />
                  {loading ? "正在生成面试问题..." : "开始模拟面试"}
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="mt-4 rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] px-4 py-3 text-[13px] leading-6 text-[#60718a]">
            {isEnglish
              ? "Mock interview will appear after fit evaluation is completed."
              : "完成匹配度评估后，这里才会出现模拟面试入口。"}
          </section>
        )}

        <section className={`${surfaceCardClass} mt-4`}>
          <SectionTitle
            icon={<History size={18} />}
            title={isEnglish ? "Role history" : "这个岗位的历史记录"}
            description={
              isEnglish
                ? "Fit records and mock interview sessions for this role."
                : "这里展示该岗位下的评估记录和模拟面试历史。"
            }
          />
          <HistoryLists
            fitHistory={selectedJobFitHistory}
            interviewHistory={selectedJobInterviewHistory}
            loading={loading}
            onSelectFit={(evaluation) => onSelectFitEvaluation(evaluation)}
            onRestore={(sessionId) => void onRestore(sessionId)}
          />
        </section>
      </section>
    );
  }

  return (
    <section className="safe-bottom flex min-h-full flex-col bg-[#f6f8fc] px-4 pb-24 pt-4">
      <header className="relative flex min-h-11 items-center justify-center">
        <button
          type="button"
          onClick={() => window.history.back()}
          aria-label={isEnglish ? "Back" : "返回"}
          className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[17px] font-semibold text-ink">
          {isEnglish ? "AI Interview Workspace" : "AI 面试工作台"}
        </h1>
      </header>

      {activeWorkspaceTab === "profile" ? (
        <>
      <section className={`${surfaceCardClass} mt-4`}>
        <SectionTitle
          icon={<UserRound size={18} />}
          title={isEnglish ? "Candidate" : "个人信息"}
          description={
            isEnglish
              ? "Enter a user ID to load resumes, profiles, evaluations and interview history."
              : "输入用户 ID 后，读取该用户的简历、profile、评估记录和面试历史。"
          }
        />

        <label className="mt-4 block">
          <span className="text-xs font-semibold text-[#60718a]">
            {isEnglish ? "User ID" : "用户 ID"}
          </span>
          <input
            value={userId}
            onChange={(event) => onUserIdChange(event.target.value)}
            placeholder={isEnglish ? "For example: user_001" : "例如：user_001"}
            className={`${fieldClass} mt-2`}
          />
        </label>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <MiniStat label="CV" value={cvs.length} />
          <MiniStat label="Profile" value={profiles.length} />
          <MiniStat label={isEnglish ? "Interviews" : "面试"} value={history.length} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setShowResumeUpload((visible) => !visible)}
            className={`${secondaryButtonClass} flex h-11 items-center justify-center gap-2 px-3`}
          >
            <Upload size={16} />
            {isEnglish ? "Upload CV" : "上传 CV"}
          </button>
          <button
            type="button"
            disabled={!selectedCv || generatingProfile}
            onClick={() => void onGenerateProfile()}
            className={`${outlineActionClass} flex h-11 items-center justify-center gap-2 px-3`}
          >
            <Sparkles size={16} />
            {generatingProfile ? "生成中..." : isEnglish ? "Generate profile" : "生成 profile"}
          </button>
        </div>

        {showResumeUpload ? (
          <div className="mt-4 rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-3">
            <div className="grid grid-cols-2 rounded-[12px] bg-[#eaf0f8] p-1">
              {[
                { value: "file" as const, label: "选择文件", icon: <Upload size={16} /> },
                { value: "paste" as const, label: "粘贴文字", icon: <Clipboard size={16} /> }
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => changeResumeInputMode(option.value)}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-[9px] text-[13px] font-semibold ${
                    resumeInputMode === option.value ? "bg-white text-brand shadow-soft" : "text-[#64748b]"
                  }`}
                >
                  {option.icon}
                  {option.label}
                </button>
              ))}
            </div>
            <input
              value={cvTitle}
              onChange={(event) => {
                onCvTitleChange(event.target.value);
                setResumeUploadError("");
              }}
              placeholder="简历名称"
              className={`${fieldClass} mt-3`}
            />
            {resumeInputMode === "file" ? (
              <label className="mt-3 grid min-h-28 cursor-pointer place-items-center rounded-[12px] border border-dashed border-[#b9cce8] bg-white px-4 py-5 text-center">
                <Upload className="text-brand" size={22} />
                <span className="mt-2 text-sm font-semibold text-ink">
                  {cvFilename || pendingResumeFile?.name || "选择 CV 文件"}
                </span>
                <span className="mt-1 text-xs text-muted">支持 PDF、Word、TXT、Markdown 格式</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.md,.markdown,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    void handleResumeFile(file);
                  }}
                />
              </label>
            ) : (
              <textarea
                value={cvDraft}
                onChange={(event) => {
                  onCvDraftChange(event.target.value);
                  setResumeUploadError("");
                }}
                rows={8}
                placeholder="粘贴 CV 文本"
                className={`${textAreaClass} mt-3 min-h-44`}
              />
            )}
            {resumeUploadError || cvError ? (
              <p className="mt-2 text-xs leading-5 text-[#c53d52]">
                {resumeUploadError || cvError}
              </p>
            ) : null}
            <button
              type="button"
              disabled={
                savingCv ||
                Boolean(pendingResumeFile) ||
                !cvTitle.trim() ||
                cvDraft.trim().length < 20
              }
              onClick={() => void saveAndUseResume()}
              className={`${primaryButtonClass} mt-3 h-11 w-full px-4`}
            >
              {savingCv ? "正在保存..." : "保存并设为当前 CV"}
            </button>
          </div>
        ) : null}

        {cvs.length ? (
          <div className="mt-4">
            <p className="text-sm font-semibold text-ink">CV 管理</p>
            <div className="mt-2 space-y-2">
              {cvs.slice(0, 4).map((cv) => (
                <article
                  key={cv.id}
                  className={`rounded-[12px] border px-3 py-3 ${
                    cv.id === selectedCvId ? "border-brand bg-[#eef6ff]" : "border-[#dce5f1] bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCv(cv.id)}
                    className="flex w-full items-start justify-between gap-3 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{cv.title}</span>
                      <span className="mt-1 block truncate text-xs text-muted">
                        {cv.source_filename || "文本 CV"} · {formatDate(cv.updated_at)}
                      </span>
                    </span>
                    <CheckCircle2
                      className={cv.id === selectedCvId ? "text-brand" : "text-slate-300"}
                      size={18}
                    />
                  </button>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCv(cv)}
                      className={`${outlineActionClass} h-9 px-3`}
                    >
                      查看
                    </button>
                    <button
                      type="button"
                      onClick={() => setCvPendingRename(cv)}
                      className={`${outlineActionClass} h-9 px-3`}
                    >
                      重命名
                    </button>
                    <button
                      type="button"
                      onClick={() => setCvPendingDeletion(cv)}
                      className="h-9 rounded-lg text-sm font-semibold text-[#c94b5d]"
                    >
                      删除
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-4">
          <ProfileSelectorCard
            profiles={profiles}
            selectedProfileId={selectedProfileId}
            selectedCv={selectedCv}
            generating={generatingProfile}
            language={language}
            onSelectProfile={onSelectProfile}
            onGenerateProfile={onGenerateProfile}
            onUpdateSelectedProfile={onUpdateSelectedProfile}
          />
        </div>
        <div className="mt-3">
          <MobileProfileCard
            profile={profile}
            selectedCv={selectedCv}
            language={language}
            generating={generatingProfile}
            error={profileError}
            completionDrafts={completionDrafts}
            onDraftChange={onDraftChange}
            onSubmitCompletion={onProfileCompletionSubmit}
            savingCompletion={savingCompletion}
          />
        </div>
      </section>

      <section className={`${surfaceCardClass} mt-4`}>
        <SectionTitle
          icon={<History size={18} />}
          title={isEnglish ? "My records" : "我的记录"}
          description={
            isEnglish
              ? "Evaluation records and mock interview history also appear here."
              : "评估记录和模拟面试历史会同时出现在个人信息区。"
          }
        />
        <HistoryLists
          fitHistory={fitHistory}
          interviewHistory={history}
          loading={loading}
          onSelectFit={(evaluation) => onSelectFitEvaluation(evaluation)}
          onRestore={(sessionId) => void onRestore(sessionId)}
        />
      </section>
        </>
      ) : activeWorkspaceTab === "employerJd" ? (
        <EmployerJdBuilder
          language={language}
          onSaveGeneratedJob={onSaveEmployerGeneratedJob}
          onOpenJobs={() => setActiveWorkspaceTab("jobs")}
        />
      ) : (
        <>

      <section className={`${surfaceCardClass} mt-4`}>
        <div className="flex items-center justify-between gap-3">
          <SectionTitle
            icon={<BriefcaseBusiness size={18} />}
            title={isEnglish ? "Jobs" : "工作列表"}
            description={
              isEnglish
                ? "Open a role to read the JD and evaluate fit."
                : "点击岗位进入详情页，查看 JD 并评估匹配度。"
            }
          />
          <button
            type="button"
            disabled={refreshingJobs}
            onClick={() => void onRefreshJobs()}
            aria-label={isEnglish ? "Refresh jobs" : "刷新岗位"}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-[#dce5f1] bg-white text-brand"
          >
            <RefreshCw size={17} className={refreshingJobs ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="relative mt-4">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#71819a]"
            size={18}
          />
          <input
            type="search"
            value={jobSearch}
            onChange={(event) => setJobSearch(event.target.value)}
            placeholder={isEnglish ? "Search jobs" : "搜索岗位"}
            className="h-11 w-full rounded-[12px] border border-[#d7e1ee] bg-white pl-10 pr-3 text-[13px] outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-[14px] border border-[#e0e8f3] bg-white p-2 shadow-soft">
          <button
            type="button"
            onClick={() => setJobListFilter("all")}
            className={`flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] font-semibold transition ${
              jobListFilter === "all"
                ? "bg-[#eaf2ff] text-brand"
                : "text-[#5f6f87] hover:bg-[#f5f7fa]"
            }`}
          >
            <BriefcaseBusiness size={17} />
            {isEnglish ? "All roles" : "全部岗位"}
          </button>
          <button
            type="button"
            onClick={() => setJobListFilter("studentFriendly")}
            className={`flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] font-semibold transition ${
              jobListFilter === "studentFriendly"
                ? "bg-[#eaf2ff] text-brand"
                : "text-[#5f6f87] hover:bg-[#f5f7fa]"
            }`}
          >
            <GraduationCap size={17} />
            {isEnglish ? "Student friendly" : "留学生友好"}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomJob((visible) => !visible)}
          className={`${secondaryButtonClass} mt-3 flex h-11 w-full items-center justify-center gap-2 px-4`}
        >
          <Plus size={16} />
          {isEnglish ? "Add custom job" : "添加自己的岗位"}
        </button>

        {showCustomJob ? (
          <div className="mt-3 rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-3">
            <input
              value={newJobTitle}
              onChange={(event) => onJobTitleChange(event.target.value)}
              placeholder="岗位名称"
              className={fieldClass}
            />
            <textarea
              value={newJobDescription}
              onChange={(event) => onJobDescriptionChange(event.target.value)}
              rows={6}
              placeholder="粘贴完整 JD"
              className={`${textAreaClass} mt-3`}
            />
            {createJobError ? (
              <p className="mt-2 text-xs leading-5 text-[#c53d52]">{createJobError}</p>
            ) : null}
            <button
              type="button"
              disabled={creatingJob || !newJobTitle.trim() || newJobDescription.trim().length < 20}
              onClick={() => void onCreateJob().then((created) => created && setShowCustomJob(false))}
              className={`${primaryButtonClass} mt-3 h-11 w-full px-4`}
            >
              {creatingJob ? "创建中..." : "创建并加入岗位列表"}
            </button>
          </div>
        ) : null}

        <div className="mt-4 space-y-3">
          {filteredGexJobs.map((job) => {
            const companyName = getJobCompanyName(job, language);
            const jobFit = fitHistory.find((evaluation) => evaluation.job_id === job.id);
            const jobInterviewCount = history.filter(
              (session) => session.material?.job_id === job.id
            ).length;
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => openJobDetail(job.id)}
                className="w-full rounded-[14px] border border-[#dce4ef] bg-white p-4 text-left shadow-soft transition active:scale-[0.99] hover:border-brand/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold leading-6 text-ink">
                      {getJobTitle(job, language)}
                    </span>
                    {companyName ? (
                      <span className="mt-1 block text-[13px] text-[#71819a]">{companyName}</span>
                    ) : null}
                  </span>
                  {jobFit ? (
                    <span className="shrink-0 rounded-full bg-[#eef6ff] px-2 py-1 text-[11px] font-semibold text-brand">
                      {Math.round(jobFit.overall_score)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-[#60718a]">
                  <span className="rounded-md bg-[#f2f5f9] px-2 py-1">
                    {jobFit ? "已评估" : "待评估"}
                  </span>
                  <span className="rounded-md bg-[#f2f5f9] px-2 py-1">
                    面试记录 {jobInterviewCount}
                  </span>
                  {getJobLocationLabel(job) ? (
                    <span className="rounded-md bg-[#f2f5f9] px-2 py-1">
                      {getJobLocationLabel(job)}
                    </span>
                  ) : null}
                </div>
                {getJobSummary(job, language) ? (
                  <span className="mt-3 line-clamp-2 block text-[13px] leading-5 text-[#5f7088]">
                    {getJobSummary(job, language)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {jobsError ? (
          <p className="mt-3 rounded-[12px] bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
            岗位列表暂时无法更新，当前显示可用备用数据。
          </p>
        ) : null}
      </section>
        </>
      )}

      <nav className="safe-bottom sticky bottom-0 z-40 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-2 backdrop-blur">
        <div className="grid grid-cols-3 gap-1 rounded-[14px] bg-[#eef3f8] p-1">
          <button
            type="button"
            aria-pressed={activeWorkspaceTab === "jobs"}
            onClick={() => setActiveWorkspaceTab("jobs")}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-[11px] text-[12px] font-semibold transition ${
              activeWorkspaceTab === "jobs"
                ? "bg-white text-brand shadow-soft"
                : "text-[#60718a]"
            }`}
          >
            <BriefcaseBusiness size={16} />
            {isEnglish ? "Jobs" : "岗位"}
          </button>
          <button
            type="button"
            aria-pressed={activeWorkspaceTab === "employerJd"}
            onClick={() => setActiveWorkspaceTab("employerJd")}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-[11px] text-[12px] font-semibold transition ${
              activeWorkspaceTab === "employerJd"
                ? "bg-white text-brand shadow-soft"
                : "text-[#60718a]"
            }`}
          >
            <FileText size={16} />
            {isEnglish ? "JD" : "写 JD"}
          </button>
          <button
            type="button"
            aria-pressed={activeWorkspaceTab === "profile"}
            onClick={() => setActiveWorkspaceTab("profile")}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-[11px] text-[12px] font-semibold transition ${
              activeWorkspaceTab === "profile"
                ? "bg-white text-brand shadow-soft"
                : "text-[#60718a]"
            }`}
          >
            <UserRound size={16} />
            {isEnglish ? "Profile" : "个人"}
          </button>
        </div>
      </nav>

      {previewCv ? (
        <ResumePreviewSheet
          cv={previewCv}
          isSelected={previewCv.id === selectedCvId}
          language={language}
          onClose={() => setPreviewCv(null)}
        />
      ) : null}
      {cvPendingRename ? (
        <RenameResumeSheet
          cv={cvPendingRename}
          language={language}
          onCancel={() => setCvPendingRename(null)}
          onConfirm={async (title) => {
            const renamed = await onRenameCv(cvPendingRename.id, title);
            if (renamed) setCvPendingRename(null);
            return renamed;
          }}
        />
      ) : null}
      {cvPendingDeletion ? (
        <DeleteResumeConfirmation
          cv={cvPendingDeletion}
          language={language}
          onCancel={() => setCvPendingDeletion(null)}
          onConfirm={() => {
            onDeleteCv(cvPendingDeletion.id);
            setCvPendingDeletion(null);
          }}
        />
      ) : null}
    </section>
  );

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
      <section className="safe-bottom flex min-h-[100dvh] flex-col bg-white px-5 pb-5 pt-3 md:min-h-full">
        <header className="relative flex h-11 shrink-0 items-center justify-center">
          <button
            type="button"
            onClick={() => window.history.back()}
            aria-label={isEnglish ? "Back" : "返回"}
            className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[17px] font-semibold text-ink">
            {isEnglish ? "AI Mock Interview" : "AI 模拟面试"}
          </h1>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            aria-label={isEnglish ? "View interview history" : "查看面试记录"}
            className="absolute right-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
          >
            <History size={20} />
          </button>
        </header>

        <main className="pt-3">
          <section
            className="relative min-h-[282px] overflow-hidden rounded-[24px] bg-brand bg-cover bg-center px-5 py-6 text-white shadow-[0_18px_38px_rgba(54,120,255,0.24)]"
            style={{ backgroundImage: `url(${interviewHeroBackground})` }}
          >
            <span className="absolute inset-0 bg-[#174fd2]/20" />
            <span className="relative z-10 inline-flex rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold tracking-wide text-white">
              {isEnglish ? "Before the interview" : "面试前，先过一遍"}
            </span>
            <h2 className="relative z-10 mt-5 max-w-[310px] text-[22px] font-bold leading-[1.4] tracking-[-0.025em]">
              {isEnglish
                ? "Practice for your role and resume before the real interview"
                : "针对你的岗位和简历，提前把面试过一遍"}
            </h2>
            <p className="relative z-10 mt-3 max-w-[280px] text-[13px] leading-6 text-white/90">
              {isEnglish
                ? "Questions are based on your selected job description and resume. The AI follows up on your answers, then highlights what worked and what to improve."
                : "结合你选的岗位 JD 和简历来出题，答完继续追问。最后指出你回答里的亮点和改进空间。"}
            </p>
          </section>

          <section className="relative z-10 -mt-4 rounded-t-[24px] bg-white px-1 pt-2">
            <div className="divide-y divide-[#e7edf6]">
              <BenefitItem
                icon={<IntroFeatureIcon position="left" />}
                title={isEnglish ? "Questions tailored to you" : "结合岗位和简历出题"}
                description={
                  isEnglish
                    ? "Practice with questions based on the role and your experience"
                    : "围绕你申请的具体岗位和你的经历来提问"
                }
              />
              <BenefitItem
                icon={<IntroFeatureIcon position="center" />}
                title={isEnglish ? "Follow-up questions" : "答完继续追问"}
                description={
                  isEnglish
                    ? "The AI explores your answers in more depth, like a real interviewer"
                    : "像真实面试官一样，根据你的回答深入提问"
                }
              />
              <BenefitItem
                icon={<IntroFeatureIcon position="right" />}
                title={isEnglish ? "Feedback after practice" : "练完给反馈"}
                description={
                  isEnglish
                    ? "See what you communicated well and what could be stronger"
                    : "告诉你哪里说得好、哪里还能改"
                }
              />
            </div>

            <div className="mt-2 rounded-[16px] border border-[#dce8f8] bg-[#f4f8ff] p-4">
              <p className="text-sm font-semibold text-ink">
                {isEnglish ? "Before you start" : "开始前，准备好这些"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#dbe7f7] bg-white px-3 text-[11px] font-medium text-[#4f6580]">
                  <BriefcaseBusiness className="shrink-0 text-brand" size={14} />
                  {isEnglish ? "Choose a target role" : "选一个目标岗位"}
                </span>
                <span className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#dbe7f7] bg-white px-3 text-[11px] font-medium text-[#4f6580]">
                  <FileText className="shrink-0 text-brand" size={14} />
                  {isEnglish ? "Upload your resume" : "上传你的简历"}
                </span>
                <span className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#dbe7f7] bg-white px-3 text-[11px] font-medium text-[#4f6580]">
                  <Clock3 className="shrink-0 text-brand" size={14} />
                  {isEnglish ? "About 10-20 minutes" : "大概 10-20 分钟"}
                </span>
              </div>
            </div>

            <AdminApiCoveragePanel selectedJob={selectedJob} />
          </section>
        </main>

        <footer className="safe-bottom sticky bottom-0 z-20 -mx-5 mt-auto border-t border-[#e5ebf4] bg-white/95 px-5 pt-3 backdrop-blur">
          <button
            type="button"
            onClick={() => onOpenWizard("identity")}
            className={`${primaryButtonClass} h-12 w-full px-5`}
          >
            {isEnglish ? "Start mock interview" : "开始模拟面试"}
          </button>
          <p className="mt-3 text-center text-[11px] leading-5 text-[#6f829b]">
            {isEnglish
              ? "Find a quiet place and give it a focused try"
              : "找个安静的地方，认真练一次"}
          </p>
        </footer>
      </section>
    );
  }

  if (activeStep === "identity" && showCustomJob) {
    return (
      <section className="safe-bottom flex min-h-full flex-col bg-white px-4 pb-24 pt-4">
        <FlowHeading
          current={1}
          title={isEnglish ? "Add your own role" : "添加自己的岗位"}
          description={
            isEnglish
              ? "Upload a JD or paste the job description. More detail helps tailor the questions."
              : "上传 JD 或粘贴岗位描述，信息越完整，问题越贴合岗位。"
          }
          onBack={() => setShowCustomJob(false)}
          language={language}
        />

        <div className="mt-6 space-y-5">
          <label className="flex cursor-pointer items-center gap-3 rounded-[16px] border border-dashed border-[#bcd3f5] bg-white p-4 shadow-[0_8px_22px_rgba(35,74,130,0.045)] transition active:scale-[0.99]">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-white text-brand shadow-[0_8px_20px_rgba(54,120,255,0.12)]">
              <Upload size={23} strokeWidth={2} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold text-ink">
                {customJobFilename
                  ? isEnglish
                    ? pendingCustomJobFile
                      ? "Job file selected"
                      : "Job file loaded"
                    : pendingCustomJobFile
                      ? "岗位文件已选择"
                      : "岗位文件已读取"
                  : isEnglish
                    ? "Upload job file"
                    : "上传岗位文件"}
              </span>
              <span className="mt-1 block truncate text-xs text-[#71819a]">
                {customJobFilename ||
                  (isEnglish
                    ? "PDF, Word, TXT and MD supported"
                    : "支持 PDF、Word、TXT、MD 格式")}
              </span>
            </span>
            <span className="shrink-0 text-[13px] font-semibold text-brand">
              {customJobFilename
                ? isEnglish
                  ? "Choose again"
                  : "重新选择"
                : isEnglish
                  ? "Choose file"
                  : "选择文件"}
            </span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
              className="hidden"
              onChange={(event) => {
                void handleCustomJobUpload(event.target.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </label>

          {customJobFileError ? (
            <p className="-mt-2 text-xs leading-5 text-red-600">{customJobFileError}</p>
          ) : pendingCustomJobFile ? (
            <p className="-mt-2 flex items-start gap-2 rounded-[10px] bg-[#fff8ed] px-3 py-2.5 text-xs leading-5 text-[#9a641f]">
              <AlertTriangle className="mt-0.5 shrink-0" size={15} />
              {isEnglish
                ? `${pendingCustomJobFile?.format} selected. Job-description parsing must be connected before it can be used.`
                : `${pendingCustomJobFile?.format} 文件已选择；接入岗位文件解析后即可读取并使用。`}
            </p>
          ) : null}

          <div className="flex items-center gap-4 text-[13px] text-[#71819a] before:h-px before:flex-1 before:bg-[#dce4ef] after:h-px after:flex-1 after:bg-[#dce4ef]">
            {isEnglish ? "or paste it below" : "或者直接粘贴"}
          </div>

          <label className="block">
            <span className="text-[15px] font-bold text-ink">
              {isEnglish ? "Role title" : "岗位名称"}
            </span>
            <input
              value={newJobTitle}
              onChange={(event) => onJobTitleChange(event.target.value)}
              maxLength={100}
              placeholder={isEnglish ? "For example: Front Desk Agent" : "例如：酒店前台"}
              className="mt-2.5 h-[52px] w-full rounded-[14px] border border-[#d5deea] bg-white px-4 text-[14px] text-ink outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:ring-4 focus:ring-brand/10"
            />
          </label>

          <label className="block">
            <span className="text-[15px] font-bold text-ink">
              {isEnglish ? "Job description" : "岗位描述"}
            </span>
            <span className="relative mt-2.5 block">
              <textarea
                value={newJobDescription}
                onChange={(event) => {
                  onJobDescriptionChange(event.target.value);
                  if (pendingCustomJobFile) {
                    setPendingCustomJobFile(null);
                    setCustomJobFilename("");
                  }
                }}
                maxLength={5000}
                rows={6}
                placeholder={
                  isEnglish
                    ? "Paste the responsibilities and application requirements"
                    : "粘贴岗位职责和申请要求"
                }
                aria-invalid={
                  newJobDescription.trim().length > 0 && newJobDescription.trim().length < 20
                }
                className={`min-h-[150px] w-full resize-none rounded-[14px] border bg-white px-4 pb-10 pt-4 text-[14px] leading-6 text-ink outline-none transition placeholder:text-[#95a1b4] focus:ring-4 ${
                  newJobDescription.trim().length > 0 && newJobDescription.trim().length < 20
                    ? "border-[#f3a6af] focus:border-[#e55b6b] focus:ring-[#e55b6b]/10"
                    : "border-[#d5deea] focus:border-brand focus:ring-brand/10"
                }`}
              />
              <span
                className={`pointer-events-none absolute bottom-3 right-4 text-xs tabular-nums ${
                  newJobDescription.trim().length > 0 && newJobDescription.trim().length < 20
                    ? "text-[#d9485a]"
                    : "text-[#71819a]"
                }`}
              >
                {newJobDescription.length} / 5000
              </span>
            </span>
            <span
              className={`mt-2 block text-xs leading-5 ${
                newJobDescription.trim().length > 0 && newJobDescription.trim().length < 20
                  ? "text-[#d9485a]"
                  : "text-[#71819a]"
              }`}
            >
              {isEnglish
                ? "Enter at least 20 characters so AI can understand the role."
                : "至少填写 20 个字，帮助 AI 理解岗位要求。"}
            </span>
          </label>

          <div className="flex items-center gap-2.5 rounded-[13px] border border-[#e0e8f3] bg-white px-4 py-3 text-[12px] leading-5 text-[#5f7592]">
            <Sparkles className="shrink-0 text-brand" size={17} />
            {isEnglish
              ? "No formatting needed. Paste the complete JD as it is."
              : "不用整理格式，直接粘贴完整 JD 即可"}
          </div>

          {createJobError ? (
            <p className="text-sm text-red-600">
              {isEnglish
                ? "The role details could not be read. Check the content and try again."
                : "暂时无法读取岗位信息，请检查内容后重试。"}
            </p>
          ) : null}
        </div>

        <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
          <button
            type="button"
            disabled={
              creatingJob ||
              !newJobTitle.trim() ||
              newJobDescription.trim().length < 20 ||
              newJobDescription.length > 5000
            }
            onClick={() => {
              void onCreateJob().then((created) => {
                if (created) setAdvanceAfterCustomJob(true);
              });
            }}
            className={`${primaryButtonClass} h-12 w-full px-4`}
          >
            {creatingJob
              ? isEnglish
                ? "Analysing role requirements..."
                : "正在分析岗位要求..."
              : isEnglish
                ? "Use this role"
                : "使用这个岗位"}
          </button>
        </div>
      </section>
    );
  }

  if (activeStep === "identity") {
    return (
      <section className="safe-bottom flex min-h-full flex-col px-4 pb-24 pt-4">
        <FlowHeading
          current={1}
          title={isEnglish ? "Choose a role" : "选择一个岗位"}
          description={
            isEnglish
              ? "AI will prepare interview questions based on the role requirements."
              : "AI 会根据岗位要求准备面试问题。"
          }
          onBack={onCloseWizard}
          language={language}
        />

        <div className="relative mt-6">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#71819a]"
            size={20}
            strokeWidth={2}
          />
          <label htmlFor="gex-job-search" className="sr-only">
            {isEnglish ? "Search roles" : "搜索岗位"}
          </label>
          <input
            id="gex-job-search"
            type="search"
            value={jobSearch}
            onChange={(event) => setJobSearch(event.target.value)}
            placeholder={isEnglish ? "Search role titles or keywords" : "搜索岗位名称或关键词"}
            className="h-14 w-full rounded-[17px] border border-[#d7e1ee] bg-white pl-12 pr-16 text-[14px] text-ink shadow-[0_8px_22px_rgba(35,74,130,0.06)] outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
          <span className="pointer-events-none absolute right-[52px] top-1/2 h-7 w-px -translate-y-1/2 bg-[#e1e7f0]" />
          <button
            type="button"
            aria-label={isEnglish ? "Filter roles" : "筛选岗位"}
            aria-expanded={showJobFilters}
            onClick={() => setShowJobFilters((visible) => !visible)}
            className={`absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-[12px] transition ${
              showJobFilters
                ? "bg-[#eaf2ff] text-brand"
                : "text-brand hover:bg-[#f2f6fc]"
            }`}
          >
            <SlidersHorizontal size={21} strokeWidth={2} />
            {activeJobFilterCount ? (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
                {activeJobFilterCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-[14px] border border-[#e0e8f3] bg-white p-2 shadow-soft">
          <button
            type="button"
            onClick={() => setJobListFilter("all")}
            className={`flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] font-semibold transition ${
              jobListFilter === "all"
                ? "bg-[#eaf2ff] text-brand"
                : "text-[#5f6f87] hover:bg-[#f5f7fa]"
            }`}
          >
            <BriefcaseBusiness size={17} />
            {isEnglish ? "All roles" : "全部岗位"}
          </button>
          <button
            type="button"
            onClick={() => setJobListFilter("studentFriendly")}
            className={`flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] font-semibold transition ${
              jobListFilter === "studentFriendly"
                ? "bg-[#eaf2ff] text-brand"
                : "text-[#5f6f87] hover:bg-[#f5f7fa]"
            }`}
          >
            <GraduationCap size={17} />
            {isEnglish ? "Student friendly" : "留学生友好"}
          </button>
        </div>

        {showJobFilters ? (
          <div className="mt-3 rounded-[16px] border border-[#dce5f1] bg-[#f8fbff] p-3.5 shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-bold text-ink">
                  {isEnglish ? "Filter roles" : "筛选岗位"}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#71819a]">
                  {isEnglish ? "Combine multiple filters" : "可以组合多个条件"}
                </p>
              </div>
              {activeJobFilterCount ? (
                <button
                  type="button"
                  onClick={() => setJobFilters(emptyJobFilters)}
                  className="px-1 py-1 text-[12px] font-semibold text-brand"
                >
                  {isEnglish ? "Clear" : "清除筛选"}
                </button>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <JobFilterSelect
                label={isEnglish ? "Country" : "国家"}
                value={jobFilters.country}
                options={countryOptions.map((countryCode) => ({
                  value: countryCode,
                  label: localizeCountryCode(countryCode, language)
                }))}
                allLabel={isEnglish ? "All" : "全部"}
                onChange={(country) =>
                  setJobFilters((current) => ({ ...current, country, city: "" }))
                }
              />
              <JobFilterSelect
                label={isEnglish ? "City" : "城市"}
                value={jobFilters.city}
                options={cityOptions.map((city) => ({ value: city, label: city }))}
                allLabel={isEnglish ? "All" : "全部"}
                onChange={(city) => setJobFilters((current) => ({ ...current, city }))}
              />
              <JobFilterSelect
                label={isEnglish ? "Industry" : "行业"}
                value={jobFilters.industry}
                options={industryOptions.map((industry) => ({
                  value: industry,
                  label: industry
                }))}
                allLabel={isEnglish ? "All" : "全部"}
                onChange={(industry) =>
                  setJobFilters((current) => ({ ...current, industry }))
                }
                className="col-span-2"
              />
              <JobFilterSelect
                label={isEnglish ? "Job type" : "工作类型"}
                value={jobFilters.jobType}
                options={jobTypeOptions.map((jobType) => ({
                  value: jobType,
                  label: jobType
                }))}
                allLabel={isEnglish ? "All" : "全部"}
                onChange={(jobType) =>
                  setJobFilters((current) => ({ ...current, jobType }))
                }
              />
              <JobFilterSelect
                label={isEnglish ? "Work mode" : "工作方式"}
                value={jobFilters.workMode}
                options={workModeOptions.map((workMode) => ({
                  value: workMode,
                  label: workMode
                }))}
                allLabel={isEnglish ? "All" : "全部"}
                onChange={(workMode) =>
                  setJobFilters((current) => ({ ...current, workMode }))
                }
              />
            </div>

            <button
              type="button"
              disabled={refreshingJobs}
              onClick={() => void onRefreshJobs(serverJobFilterParams)}
              className={`${outlineActionClass} mt-3 flex h-10 w-full items-center justify-center gap-2 px-3`}
            >
              <RefreshCw size={15} className={refreshingJobs ? "animate-spin" : ""} />
              {refreshingJobs
                ? isEnglish
                  ? "Refreshing roles..."
                  : "正在刷新岗位..."
                : isEnglish
                  ? "Refresh from backend"
                  : "按筛选条件刷新岗位"}
            </button>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => setShowCustomJob(true)}
          className="mt-4 flex w-full items-center gap-3 rounded-[16px] border border-[#cfe0fb] bg-white p-3.5 text-left shadow-[0_8px_22px_rgba(35,74,130,0.055)] transition active:scale-[0.99]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[#eef6ff] text-brand">
            <FileUp size={21} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold text-ink">
              {isEnglish ? "Add your own role" : "上传自己的岗位"}
            </span>
            <span className="mt-1 block text-xs text-[#71819a]">
              {isEnglish ? "Upload a JD or paste the job description" : "上传 JD，或粘贴岗位描述"}
            </span>
          </span>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#eaf2ff] text-brand">
            <Plus size={18} strokeWidth={2.2} />
          </span>
        </button>

        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-[17px] font-bold text-ink">
            {jobListFilter === "all"
              ? isEnglish
                ? "All roles"
                : "全部岗位"
              : isEnglish
                ? "Student-friendly roles"
                : "留学生友好岗位"}
          </h2>
          <span className="text-[13px] text-[#71819a]">
            {isEnglish
              ? `${filteredGexJobs.length} ${filteredGexJobs.length === 1 ? "role" : "roles"}`
              : `${filteredGexJobs.length} 个岗位`}
          </span>
        </div>

        <div className="mt-3 space-y-3">
          {filteredGexJobs.map((job) => {
            const selected = job.id === selectedJobId;
            const companyName = getJobCompanyName(job, language);
            const locationLabel = getJobLocationLabel(job);
            const jobTypeLabel = localizeJobType(job.job_type, language);
            const workModeLabel = localizeWorkMode(job.work_mode, language);
            const badgeLabels = getJobBadgeLabels(job, language);
            const jobSummary = getJobSummary(job, language);
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => onSelectJob(job.id)}
                aria-pressed={selected}
                className={`w-full rounded-[18px] border p-4 text-left transition active:scale-[0.99] ${
                  selected
                    ? "border-brand bg-[#f8fbff] shadow-[0_12px_28px_rgba(54,120,255,0.11)]"
                    : "border-[#dce4ef] bg-white shadow-[0_8px_22px_rgba(35,74,130,0.055)] hover:border-brand/35"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="pr-1 text-[17px] font-bold leading-6 text-ink">
                      {getJobTitle(job, language)}
                    </p>
                    {companyName ? (
                      <p className="mt-1 text-[13px] text-[#71819a]">{companyName}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#60718a]">
                      {locationLabel ? (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={14} strokeWidth={1.9} />
                          {locationLabel}
                        </span>
                      ) : null}
                      {jobTypeLabel ? (
                        <span className="inline-flex items-center gap-1.5">
                          <BriefcaseBusiness size={14} strokeWidth={1.9} />
                          {jobTypeLabel}
                        </span>
                      ) : null}
                      {workModeLabel ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Monitor size={14} strokeWidth={1.9} />
                          {workModeLabel}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition ${
                      selected
                        ? "border-brand bg-brand text-white shadow-[0_5px_12px_rgba(54,120,255,0.24)]"
                        : "border-[#bdc9d9] bg-white text-transparent"
                    }`}
                  >
                    <CheckCircle2 size={17} strokeWidth={2.5} />
                  </span>
                </div>

                {badgeLabels.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {badgeLabels.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-md bg-[#eef6ff] px-2 py-1 text-[11px] font-semibold text-brand"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                ) : null}

                {jobSummary ? (
                  <p className="mt-3 line-clamp-2 text-[13px] leading-[1.35rem] text-[#5f7088]">
                    {jobSummary}
                  </p>
                ) : null}
              </button>
            );
          })}

          {filteredGexJobs.length === 0 ? (
            <div className="rounded-[18px] border border-[#dce4ef] bg-white px-5 py-8 text-center shadow-soft">
              {jobListFilter === "studentFriendly" ? (
                <GraduationCap className="mx-auto text-brand" size={24} strokeWidth={1.8} />
              ) : (
                <Search className="mx-auto text-brand" size={24} strokeWidth={1.8} />
              )}
              <p className="mt-3 text-sm font-semibold text-ink">
                {isEnglish ? "No matching roles found" : "没有找到匹配的岗位"}
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                {isEnglish
                  ? "Try changing the filters or search terms, or add your own role."
                  : "尝试调整筛选条件或搜索词，也可以添加自己的岗位。"}
              </p>
            </div>
          ) : null}
        </div>

        {jobsError ? (
          <p className="mt-3 rounded-[14px] bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {isEnglish
              ? "The role list could not be refreshed. Available fallback roles are shown."
              : "岗位列表暂时无法更新，当前显示可用的备用岗位。"}
          </p>
        ) : null}

        <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
          <button
            type="button"
            disabled={
              !selectedJob ||
              !filteredGexJobs.some((job) => job.id === selectedJob?.id)
            }
            onClick={() => goToNextStep("identity")}
            className={`${primaryButtonClass} h-12 w-full px-5`}
          >
            {isEnglish ? "Use this role" : "使用这个岗位"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="safe-bottom flex min-h-full flex-col px-4 py-4">
      {activeStep === "cv" && selectedJob ? (
        <div className="-mx-4 -my-4 flex min-h-full flex-1 flex-col bg-white px-4 pb-24 pt-4">
          <FlowHeading
            current={2}
            title={isEnglish ? "Confirm interview role" : "确认面试岗位"}
            description={
              isEnglish
                ? "Review the role details, then choose your resume."
                : "确认岗位信息，下一步选择你的简历。"
            }
            onBack={() => goToStep("identity")}
            language={language}
          />

          <article className="mt-6 overflow-hidden rounded-[18px] border border-[#dce4ef] bg-white shadow-[0_10px_28px_rgba(35,74,130,0.07)]">
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-[#eef6ff] text-brand">
                  <BriefcaseBusiness size={22} strokeWidth={1.9} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[17px] font-bold leading-6 text-ink">{roleTitle}</h2>
                  {selectedJobCompany ? (
                    <p className="mt-1 text-[13px] text-[#71819a]">{selectedJobCompany}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => goToStep("identity")}
                  className="shrink-0 px-1 py-1 text-[13px] font-semibold text-brand"
                >
                  {isEnglish ? "Change" : "更换"}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-[#5f7088]">
                {selectedJobLocation ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={16} strokeWidth={1.9} />
                    {selectedJobLocation}
                  </span>
                ) : null}
                {selectedJobType ? (
                  <span className="inline-flex items-center gap-1.5">
                    <BriefcaseBusiness size={16} strokeWidth={1.9} />
                    {selectedJobType}
                  </span>
                ) : null}
                {selectedJobWorkMode ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Monitor size={16} strokeWidth={1.9} />
                    {selectedJobWorkMode}
                  </span>
                ) : null}
              </div>

              {selectedJobBadges.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedJobBadges.map((badge) => (
                    <span
                      key={badge}
                      className="rounded-full bg-[#eef6ff] px-3 py-1.5 text-xs font-semibold text-brand"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="mt-5 border-t border-[#e4eaf2] pt-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[15px] font-bold text-ink">
                    {isEnglish ? "Key role insights" : "AI 提取的岗位重点"}
                  </h3>
                  {jobAnalysisStatus === "error" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1f2] px-2.5 py-1 text-[11px] font-semibold text-[#d9485f]">
                      <AlertTriangle size={13} />
                      {isEnglish ? "Analysis failed" : "分析失败"}
                    </span>
                  ) : jobAnalysisStatus === "ready" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#eef6ff] px-2.5 py-1 text-[11px] font-semibold text-brand">
                      <Sparkles size={13} />
                      {isEnglish ? "AI analysed" : "AI 已分析"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#eef6ff] px-2.5 py-1 text-[11px] font-semibold text-brand">
                      <RefreshCw className="animate-spin" size={13} />
                      {isEnglish ? "AI analysing" : "AI 分析中"}
                    </span>
                  )}
                </div>

                {jobAnalysisStatus === "error" ? (
                  <div className="mt-3 rounded-[12px] border border-[#f5d8dd] bg-[#fff8f9] px-3.5 py-3">
                    <p className="text-[12px] leading-5 text-[#8b5360]">
                      {isEnglish
                        ? "AI analysis is temporarily unavailable. You can still continue."
                        : "暂时无法完成 AI 分析，不影响继续选择简历。"}
                    </p>
                    <button
                      type="button"
                      onClick={() => setJobAnalysisRefreshKey((key) => key + 1)}
                      className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-brand"
                    >
                      <RefreshCw size={13} />
                      {isEnglish ? "Try again" : "重新分析"}
                    </button>
                  </div>
                ) : jobAnalysisStatus === "ready" ? (
                  aiJobHighlights.length ? (
                    <ul className="mt-3 space-y-3">
                      {aiJobHighlights.map((point) => (
                        <li
                          key={point.label}
                          className="flex items-start gap-2.5 text-[13px] leading-5 text-[#53657e]"
                        >
                          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#eef6ff] text-brand">
                            <Sparkles size={14} strokeWidth={2} />
                          </span>
                          <span>
                            <strong className="font-semibold text-ink">{point.label}：</strong>
                            {point.description}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-[12px] leading-5 text-[#71819a]">
                      {isEnglish
                        ? "No clear role insights were extracted."
                        : "AI 暂未提取到明确的岗位重点。"}
                    </p>
                  )
                ) : (
                  <div
                    className="mt-4 space-y-3"
                    aria-label={isEnglish ? "Analysing role details" : "正在分析岗位信息"}
                  >
                    {[0, 1, 2].map((item) => (
                      <div key={item} className="flex items-center gap-2.5">
                        <span className="h-6 w-6 shrink-0 animate-pulse rounded-full bg-[#e7f0ff]" />
                        <span
                          className={`h-3 animate-pulse rounded-full bg-[#e7edf6] ${
                            item === 1 ? "w-[74%]" : item === 2 ? "w-[62%]" : "w-[84%]"
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {jobAnalysisStatus === "loading" ||
              jobAnalysisStatus === "idle" ||
              aiInterviewFocusTags.length ? (
                <div className="mt-5 rounded-[14px] border border-[#dbe7f7] bg-[#f8fbff] p-3.5">
                  <h3 className="text-[14px] font-bold text-ink">
                    {isEnglish ? "Interview practice focus" : "模拟面试将重点练习"}
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {jobAnalysisStatus === "ready"
                      ? aiInterviewFocusTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-[#cfe0fb] bg-white px-3 py-1.5 text-xs font-semibold text-brand"
                          >
                            {tag}
                          </span>
                        ))
                      : [74, 92, 66].map((width) => (
                          <span
                            key={width}
                            className="h-7 animate-pulse rounded-full bg-[#e3ecfa]"
                            style={{ width }}
                          />
                        ))}
                  </div>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              aria-expanded={isJobDescriptionExpanded}
              onClick={() => setIsJobDescriptionExpanded((expanded) => !expanded)}
              className="flex h-[52px] w-full items-center justify-between border-t border-[#e5ebf4] bg-white px-4 text-[13px] font-medium text-[#53657e] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/30"
            >
              {isJobDescriptionExpanded
                ? isEnglish
                  ? "Hide full job description"
                  : "收起完整岗位描述"
                : isEnglish
                  ? "View full job description"
                  : "查看完整岗位描述"}
              <ChevronDown
                className={`text-[#71819a] transition-transform ${isJobDescriptionExpanded ? "rotate-180" : ""}`}
                size={18}
              />
            </button>
            {isJobDescriptionExpanded ? (
              <div className="divide-y divide-[#e5ebf4] border-t border-[#e5ebf4] bg-white px-4">
                {selectedJobResponsibilitiesHtml ? (
                  <section className="py-4">
                    <h3 className="text-[13px] font-bold text-ink">
                      {isEnglish ? "Responsibilities" : "岗位职责"}
                    </h3>
                    <div
                      className={jobDescriptionRichTextClass}
                      dangerouslySetInnerHTML={{ __html: selectedJobResponsibilitiesHtml }}
                    />
                  </section>
                ) : null}

                {selectedJobRequirementsHtml ? (
                  <section className="py-4">
                    <h3 className="text-[13px] font-bold text-ink">
                      {isEnglish ? "Requirements" : "岗位要求"}
                    </h3>
                    <div
                      className={jobDescriptionRichTextClass}
                      dangerouslySetInnerHTML={{ __html: selectedJobRequirementsHtml }}
                    />
                  </section>
                ) : null}

                {selectedJobAudienceHtml ? (
                  <section className="py-4">
                    <h3 className="text-[13px] font-bold text-ink">
                      {isEnglish ? "Who this role suits" : "适合人群"}
                    </h3>
                    <div
                      className={jobDescriptionRichTextClass}
                      dangerouslySetInnerHTML={{ __html: selectedJobAudienceHtml }}
                    />
                  </section>
                ) : null}

                {!selectedJobResponsibilitiesHtml &&
                !selectedJobRequirementsHtml &&
                !selectedJobAudienceHtml ? (
                  <section className="py-4">
                    <h3 className="text-[13px] font-bold text-ink">
                      {isEnglish ? "Role overview" : "岗位概述"}
                    </h3>
                    {selectedJobSummaryHtml ? (
                      <div
                        className={jobDescriptionRichTextClass}
                        dangerouslySetInnerHTML={{ __html: selectedJobSummaryHtml }}
                      />
                    ) : (
                      <p className={jobDescriptionRichTextClass}>
                        {isEnglish
                          ? "No additional role details are available."
                          : "当前岗位暂未提供更多描述。"}
                      </p>
                    )}
                  </section>
                ) : null}
              </div>
            ) : null}
          </article>

          <p className="mt-4 flex items-center justify-center gap-2 text-center text-[11px] leading-5 text-[#71819a]">
            <ShieldCheck size={16} strokeWidth={1.8} />
            {isEnglish
              ? "Role details are used only to generate this interview."
              : "岗位信息仅用于生成本次面试问题"}
          </p>

          <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
            <button
              type="button"
              onClick={() => goToNextStep("cv")}
              className={`${primaryButtonClass} h-12 w-full px-5`}
            >
              {isEnglish ? "Confirm and choose resume" : "确认并选择简历"}
            </button>
          </div>
        </div>
      ) : null}

      {activeStep === "job" ? (
        <div className="flex min-h-full flex-1 flex-col">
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
            <div className="mt-4 flex flex-1 flex-col">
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

                {resumeInputMode === "file" ? (
                  cvFilename || pendingResumeFile ? (
                    <div className="rounded-[12px] border border-brand/25 bg-[#eef6ff] p-4">
                      <div className="flex items-start gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[11px] bg-white text-brand shadow-[0_2px_8px_rgba(54,120,255,0.08)]">
                          <FileText size={21} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">
                            {pendingResumeFile?.name || cvFilename}
                          </p>
                          {pendingResumeFile ? (
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#b36a16]">
                              <RefreshCw className="animate-spin" size={14} />
                              正在解析 {pendingResumeFile?.format} 文件
                            </p>
                          ) : (
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#16875f]">
                              <CheckCircle2 size={14} />
                              已读取 {cvDraft.trim().length} 个字符
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <label className="flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#d7e3f4] bg-white text-sm font-semibold text-brand transition active:scale-[0.98]">
                          重新选择
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.txt,.md,.markdown,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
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
                        支持 PDF、Word、TXT、Markdown 格式
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,.md,.markdown,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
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

                {resumeUploadError || cvError ? (
                  <p className="flex items-start gap-2 rounded-[10px] bg-[#fff4f5] px-3 py-2.5 text-xs leading-5 text-[#c53d52]">
                    <AlertTriangle className="mt-0.5 shrink-0" size={15} />
                    {resumeUploadError || "暂时无法保存这份简历，请检查内容后重试。"}
                  </p>
                ) : pendingResumeFile ? (
                  <p className="flex items-center gap-2 rounded-[10px] bg-[#fff8ed] px-3 py-2.5 text-xs leading-5 text-[#9a641f]">
                    <RefreshCw className="shrink-0 animate-spin" size={15} />
                    正在解析文件内容，请稍候。
                  </p>
                ) : cvDraft.trim().length >= 20 ? (
                  <p className="flex items-center gap-2 text-xs text-[#16875f]">
                    <CheckCircle2 size={15} />
                    简历内容已准备，可以保存并使用
                  </p>
                ) : null}

                <button
                  type="button"
                  disabled={previewingProfile || Boolean(pendingResumeFile) || cvDraft.trim().length < 20}
                  onClick={() => void onPreviewProfile()}
                  className={`${outlineActionClass} flex h-10 w-full items-center justify-center gap-2 px-3`}
                >
                  <Eye size={15} />
                  {previewingProfile ? "正在分析简历..." : "先预览 AI 画像"}
                </button>

                {profilePreview ? (
                  <div className="rounded-[12px] border border-[#dce5f1] bg-[#f8fbff] p-3">
                    <p className="text-xs font-semibold text-brand">画像预览，不会保存</p>
                    <p className="mt-2 text-sm font-semibold text-ink">
                      {profilePreview?.headline || "候选人画像"}
                    </p>
                    {profilePreview?.summary ? (
                      <p className="mt-1 line-clamp-3 text-xs leading-5 text-muted">
                        {profilePreview!.summary}
                      </p>
                    ) : null}
                    {profilePreview?.skills.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {profilePreview!.skills.slice(0, 8).map((skill) => (
                          <span
                            key={skill.name}
                            className="rounded-md bg-white px-2 py-1 text-xs font-medium text-slate-700"
                          >
                            {skill.name}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto grid gap-2 border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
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
                  disabled={
                    savingCv ||
                    Boolean(pendingResumeFile) ||
                    !cvTitle.trim() ||
                    cvDraft.trim().length < 20
                  }
                  onClick={() => void saveAndUseResume()}
                  className={`${primaryButtonClass} h-12 w-full px-4`}
                >
                  {savingCv
                    ? "正在保存简历..."
                    : pendingResumeFile
                      ? "等待文件解析"
                      : "保存并使用"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-1 flex-col gap-3">
              {cvs.map((cv) => {
                const selected = cv.id === selectedCvId;
                return (
                  <article
                    key={cv.id}
                    className={`w-full overflow-hidden rounded-[14px] border text-left shadow-soft ${
                      selected ? "border-brand bg-cloud" : "border-[#e2e9f3] bg-white"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCv(cv.id)}
                      className="w-full p-4 text-left"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold text-ink">{cv.title}</p>
                          <p className="mt-1 truncate text-xs text-muted">
                            {cv.source_filename || "文本简历"} · 更新于 {formatDate(cv.updated_at)}
                          </p>
                        </div>
                        <CheckCircle2 className={selected ? "text-brand" : "text-slate-300"} size={20} />
                      </div>
                      <p className={`mt-3 text-sm font-semibold ${selected ? "text-brand" : "text-[#50607a]"}`}>
                        {selected ? "已选择用于本次面试" : "使用这份简历"}
                      </p>
                    </button>
                    <div
                      className={`grid grid-cols-3 border-t ${
                        selected ? "border-brand/15" : "border-[#e5ebf4]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewCv(cv)}
                        className={`flex h-11 items-center justify-center gap-2 border-r text-sm font-semibold transition active:bg-white/70 ${
                          selected
                            ? "border-brand/15 text-brand"
                            : "border-[#e5ebf4] text-[#50607a]"
                        }`}
                      >
                        <Eye size={16} />
                        {isEnglish ? "View" : "查看"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCvPendingRename(cv)}
                        className={`flex h-11 items-center justify-center gap-2 border-r text-sm font-semibold transition active:bg-white/70 ${
                          selected
                            ? "border-brand/15 text-brand"
                            : "border-[#e5ebf4] text-[#50607a]"
                        }`}
                      >
                        <Pencil size={16} />
                        {isEnglish ? "Rename" : "重命名"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCvPendingDeletion(cv)}
                        className="flex h-11 items-center justify-center gap-2 text-sm font-semibold text-[#c94b5d] transition active:bg-[#fff4f5]"
                      >
                        <Trash2 size={16} />
                        {isEnglish ? "Delete" : "删除"}
                      </button>
                    </div>
                  </article>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  resetResumeUpload();
                  setResumeInputMode("file");
                  setShowResumeUpload(true);
                }}
                className={`${secondaryButtonClass} h-11 w-full px-4`}
              >
                {isEnglish ? "Upload a new resume" : "上传新简历"}
              </button>

              <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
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

      {activeStep === "profile" ? (
        <div className="flex min-h-full flex-1 flex-col">
          <FlowHeading
            current={4}
            title={isEnglish ? "Complete your profile" : "完善个人资料"}
            description={
              isEnglish
                ? "Sync your resume and add any details that could improve the interview questions."
                : "同步本次使用的简历，并按需补充有助于生成面试问题的信息。"
            }
            onBack={() => goToStep("job")}
            language={language}
          />

          <div className="mt-5">
            <ProfileSelectorCard
              profiles={profiles}
              selectedProfileId={selectedProfileId}
              selectedCv={selectedCv}
              generating={generatingProfile}
              language={language}
              onSelectProfile={onSelectProfile}
              onGenerateProfile={onGenerateProfile}
              onUpdateSelectedProfile={onUpdateSelectedProfile}
            />
          </div>

          <div className="mt-4">
            <MobileProfileCard
              profile={profile}
              selectedCv={selectedCv}
              language={language}
              generating={generatingProfile}
              error={profileError}
              completionDrafts={completionDrafts}
              onDraftChange={onDraftChange}
              onSubmitCompletion={onProfileCompletionSubmit}
              savingCompletion={savingCompletion}
            />
          </div>

          <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-[#f6f8fc] px-4 pt-3">
            <button
              type="button"
              onClick={() => goToNextStep("profile")}
              className={`${primaryButtonClass} h-12 w-full px-5`}
            >
              {isEnglish ? "Continue to interview settings" : "继续设置面试"}
            </button>
          </div>
        </div>
      ) : null}

      {activeStep === "boost" ? (
        <div className="flex min-h-full flex-1 flex-col">
          <FlowHeading
            current={5}
            title={isEnglish ? "How would you like to practise?" : "这次想怎么练？"}
            description={
              isEnglish
                ? "Set up this practice based on your current situation."
                : "根据你的情况，设置本次练习。"
            }
            onBack={() => goToStep("profile")}
            language={language}
          />

          <div className="mt-5">
            <h2 className="text-[16px] font-semibold text-ink">
              {isEnglish ? "Your career stage" : "你的求职阶段"}
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                {
                  value: "graduate" as const,
                  label: isEnglish ? "First job" : "第一份工作",
                  description: isEnglish
                    ? "You are preparing to enter the workforce"
                    : "你正在准备进入职场",
                  icon: <BriefcaseBusiness size={28} />
                },
                {
                  value: "transition" as const,
                  label: isEnglish ? "Career change" : "转换方向",
                  description: isEnglish
                    ? "You want to move into a new field"
                    : "你希望进入新的职业领域",
                  icon: <RefreshCw size={28} />
                },
                {
                  value: "experienced" as const,
                  label: isEnglish ? "Next role" : "下一步机会",
                  description: isEnglish
                    ? "You already have relevant work experience"
                    : "你已经有一定工作经验",
                  icon: <Search size={28} />
                }
              ].map((option) => {
                const selected = careerStageChoice === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCareerStageChoice(option.value)}
                    className={`relative flex h-[122px] min-w-0 flex-col items-center justify-center gap-3 rounded-[14px] border px-2 text-center transition active:scale-[0.98] ${
                      selected
                        ? "border-brand bg-[#eef6ff] text-brand shadow-[0_8px_22px_rgba(54,120,255,0.1)]"
                        : "border-[#dce5f1] bg-white text-[#70809a]"
                    }`}
                  >
                    {selected ? (
                      <CheckCircle2
                        className="absolute right-2 top-2 fill-brand text-white"
                        size={20}
                      />
                    ) : null}
                    <span className={selected ? "text-brand" : "text-[#71809a]"}>
                      {option.icon}
                    </span>
                    <span className={`text-[13px] font-semibold leading-5 ${selected ? "text-[#244f9d]" : "text-[#66758c]"}`}>
                      {option.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 flex items-center gap-2 text-[13px] leading-5 text-muted">
              <span className="h-2 w-2 shrink-0 rounded-full bg-brand" />
              {careerStageChoice === "graduate"
                ? isEnglish
                  ? "You are preparing to enter the workforce"
                  : "你正在准备进入职场"
                : careerStageChoice === "transition"
                  ? isEnglish
                    ? "You want to move into a new field"
                    : "你希望进入新的职业领域"
                  : isEnglish
                    ? "You already have relevant work experience"
                    : "你已经有一定工作经验"}
            </p>
          </div>

          <div className="mt-5 space-y-4">
            <section className={surfaceCardClass}>
              <SectionTitle
                icon={<Target size={18} />}
                title={isEnglish ? "Role fit" : "岗位匹配"}
                description={
                  isEnglish
                    ? "Review matched requirements, gaps, and interview focus areas."
                    : "查看匹配项、能力缺口和本次面试建议重点。"
                }
              />
              <div className="mt-4">
                <FitEvaluationPanel
                  evaluation={fitEvaluation}
                  history={fitHistory}
                  profile={profile}
                  generating={generatingFit}
                  loadingDetail={loadingFitDetail}
                  error={fitError}
                  onGenerate={() => void onGenerateFitEvaluation()}
                  onSelect={(evaluation) => onSelectFitEvaluation(evaluation)}
                />
              </div>
            </section>

            <section className={surfaceCardClass}>
              <SectionTitle
                icon={<Clipboard size={18} />}
                title={isEnglish ? "Application material" : "定制简历 / 求职信"}
                description={
                  isEnglish
                    ? "Generate tailored resume content and a cover letter for the selected role."
                    : "按当前岗位生成定制化简历内容和求职信。"
                }
              />
              <div className="mt-4">
                <ApplicationMaterialPanel
                  material={applicationMaterial}
                  history={applicationHistory}
                  profile={profile}
                  selectedCv={selectedCv}
                  fitEvaluation={fitEvaluation}
                  generating={generatingApplication}
                  loadingDetail={loadingApplicationDetail}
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
          </div>

          <div className="mt-5 space-y-3">
            <SettingChoiceCard
              icon={<FileText size={18} />}
              label={isEnglish ? "Answer method" : "回答方式"}
              value={answerModeChoice}
              options={[
                { value: "voice", label: isEnglish ? "Voice" : "语音回答" },
                { value: "text", label: isEnglish ? "Text" : "文字回答" }
              ]}
              onChange={(value) => setAnswerModeChoice(value as "text" | "voice")}
            />
            <SettingChoiceCard
              icon={<Clock3 size={18} />}
              label={isEnglish ? "Interview duration" : "面试时长"}
              value={String(duration)}
              options={getDurationOptions(isEnglish)}
              columns={3}
              onChange={(value) => onDurationChange(Number(value))}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowMoreSettings((current) => !current)}
            className="mt-4 h-10 w-full text-[13px] font-semibold text-[#66758c]"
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

          <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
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

      {previewCv ? (
        <ResumePreviewSheet
          cv={previewCv!}
          isSelected={previewCv!.id === selectedCvId}
          language={language}
          onClose={() => setPreviewCv(null)}
        />
      ) : null}
      {cvPendingRename ? (
        <RenameResumeSheet
          cv={cvPendingRename!}
          language={language}
          onCancel={() => setCvPendingRename(null)}
          onConfirm={async (title) => {
            const renamed = await onRenameCv(cvPendingRename!.id, title);
            if (renamed) setCvPendingRename(null);
            return renamed;
          }}
        />
      ) : null}
      {cvPendingDeletion ? (
        <DeleteResumeConfirmation
          cv={cvPendingDeletion!}
          language={language}
          onCancel={() => setCvPendingDeletion(null)}
          onConfirm={() => {
            onDeleteCv(cvPendingDeletion!.id);
            setCvPendingDeletion(null);
          }}
        />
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

function EmployerJdBuilder({
  language,
  onSaveGeneratedJob,
  onOpenJobs
}: {
  language: "zh" | "en";
  onSaveGeneratedJob: (title: string, description: string) => Promise<RecruitmentJob>;
  onOpenJobs: () => void;
}) {
  const isEnglish = language === "en";
  const [draft, setDraft] = useState<EmployerJdDraft>({
    companyName: "",
    businessContext: "",
    roleTitle: "",
    hiringGoal: "",
    currentIndustry: "",
    targetSources: "",
    seniority: "中高级",
    keyOutcomes: ""
  });
  const [result, setResult] = useState<EmployerJdResult | null>(null);
  const [jdProfile, setJdProfile] = useState<JobDescriptionProfile | null>(null);
  const [profileStatus, setProfileStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle"
  );
  const [profileError, setProfileError] = useState("");
  const [savedJobId, setSavedJobId] = useState("");
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [mode, setMode] = useState<"guided" | "existing">("guided");
  const [existingJdText, setExistingJdText] = useState("");
  const [existingRoleTitle, setExistingRoleTitle] = useState("");
  const [existingCompanyName, setExistingCompanyName] = useState("");
  const [existingFileName, setExistingFileName] = useState("");
  const [existingJdError, setExistingJdError] = useState("");
  const canGenerate =
    draft.hiringGoal.trim().length >= 6 &&
    (draft.roleTitle.trim().length >= 2 || draft.businessContext.trim().length >= 6);
  const canAnalyzeExistingJd = existingJdText.trim().length >= 20;

  function updateDraft(field: keyof EmployerJdDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setSaveMessage("");
    setProfileError("");
  }

  function changeMode(nextMode: "guided" | "existing") {
    setMode(nextMode);
    setSaveMessage("");
    setProfileError("");
    setExistingJdError("");
  }

  function generateJd() {
    if (!canGenerate) return;
    const nextResult = buildEmployerJdResult(draft);
    setResult(nextResult);
    setJdProfile(null);
    setProfileStatus("idle");
    setSavedJobId("");
    setCopied(false);
    setSaveMessage("");
  }

  async function copyGeneratedJd() {
    if (!result) return;
    await navigator.clipboard.writeText(result.fullText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function generateJdProfile(jobId = savedJobId, persist = Boolean(savedJobId)) {
    if (!result) return null;
    setProfileStatus("loading");
    setProfileError("");
    try {
      const response = await analyzeJobDescription({
        job_description: result.fullText,
        role_title: result.title,
        company_name: draft.companyName.trim() || null,
        level: draft.seniority || null,
        job_id: jobId || null,
        persist,
        force_refresh: Boolean(jobId)
      });
      const nextProfile = response.profile || null;
      setJdProfile(nextProfile);
      setProfileStatus("ready");
      return nextProfile;
    } catch (error) {
      setProfileStatus("error");
      setProfileError(error instanceof Error ? error.message : "JD Profile 生成失败");
      return null;
    }
  }

  async function saveGeneratedJd() {
    if (!result) return;
    setSaving(true);
    setSaveMessage("");
    try {
      const job = await onSaveGeneratedJob(result.title, result.fullText);
      setSavedJobId(job.id);
      await generateJdProfile(job.id, true);
      setSaveMessage(isEnglish ? "Saved with JD profile." : "已保存岗位，并生成 JD Profile。");
    } catch (error) {
      setSaveMessage(
        error instanceof Error
          ? error.message
          : isEnglish
            ? "Could not save this JD."
            : "暂时无法保存这个 JD。"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleExistingJdUpload(file: File | undefined) {
    if (!file) return;
    setExistingJdError("");
    if (!/\.(txt|md|markdown)$/i.test(file.name)) {
      setExistingJdError("当前直接分析支持 TXT / Markdown 文本文件；PDF 或 Word 需要先接入文件解析。");
      return;
    }
    try {
      const content = await file.text();
      if (content.trim().length < 20) {
        setExistingJdError("文件内容太少，请上传完整 JD。");
        return;
      }
      setExistingFileName(file.name);
      setExistingJdText(content);
      if (!existingRoleTitle.trim()) {
        setExistingRoleTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      setJdProfile(null);
      setSavedJobId("");
      setSaveMessage("");
    } catch {
      setExistingJdError("暂时无法读取这个文件，请重新上传。");
    }
  }

  async function analyzeExistingJd(jobId = savedJobId, persist = Boolean(savedJobId)) {
    const jobDescription = existingJdText.trim();
    if (jobDescription.length < 20) {
      setExistingJdError("请先粘贴或上传完整 JD。");
      return null;
    }
    setProfileStatus("loading");
    setProfileError("");
    setExistingJdError("");
    try {
      const response = await analyzeJobDescription({
        job_description: jobDescription,
        role_title: existingRoleTitle.trim() || null,
        company_name: existingCompanyName.trim() || null,
        level: null,
        job_id: jobId || null,
        persist,
        force_refresh: Boolean(jobId)
      });
      const nextProfile = response.profile || null;
      setJdProfile(nextProfile);
      setProfileStatus("ready");
      return nextProfile;
    } catch (error) {
      setProfileStatus("error");
      setProfileError(error instanceof Error ? error.message : "JD Profile 生成失败");
      return null;
    }
  }

  async function saveExistingJd() {
    const jobDescription = existingJdText.trim();
    if (jobDescription.length < 20) {
      setExistingJdError("请先粘贴或上传完整 JD。");
      return;
    }
    setSaving(true);
    setSaveMessage("");
    try {
      const title =
        existingRoleTitle.trim() ||
        jdProfile?.role_title ||
        jdProfile?.analysis.role_title ||
        "自定义岗位";
      const job = await onSaveGeneratedJob(title, jobDescription);
      setSavedJobId(job.id);
      await analyzeExistingJd(job.id, true);
      setSaveMessage("已保存岗位，并生成 JD Profile。");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "暂时无法保存这个 JD。");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className={`${surfaceCardClass} mt-4`}>
        <SectionTitle
          icon={<Sparkles size={18} />}
          title={isEnglish ? "Employer JD builder" : "企业主 JD 生成"}
          description={
            isEnglish
              ? "Clarify the hiring goal, then turn cross-industry requirements into a usable JD."
              : "先澄清招聘目标，再把跨行业招聘要求整理成可发布、可筛选的 JD。"
          }
        />

        <div className="mt-4 grid grid-cols-2 gap-1 rounded-[14px] bg-[#eef3f8] p-1">
          <button
            type="button"
            aria-pressed={mode === "guided"}
            onClick={() => changeMode("guided")}
            className={`flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] font-semibold transition ${
              mode === "guided" ? "bg-white text-brand shadow-soft" : "text-[#60718a]"
            }`}
          >
            <Sparkles size={15} />
            引导生成
          </button>
          <button
            type="button"
            aria-pressed={mode === "existing"}
            onClick={() => changeMode("existing")}
            className={`flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] font-semibold transition ${
              mode === "existing" ? "bg-white text-brand shadow-soft" : "text-[#60718a]"
            }`}
          >
            <Clipboard size={15} />
            已有 JD
          </button>
        </div>

        {mode === "guided" ? (
          <>
        <label className="mt-4 block">
          <span className="text-xs font-semibold text-[#60718a]">
            {isEnglish ? "Company name" : "公司名称（可选）"}
          </span>
          <input
            value={draft.companyName}
            onChange={(event) => updateDraft("companyName", event.target.value)}
            placeholder="例如：某制造科技公司"
            className={`${fieldClass} mt-2 h-11 py-0`}
          />
        </label>

        <div className="mt-4 grid gap-3">
          <EmployerSelect
            label={isEnglish ? "Business scenario" : "业务场景"}
            value={draft.businessContext}
            placeholder="选择当前招聘背景"
            options={employerBusinessContextOptions}
            onChange={(value) => updateDraft("businessContext", value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <EmployerSelect
              label={isEnglish ? "Role direction" : "岗位方向"}
              value={draft.roleTitle}
              placeholder="选择岗位"
              options={employerRoleOptions.map((value) => ({ label: value, value }))}
              onChange={(value) => updateDraft("roleTitle", value)}
            />
            <EmployerSelect
              label={isEnglish ? "Seniority" : "级别"}
              value={draft.seniority}
              placeholder="选择级别"
              options={["中高级", "负责人", "专家", "高管"].map((value) => ({
                label: value,
                value
              }))}
              onChange={(value) => updateDraft("seniority", value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <EmployerSelect
              label={isEnglish ? "Current industry" : "当前行业"}
              value={draft.currentIndustry}
              placeholder="选择行业"
              options={employerIndustryOptions.map((value) => ({ label: value, value }))}
              onChange={(value) => updateDraft("currentIndustry", value)}
            />
            <EmployerSelect
              label={isEnglish ? "Source industries" : "候选人来源"}
              value={draft.targetSources}
              placeholder="选择来源"
              options={employerSourceIndustryOptions.map((value) => ({ label: value, value }))}
              onChange={(value) => updateDraft("targetSources", value)}
            />
          </div>
          <EmployerSelect
            label={isEnglish ? "Hiring goal" : "招聘目标"}
            value={draft.hiringGoal}
            placeholder="选择这个人要解决的问题"
            options={employerHiringGoalOptions.map((value) => ({ label: value, value }))}
            onChange={(value) => updateDraft("hiringGoal", value)}
          />
          <EmployerSelect
            label={isEnglish ? "Expected outcomes" : "阶段结果"}
            value={draft.keyOutcomes}
            placeholder="选择 3-6 个月要看到的结果"
            options={employerOutcomeOptions.map((value) => ({ label: value, value }))}
            onChange={(value) => updateDraft("keyOutcomes", value)}
          />
        </div>

        <button
          type="button"
          disabled={!canGenerate}
          onClick={generateJd}
          className={`${primaryButtonClass} mt-4 flex h-12 w-full items-center justify-center gap-2 px-4`}
        >
          <Sparkles size={17} />
          {isEnglish ? "Generate JD" : "生成 JD 和能力模型"}
        </button>
          </>
        ) : (
          <ExistingJdAnalyzer
            roleTitle={existingRoleTitle}
            companyName={existingCompanyName}
            jdText={existingJdText}
            fileName={existingFileName}
            error={existingJdError}
            profileStatus={profileStatus}
            saving={saving}
            savedJobId={savedJobId}
            canAnalyze={canAnalyzeExistingJd}
            saveMessage={saveMessage}
            profileError={profileError}
            onRoleTitleChange={setExistingRoleTitle}
            onCompanyNameChange={setExistingCompanyName}
            onJdTextChange={(value) => {
              setExistingJdText(value);
              setExistingJdError("");
              setSaveMessage("");
              setSavedJobId("");
              setJdProfile(null);
            }}
            onUpload={handleExistingJdUpload}
            onAnalyze={() => void analyzeExistingJd("", false)}
            onSave={() => void saveExistingJd()}
          />
        )}
      </section>

      {mode === "existing" && jdProfile ? (
        <EmployerJdProfilePanel profile={jdProfile} language={language} />
      ) : null}

      {mode === "guided" ? (
        result ? (
        <>
          <section className={`${surfaceCardClass} mt-4`}>
            <SectionTitle
              icon={<Target size={18} />}
              title={isEnglish ? "Role positioning" : "岗位定位"}
              description={result.positioning}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {result.suggestedTitles.map((title) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => updateDraft("roleTitle", title)}
                  className="rounded-full border border-[#dce5f1] bg-[#f8fbff] px-3 py-1.5 text-[12px] font-semibold text-[#526985]"
                >
                  {title}
                </button>
              ))}
            </div>
          </section>

          <section className={`${surfaceCardClass} mt-4`}>
            <SectionTitle
              icon={<ShieldCheck size={18} />}
              title={isEnglish ? "Competency model" : "能力模型"}
              description={
                isEnglish
                  ? "Separate must-have capability from learnable industry knowledge."
                  : "把必须已有的核心能力，和可入职后补齐的行业知识分开。"
              }
            />
            <div className="mt-4 grid gap-3">
              <EmployerInsightList title="核心能力" items={result.competencies} />
              <EmployerInsightList title="可迁移能力" items={result.transferableAbilities} />
              <EmployerInsightList title="任职要求" items={result.mustHaves} />
              <EmployerInsightList title="加分项" items={result.niceToHaves} />
            </div>
          </section>

          <section className={`${surfaceCardClass} mt-4`}>
            <div className="flex items-start justify-between gap-3">
              <SectionTitle
                icon={<FileText size={18} />}
                title={isEnglish ? "Generated JD" : "生成的 JD"}
                description={
                  isEnglish
                    ? "Ready for posting or further editing."
                    : "可以直接复制发布，也可以保存到岗位列表继续用于匹配和模拟面试。"
                }
              />
              <button
                type="button"
                onClick={() => void copyGeneratedJd()}
                aria-label={isEnglish ? "Copy JD" : "复制 JD"}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-[#dce5f1] bg-white text-brand"
              >
                {copied ? <CheckCircle2 size={17} /> : <Clipboard size={17} />}
              </button>
            </div>
            <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap rounded-[12px] border border-[#e2e9f3] bg-[#f8fbff] p-3 text-[12px] leading-5 text-[#405773]">
              {result.fullText}
            </pre>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={profileStatus === "loading"}
                onClick={() => void generateJdProfile("", false)}
                className={`${outlineActionClass} flex h-11 items-center justify-center gap-2 px-3`}
              >
                <BrainCircuit size={16} />
                {profileStatus === "loading" ? "分析中..." : "生成 Profile"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveGeneratedJd()}
                className={`${secondaryButtonClass} flex h-11 items-center justify-center gap-2 px-3`}
              >
                <Save size={16} />
                {saving ? "保存中..." : savedJobId ? "已保存" : "保存并持久化"}
              </button>
              <button
                type="button"
                onClick={onOpenJobs}
                className={`${outlineActionClass} col-span-2 h-11 px-3`}
              >
                查看岗位列表
              </button>
            </div>
            {saveMessage ? (
              <p className="mt-2 text-xs leading-5 text-[#60718a]">{saveMessage}</p>
            ) : null}
            {profileError ? (
              <p className="mt-2 text-xs leading-5 text-[#c53d52]">{profileError}</p>
            ) : null}
          </section>

          {jdProfile ? <EmployerJdProfilePanel profile={jdProfile} language={language} /> : null}

          <section className={`${surfaceCardClass} mt-4`}>
            <SectionTitle
              icon={<UsersRound size={18} />}
              title={isEnglish ? "Interview validation" : "面试验证重点"}
              description={
                isEnglish
                  ? "Questions and risk checks for cross-industry hiring."
                  : "用于判断候选人是不是真的能把旧经验迁移到新业务。"
              }
            />
            <div className="mt-4 grid gap-3">
              <EmployerInsightList title="结构化问题" items={result.interviewQuestions} />
              <EmployerInsightList title="风险提醒" items={result.riskChecks} />
            </div>
          </section>
        </>
      ) : (
        <section className="mt-4 rounded-[14px] border border-dashed border-[#c9d7eb] bg-[#f8fbff] px-4 py-5 text-center">
          <BriefcaseBusiness className="mx-auto text-brand" size={24} />
          <p className="mt-3 text-sm font-semibold text-ink">
            {isEnglish ? "Start from the business problem" : "从业务问题开始写"}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#60718a]">
            {isEnglish
              ? "The JD will focus on transferable capability, not just industry keywords."
              : "这里生成的 JD 会重点写清楚可迁移能力，而不是只堆行业关键词。"}
          </p>
        </section>
        )
      ) : null}
    </>
  );
}

function ExistingJdAnalyzer({
  roleTitle,
  companyName,
  jdText,
  fileName,
  error,
  profileStatus,
  saving,
  savedJobId,
  canAnalyze,
  saveMessage,
  profileError,
  onRoleTitleChange,
  onCompanyNameChange,
  onJdTextChange,
  onUpload,
  onAnalyze,
  onSave
}: {
  roleTitle: string;
  companyName: string;
  jdText: string;
  fileName: string;
  error: string;
  profileStatus: "idle" | "loading" | "ready" | "error";
  saving: boolean;
  savedJobId: string;
  canAnalyze: boolean;
  saveMessage: string;
  profileError: string;
  onRoleTitleChange: (value: string) => void;
  onCompanyNameChange: (value: string) => void;
  onJdTextChange: (value: string) => void;
  onUpload: (file: File | undefined) => Promise<void>;
  onAnalyze: () => void;
  onSave: () => void;
}) {
  return (
    <div className="mt-4">
      <div className="rounded-[12px] border border-[#dce5f1] bg-[#f8fbff] px-3 py-3 text-[12px] leading-5 text-[#60718a]">
        已经会写 JD 的用户，可以直接粘贴完整岗位描述，或上传 TXT / Markdown 文本文件，然后让后端生成 JD Profile。
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-semibold text-[#60718a]">岗位名称（可选）</span>
          <input
            value={roleTitle}
            onChange={(event) => onRoleTitleChange(event.target.value)}
            placeholder="例如：销售经理"
            className={`${fieldClass} mt-2 h-11 py-0`}
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#60718a]">公司名称（可选）</span>
          <input
            value={companyName}
            onChange={(event) => onCompanyNameChange(event.target.value)}
            placeholder="例如：某科技公司"
            className={`${fieldClass} mt-2 h-11 py-0`}
          />
        </label>
      </div>

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-[#60718a]">粘贴已有 JD</span>
        <textarea
          value={jdText}
          onChange={(event) => onJdTextChange(event.target.value)}
          rows={8}
          placeholder="直接粘贴完整 JD：岗位概述、职责、要求、加分项等"
          className={`${textAreaClass} mt-2 min-h-48 resize-none`}
        />
      </label>

      <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-dashed border-[#b9cce8] bg-white px-4 py-3">
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#eef6ff] text-brand">
            <Upload size={17} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">
              {fileName || "上传 JD 文本文件"}
            </span>
            <span className="mt-0.5 block text-xs text-[#71819a]">TXT / Markdown</span>
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold text-brand">选择文件</span>
        <input
          type="file"
          accept=".txt,.md,.markdown,text/plain,text/markdown"
          className="hidden"
          onChange={(event) => {
            void onUpload(event.currentTarget.files?.[0]);
            event.currentTarget.value = "";
          }}
        />
      </label>

      {error || profileError ? (
        <p className="mt-2 text-xs leading-5 text-[#c53d52]">{error || profileError}</p>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!canAnalyze || profileStatus === "loading"}
          onClick={onAnalyze}
          className={`${primaryButtonClass} flex h-12 items-center justify-center gap-2 px-3`}
        >
          <BrainCircuit size={16} />
          {profileStatus === "loading" ? "分析中..." : "分析 JD Profile"}
        </button>
        <button
          type="button"
          disabled={!canAnalyze || saving}
          onClick={onSave}
          className={`${secondaryButtonClass} flex h-12 items-center justify-center gap-2 px-3`}
        >
          <Save size={16} />
          {saving ? "保存中..." : savedJobId ? "已保存" : "保存并持久化"}
        </button>
      </div>

      {saveMessage ? (
        <p className="mt-2 text-xs leading-5 text-[#60718a]">{saveMessage}</p>
      ) : null}
    </div>
  );
}

function EmployerSelect({
  label,
  value,
  placeholder,
  options,
  onChange
}: {
  label: string;
  value: string;
  placeholder: string;
  options: Array<{ label: string; value: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-[#60718a]">{label}</span>
      <span className="relative mt-2 block">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full appearance-none rounded-[12px] border border-line bg-white pl-3 pr-9 text-[13px] font-semibold text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#71819a]"
          size={16}
        />
      </span>
    </label>
  );
}

function EmployerJdProfilePanel({
  profile,
  language
}: {
  profile: JobDescriptionProfile;
  language: "zh" | "en";
}) {
  const isEnglish = language === "en";
  const analysis = profile.analysis;
  const profileSummary = [
    localizeCoreFunction(analysis.core_function, language),
    localizeSeniority(analysis.seniority || analysis.level, language),
    localizeJobType(analysis.employment_type, language),
    analysis.location
  ]
    .filter(Boolean)
    .join(" · ");
  const responsibilityItems = analysis.responsibilities.slice(0, 4);
  const requirementItems = analysis.requirements.slice(0, 6).map((item) => {
    const tags = [item.category, item.priority].filter(Boolean).join(" · ");
    return tags ? `${item.name}（${tags}）` : item.name;
  });
  const keywordItems = analysis.compound_terms.slice(0, 8);

  return (
    <section className={`${surfaceCardClass} mt-4`}>
      <SectionTitle
        icon={<BrainCircuit size={18} />}
        title={isEnglish ? "JD Profile" : "JD Profile"}
        description={
          profileSummary ||
          (isEnglish
            ? "Structured profile generated from the JD."
            : "后端已把这份 JD 解析成结构化岗位画像。")
        }
      />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <MiniStat label={isEnglish ? "Requirements" : "要求"} value={analysis.requirements.length} />
        <MiniStat label={isEnglish ? "Keywords" : "关键词"} value={analysis.compound_terms.length} />
      </div>
      <div className="mt-4 grid gap-3">
        {responsibilityItems.length ? (
          <EmployerInsightList
            title={isEnglish ? "Responsibilities" : "解析职责"}
            items={responsibilityItems}
          />
        ) : null}
        {requirementItems.length ? (
          <EmployerInsightList
            title={isEnglish ? "Requirements" : "解析要求"}
            items={requirementItems}
          />
        ) : null}
        {keywordItems.length ? (
          <div className="rounded-[12px] border border-[#e2e9f3] bg-[#f8fbff] p-3">
            <p className="text-[13px] font-bold text-ink">
              {isEnglish ? "Profile keywords" : "岗位关键词"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {keywordItems.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[#dce5f1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#526985]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function EmployerInsightList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[12px] border border-[#e2e9f3] bg-[#f8fbff] p-3">
      <p className="text-[13px] font-bold text-ink">{title}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-[12px] leading-5 text-[#526985]">
            <CheckCircle2 className="mt-0.5 shrink-0 text-brand" size={14} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FlowHeading({
  current,
  title,
  description,
  onBack,
  language = "zh"
}: {
  current: number;
  title: string;
  description: string;
  onBack: () => void;
  language?: "zh" | "en";
}) {
  const isEnglish = language === "en";

  return (
    <div>
      <div className="relative flex h-11 items-center justify-center">
        <button
          type="button"
          onClick={onBack}
          aria-label={isEnglish ? "Back" : "返回"}
          className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
        >
          <ChevronLeft size={22} />
        </button>
        <p className="text-[17px] font-semibold text-ink">
          {isEnglish ? "AI Mock Interview" : "AI 模拟面试"}
        </p>
      </div>
      <div className="mt-6">
        <div className="flex items-center justify-between text-[13px] font-medium text-[#50607a]">
          <span>
            {isEnglish
              ? `Step ${current} of ${prepareSteps.length}`
              : `第 ${current} 步，共 ${prepareSteps.length} 步`}
          </span>
          <span>{Math.round((current / prepareSteps.length) * 100)}%</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]" aria-hidden="true">
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-300"
            style={{ width: `${(current / prepareSteps.length) * 100}%` }}
          />
        </div>
      </div>
      <h2 className="mt-8 text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-ink">
        {title}
      </h2>
      <p className="mt-3 text-[14px] leading-6 text-muted">{description}</p>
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
    <div className="flex min-h-[76px] items-center gap-3 px-2 py-3">
      <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-[16px] bg-[#f4f7fd] text-brand">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-[12px] leading-5 text-[#6a7f99]">{description}</span>
      </span>
    </div>
  );
}

function IntroFeatureIcon({ position }: { position: "left" | "center" | "right" }) {
  const positions = {
    left: "0% 50%",
    center: "50% 50%",
    right: "100% 50%"
  };

  return (
    <span
      aria-hidden="true"
      className="block h-full w-full bg-no-repeat"
      style={{
        backgroundImage: `url(${interviewFeatureIcons})`,
        backgroundPosition: positions[position],
        backgroundSize: "300% 100%"
      }}
    />
  );
}

function ResumePreviewSheet({
  cv,
  isSelected,
  language,
  onClose
}: {
  cv: CandidateCV;
  isSelected: boolean;
  language: "zh" | "en";
  onClose: () => void;
}) {
  const isEnglish = language === "en";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102a4c]/35 md:absolute">
      <button
        type="button"
        aria-label={isEnglish ? "Close resume preview" : "关闭简历预览"}
        onClick={onClose}
        className="absolute inset-0"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-preview-title"
        className="relative flex max-h-[88%] w-full flex-col rounded-t-[24px] bg-white px-5 pb-6 pt-4 shadow-[0_-18px_50px_rgba(16,42,76,0.16)]"
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[#dce5f2]" aria-hidden="true" />
        <header className="relative mt-3 flex min-h-10 shrink-0 items-center justify-center">
          <h2 id="resume-preview-title" className="text-[17px] font-semibold text-ink">
            {isEnglish ? "Resume preview" : "查看简历"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? "Close" : "关闭"}
            className="absolute right-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
          >
            <X size={22} />
          </button>
        </header>

        <div className="mt-4 shrink-0 rounded-[14px] border border-[#e2e9f3] bg-[#f6f8fc] p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-white text-brand shadow-soft">
              <FileText size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="max-w-full truncate text-sm font-semibold text-ink">{cv.title}</h3>
                {isSelected ? (
                  <span className="rounded-full bg-[#e7f0ff] px-2 py-1 text-[10px] font-semibold text-brand">
                    {isEnglish ? "In use" : "本次使用"}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 truncate text-xs text-muted">
                {cv.source_filename || (isEnglish ? "Saved text resume" : "系统保存的文本简历")}
              </p>
              <p className="mt-1 text-[11px] text-[#8795aa]">
                {isEnglish ? "Updated" : "更新于"} {formatDate(cv.updated_at)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-[14px] border border-[#e2e9f3] bg-white p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <pre className="whitespace-pre-wrap break-words font-sans text-[13px] leading-6 text-[#50607a]">
            {cv.content || (isEnglish ? "No resume content is available." : "暂无可预览的简历内容。")}
          </pre>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={`${primaryButtonClass} mt-3 h-12 w-full shrink-0 px-5`}
        >
          {isEnglish ? "Close" : "确认无误"}
        </button>
      </section>
    </div>
  );
}

function RenameResumeSheet({
  cv,
  language,
  onCancel,
  onConfirm
}: {
  cv: CandidateCV;
  language: "zh" | "en";
  onCancel: () => void;
  onConfirm: (title: string) => Promise<boolean>;
}) {
  const isEnglish = language === "en";
  const [title, setTitle] = useState(cv.title);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submitRename() {
    const nextTitle = title.trim();
    if (!nextTitle) {
      setError(isEnglish ? "Enter a resume name." : "请填写简历名称。");
      return;
    }
    setSaving(true);
    setError("");
    const renamed = await onConfirm(nextTitle);
    setSaving(false);
    if (!renamed) {
      setError(isEnglish ? "Rename failed. Please try again." : "重命名失败，请稍后重试。");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102a4c]/35 md:absolute">
      <button
        type="button"
        aria-label={isEnglish ? "Cancel rename" : "取消重命名"}
        className="absolute inset-0"
        onClick={saving ? undefined : onCancel}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-resume-title"
        className="safe-bottom relative w-full rounded-t-[24px] bg-white px-5 pb-5 pt-3 shadow-[0_-18px_50px_rgba(16,42,76,0.18)]"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#d7dfeb]" aria-hidden="true" />
        <span className="mx-auto mt-5 grid h-12 w-12 place-items-center rounded-full bg-cloud text-brand">
          <Pencil size={22} />
        </span>
        <h2 id="rename-resume-title" className="mt-3 text-center text-[19px] font-bold text-ink">
          {isEnglish ? "Rename resume" : "重命名简历"}
        </h2>
        <label className="mt-5 block">
          <span className="text-xs font-semibold text-[#50607a]">
            {isEnglish ? "Resume name" : "简历名称"}
          </span>
          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setError("");
            }}
            maxLength={255}
            autoFocus
            className={`${fieldClass} mt-2`}
          />
        </label>
        {error ? <p className="mt-2 text-xs leading-5 text-[#c53d52]">{error}</p> : null}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="h-12 rounded-[14px] border border-[#dce5f1] bg-white text-sm font-semibold text-ink disabled:text-slate-400"
          >
            {isEnglish ? "Cancel" : "取消"}
          </button>
          <button
            type="button"
            onClick={() => void submitRename()}
            disabled={saving}
            className={`${primaryButtonClass} h-12 px-4`}
          >
            {saving ? (isEnglish ? "Saving..." : "保存中...") : isEnglish ? "Save" : "保存"}
          </button>
        </div>
      </section>
    </div>
  );
}

function DeleteResumeConfirmation({
  cv,
  language,
  onCancel,
  onConfirm
}: {
  cv: CandidateCV;
  language: "zh" | "en";
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const isEnglish = language === "en";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102a4c]/35 md:absolute">
      <button
        type="button"
        aria-label={isEnglish ? "Cancel delete" : "取消删除"}
        className="absolute inset-0"
        onClick={onCancel}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-resume-title"
        className="safe-bottom relative w-full rounded-t-[24px] bg-white px-5 pb-5 pt-3 shadow-[0_-18px_50px_rgba(16,42,76,0.18)]"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#d7dfeb]" aria-hidden="true" />
        <span className="mx-auto mt-5 grid h-12 w-12 place-items-center rounded-full bg-[#fff1f3] text-[#c94b5d]">
          <Trash2 size={22} />
        </span>
        <h2 id="delete-resume-title" className="mt-3 text-center text-[19px] font-bold text-ink">
          {isEnglish ? "Delete this resume?" : "删除这份简历？"}
        </h2>
        <p className="mt-2 truncate text-center text-sm font-semibold text-[#50607a]">{cv.title}</p>
        <p className="mt-2 text-center text-sm leading-6 text-muted">
          {isEnglish
            ? "It will no longer appear in your resume list."
            : "删除后，这份简历将不再出现在简历列表中。"}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-12 rounded-[14px] border border-[#dce5f1] bg-white text-sm font-semibold text-ink"
          >
            {isEnglish ? "Cancel" : "取消"}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-12 rounded-[14px] bg-[#d94f62] text-sm font-semibold text-white shadow-[0_8px_18px_rgba(217,79,98,0.2)]"
          >
            {isEnglish ? "Delete resume" : "删除简历"}
          </button>
        </div>
      </section>
    </div>
  );
}

function ProfileSelectorCard({
  profiles,
  selectedProfileId,
  selectedCv,
  generating,
  language,
  onSelectProfile,
  onGenerateProfile,
  onUpdateSelectedProfile
}: {
  profiles: CandidateProfile[];
  selectedProfileId: string;
  selectedCv: CandidateCV | null;
  generating: boolean;
  language: "zh" | "en";
  onSelectProfile: (profileId: string) => void;
  onGenerateProfile: () => void;
  onUpdateSelectedProfile: () => void;
}) {
  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) || null;
  const [profileDetailOpen, setProfileDetailOpen] = useState(false);
  return (
    <section className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
          <UserRound size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-ink">选择本次面试使用的个人档案</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            这里选中的档案会作为默认 profile，用于后续匹配评估和模拟面试。
          </p>
        </div>
      </div>

      {profiles.length ? (
        <div className="mt-3 space-y-2">
          {profiles.map((item) => {
            const selected = item.id === selectedProfileId;
            const sourceCvTitles = item.source_cv_ids
              .map((cvId) => (selectedCv?.id === cvId ? selectedCv.title : cvId))
              .slice(0, 2);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectProfile(item.id)}
                className={`w-full rounded-[12px] border px-3 py-3 text-left transition ${
                  selected ? "border-brand bg-cloud" : "border-[#e2e9f3] bg-[#f8fbff]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {getProfileDisplayName(item)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">
                      {item.summary || item.headline || "已根据简历生成个人档案。"}
                    </p>
                    <p className="mt-1 text-[11px] text-[#8795aa]">
                      {sourceCvTitles.length
                        ? `来源：${sourceCvTitles.join("、")}`
                        : "来源：未绑定简历"} · 更新于 {formatDate(item.updated_at)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                      selected ? "bg-white text-brand" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {selected ? "默认" : "设为默认"} · {Math.round(item.completeness_score * 100)}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-3 rounded-[12px] bg-[#f8fbff] px-3 py-3 text-xs leading-5 text-muted">
          当前还没有个人档案。先用这份简历生成一个，后续可以继续新增不同方向的档案。
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!selectedCv || generating}
          onClick={onGenerateProfile}
          className={`${outlineActionClass} h-10 px-3`}
        >
          {generating ? "生成中..." : "新建档案"}
        </button>
        <button
          type="button"
          disabled={!selectedCv || !selectedProfile || generating}
          onClick={onUpdateSelectedProfile}
          className={`${outlineActionClass} h-10 px-3`}
        >
          更新当前档案
        </button>
      </div>
      {selectedProfile ? (
        <button
          type="button"
          onClick={() => setProfileDetailOpen(true)}
          className={`${primaryButtonClass} mt-2 flex h-10 w-full items-center justify-center gap-2 px-3`}
        >
          <Eye size={15} />
          查看当前 Profile
        </button>
      ) : null}
      {selectedProfile && profileDetailOpen ? (
        <ProfileDetailSheet
          profile={selectedProfile}
          language={language}
          onClose={() => setProfileDetailOpen(false)}
        />
      ) : null}
    </section>
  );
}

function getProfileDisplayName(profile: CandidateProfile) {
  const sourceTitle = profile.source_records?.find((record) => {
    if (!record || typeof record !== "object") return false;
    return "title" in record && Boolean((record as { title?: unknown }).title);
  }) as { title?: string } | undefined;
  let targetRole = "";
  if (
    profile.career_preferences &&
    typeof profile.career_preferences === "object" &&
    "target_roles" in profile.career_preferences &&
    Array.isArray((profile.career_preferences as { target_roles?: unknown }).target_roles)
  ) {
    targetRole = (profile.career_preferences as { target_roles: string[] }).target_roles[0] || "";
  }
  return profile.headline || sourceTitle?.title || targetRole || "个人档案";
}

function MobileProfileCard({
  profile,
  selectedCv,
  language,
  generating,
  error,
  completionDrafts,
  onDraftChange,
  onSubmitCompletion,
  savingCompletion
}: {
  profile: CandidateProfile | null;
  selectedCv: CandidateCV | null;
  language: "zh" | "en";
  generating: boolean;
  error: string | null;
  completionDrafts: Record<string, string>;
  onDraftChange: (questionId: string, value: string) => void;
  onSubmitCompletion: () => void;
  savingCompletion: boolean;
}) {
  const [questionsExpanded, setQuestionsExpanded] = useState(false);
  const [profileDetailOpen, setProfileDetailOpen] = useState(false);
  const isEnglish = language === "en";
  const usesSelectedCv = Boolean(
    profile && selectedCv && profile.source_cv_ids.includes(selectedCv.id)
  );
  const currentProfile = profile;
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
              <h2 className="text-[15px] font-semibold text-ink">
                {isEnglish ? "Candidate profile" : "个人资料"}
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                {usesSelectedCv
                  ? isEnglish
                    ? "This profile is linked to the selected resume."
                    : "当前档案已关联本次选择的简历。"
                  : isEnglish
                    ? "This profile may come from another resume or target direction."
                    : "当前档案可能来自另一份简历或另一个求职方向。"}
              </p>
            </div>
            {generating || profile ? (
              <span className="shrink-0 rounded-full bg-cloud px-2.5 py-1 text-[11px] font-semibold text-brand">
                {generating
                  ? isEnglish
                    ? "Updating"
                    : "更新中"
                  : currentProfile
                    ? isEnglish
                      ? `${completeness}% complete`
                      : `完整度 ${completeness}%`
                    : isEnglish
                      ? "Update needed"
                      : "待更新"}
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
                {generating
                  ? isEnglish
                    ? "Reading the current resume"
                    : "正在读取当前简历"
                  : isEnglish
                    ? "Profile synced with the current resume"
                    : "个人资料已与当前简历同步"}
              </p>
            </div>
          ) : selectedCv ? (
            <p className="mt-3 text-[11px] leading-5 text-muted">
              {generating
                ? isEnglish
                  ? "Building your profile from the current resume..."
                  : "正在根据当前简历生成个人资料..."
                : isEnglish
                  ? "The current resume has not been synced to your profile"
                  : "当前简历尚未同步到个人资料"}
            </p>
          ) : null}
        </div>
      </div>

      {generating ? (
        <div
          role="status"
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-cloud text-sm font-semibold text-brand"
        >
          <RefreshCw className="animate-spin" size={16} />
          {language === "en"
            ? "Syncing this resume..."
            : "正在根据这份简历同步个人资料..."}
        </div>
      ) : null}

      {currentProfile ? (
        <div className="mt-4 rounded-[12px] bg-[#f6f8fc] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">
              {localizeProfileHeadline(currentProfile.headline, language)}
            </h3>
            {currentProfile.years_of_experience != null ? (
              <span className="rounded-full bg-white px-2 py-1 text-[11px] font-medium text-muted">
                {language === "en"
                  ? `${currentProfile.years_of_experience} years of experience`
                  : `${currentProfile.years_of_experience} 年经验`}
              </span>
            ) : null}
          </div>
          {getLocalizedProfileSummary(currentProfile, language) ? (
            <p className="mt-2 line-clamp-3 text-xs leading-5 text-[#66758c]">
              {getLocalizedProfileSummary(currentProfile, language)}
            </p>
          ) : null}
          {getLocalizedProfileSkillNames(currentProfile, language).length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {getLocalizedProfileSkillNames(currentProfile, language).map((skill) => (
                <span
                  key={skill}
                  className="rounded-[8px] border border-[#e2e9f3] bg-white px-2 py-1 text-[11px] font-medium text-[#50607a]"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setProfileDetailOpen(true)}
            className={`${outlineActionClass} mt-3 flex h-10 w-full items-center justify-center gap-2 px-3`}
          >
            <Eye size={15} />
            {isEnglish ? "View profile" : "查看 Profile"}
          </button>
        </div>
      ) : null}
      {currentProfile && profileDetailOpen ? (
        <ProfileDetailSheet
          profile={currentProfile}
          language={language}
          onClose={() => setProfileDetailOpen(false)}
        />
      ) : null}

      {pendingQuestions.length ? (
        <div className="mt-4 border-t border-[#e5ebf4] pt-4">
          <button
            type="button"
            aria-expanded={questionsExpanded}
            aria-controls="profile-completion-questions"
            onClick={() => setQuestionsExpanded((expanded) => !expanded)}
            className="flex w-full items-center justify-between gap-3 rounded-[10px] text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-amber-600" size={16} />
              <h3 className="text-sm font-semibold text-ink">
                {language === "en" ? "Additional questions" : "补充问题"}
              </h3>
            </div>
            <span className="flex items-center gap-2 text-xs font-medium text-muted">
              {language === "en"
                ? `${pendingQuestions.length} ${
                    pendingQuestions.length === 1 ? "item" : "items"
                  }`
                : `${pendingQuestions.length} 项`}
              <ChevronDown
                size={17}
                className={`transition-transform ${questionsExpanded ? "rotate-180" : ""}`}
              />
            </span>
          </button>

          {questionsExpanded ? (
            <div id="profile-completion-questions">
              <div className="mt-3 space-y-3">
                {pendingQuestions.map((question) => (
                  <label key={question.id} className="block">
                    <span className="text-xs leading-5 text-[#50607a]">
                      {localizeProfileQuestion(question.question, language)}
                    </span>
                    <textarea
                      value={completionDrafts[question.id] || ""}
                      onChange={(event) => onDraftChange(question.id, event.target.value)}
                      rows={2}
                      placeholder={
                        language === "en" ? "Add your actual situation" : "填写你的实际情况"
                      }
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
                {savingCompletion
                  ? language === "en"
                    ? "Saving..."
                    : "正在保存..."
                  : language === "en"
                    ? "Save additional information"
                    : "保存补充信息"}
              </button>
            </div>
          ) : null}
        </div>
      ) : currentProfile && completeness < 100 ? (
        <p className="mt-4 border-t border-[#e5ebf4] pt-3 text-xs leading-5 text-muted">
          {isEnglish
            ? "There are no new questions. You can refresh the profile from the current resume."
            : "暂时没有新的补充问题，可以从当前简历重新更新个人资料。"}
        </p>
      ) : currentProfile ? (
        <p className="mt-4 flex items-center gap-2 border-t border-[#e5ebf4] pt-3 text-xs text-[#16875f]">
          <CheckCircle2 size={15} />
          {isEnglish ? "Profile complete" : "个人资料已完善"}
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 text-xs leading-5 text-amber-700">
          {isEnglish
            ? "The profile could not be updated. Please try again later."
            : "个人资料暂时无法更新，请稍后重试。"}
        </p>
      ) : null}
    </section>
  );
}

function containsChineseText(value?: string | null) {
  return Boolean(value && /[\u3400-\u9fff]/u.test(value));
}

const profileSkillLabelsZh: Record<string, string> = {
  "document management": "文档管理",
  "interpersonal and written communication": "人际与书面沟通",
  "written communication": "书面沟通",
  "verbal communication": "口头沟通",
  communication: "沟通能力",
  "team collaboration": "团队协作",
  teamwork: "团队协作",
  "client relations": "客户关系维护",
  "customer relations": "客户关系维护",
  "customer service": "客户服务",
  "problem-solving": "问题解决",
  "problem solving": "问题解决",
  "project leadership": "项目领导力",
  leadership: "领导力",
  "project management": "项目管理",
  "time management": "时间管理",
  "stakeholder management": "利益相关方管理",
  "relationship building": "关系维护",
  "attention to detail": "细节关注",
  "event management": "活动管理",
  "office administration": "办公室行政",
  "administrative support": "行政支持",
  "data entry": "数据录入",
  "ms office": "Office 办公软件",
  "microsoft office": "Office 办公软件",
  english: "英语",
  mandarin: "普通话",
  cantonese: "粤语"
};

const profileTechnicalSkillNames = /^(aws|azure|gcp|docker|kubernetes|terraform|python|java|javascript|typescript|react|vue|angular|node(?:\.js)?|sql|mysql|postgresql|mongodb|git|github|figma|power bi|tableau|excel)$/i;

function localizeProfileSkillName(value: string, language: "zh" | "en") {
  const skill = value.trim();
  if (!skill || language === "en" || containsChineseText(skill)) return skill;
  return profileSkillLabelsZh[skill.toLowerCase()] ||
    (profileTechnicalSkillNames.test(skill) ? skill : "");
}

function getLocalizedProfileSkillNames(
  profile: CandidateProfile,
  language: "zh" | "en"
) {
  const localized = profile.skills
    .map((skill) => localizeProfileSkillName(skill.name, language))
    .filter(Boolean);
  return Array.from(new Set(localized)).slice(0, 8);
}

function localizeProfileHeadline(
  value: string | null | undefined,
  language: "zh" | "en"
) {
  const headline = value?.trim();
  if (language === "en") return headline || "Candidate profile";
  if (!headline) return "个人经历概览";
  if (containsChineseText(headline)) return headline;

  const headlineLabels: Record<string, string> = {
    "backend engineer": "后端工程师",
    "frontend engineer": "前端工程师",
    "full stack engineer": "全栈工程师",
    "full-stack engineer": "全栈工程师",
    "software engineer": "软件工程师",
    "devops engineer": "DevOps 工程师",
    "data analyst": "数据分析师",
    "business analyst": "业务分析师",
    "project manager": "项目经理",
    "product manager": "产品经理",
    "administrative assistant": "行政助理",
    "customer service representative": "客户服务专员",
    candidate: "个人经历概览"
  };

  return headlineLabels[headline.toLowerCase()] || "个人经历概览";
}

function getLocalizedProfileSummary(
  profile: CandidateProfile,
  language: "zh" | "en"
) {
  const summary = profile.summary?.trim() || "";
  if (language === "en") return summary;
  if (containsChineseText(summary)) return summary;

  const skillNames = getLocalizedProfileSkillNames(profile, language).slice(0, 4);
  const experienceText =
    profile.years_of_experience != null
      ? `已根据当前简历整理 ${profile.years_of_experience} 年相关经验`
      : "已根据当前简历整理个人经历";

  return skillNames.length
    ? `${experienceText}，重点技能包括 ${skillNames.join("、")}。`
    : `${experienceText}，可继续补充经历和求职方向。`;
}

function buildCandidateProfileResume(profile: CandidateProfile) {
  const skillNames = profile.skills.map((skill) => skill.name).filter(Boolean).join(", ");
  const sections = [
    profile.headline ? `Headline: ${profile.headline}` : "",
    profile.summary ? `Summary: ${profile.summary}` : "",
    profile.years_of_experience != null
      ? `Years of experience: ${profile.years_of_experience}`
      : "",
    skillNames ? `Skills: ${skillNames}` : "",
    profile.experiences.length
      ? `Experience: ${profile.experiences
          .map((item) => JSON.stringify(item))
          .slice(0, 3)
          .join("\n")}`
      : "",
    profile.projects.length
      ? `Projects: ${profile.projects
          .map((item) => JSON.stringify(item))
          .slice(0, 3)
          .join("\n")}`
      : "",
    profile.education.length
      ? `Education: ${profile.education
          .map((item) => JSON.stringify(item))
          .slice(0, 2)
          .join("\n")}`
      : ""
  ];
  return sections.filter(Boolean).join("\n\n") || getProfileDisplayName(profile);
}

function localizeProfileQuestion(value: string, language: "zh" | "en" = "zh") {
  const normalizedValue = value.replace(/\s+/g, " ").trim();
  if (language === "en") return normalizedValue;

  const questions: Record<string, string> = {
    "What roles are you targeting next, and which ones are lower priority?":
      "你接下来主要考虑哪些岗位？哪些岗位的优先级较低？",
    "What work modes and locations are acceptable for you?":
      "你可以接受哪些工作方式和工作地点？",
    "Which project best shows your ownership, and what measurable result did it produce?":
      "哪个项目最能体现你的责任担当？它取得了哪些可量化的结果？",
    "Can you add your LinkedIn profile export or URL so we can cross-check dates, skills, and summary wording?":
      "可以补充你的 LinkedIn 个人资料链接或导出文件吗？这有助于核对经历时间、技能和个人简介。",
    "Do you have a previous cover letter or application you liked?":
      "你是否有比较满意的求职信或过往申请材料？如有，请说明它的内容或特点。",
    "Which past applications got interviews, rejections, or no response, and what feedback did you receive?":
      "你过去投递的申请中，哪些获得了面试、被拒绝或没有回复？你收到过哪些反馈？",
    "Do you have reference letters or manager quotes that describe how you work?":
      "你是否有推荐信，或前任经理对你工作方式的评价？"
  };
  if (questions[normalizedValue]) return questions[normalizedValue];

  if (/linkedin/i.test(normalizedValue)) {
    return "可以补充你的 LinkedIn 个人资料链接或导出文件吗？这有助于核对经历时间、技能和个人简介。";
  }
  if (/cover letter|previous application|application you liked/i.test(normalizedValue)) {
    return "你是否有比较满意的求职信或过往申请材料？如有，请说明它的内容或特点。";
  }
  if (/work authori[sz]ation|visa|citizenship/i.test(normalizedValue)) {
    return "请说明你目前的工作许可或签证情况，以及是否存在申请限制。";
  }
  if (/salary|compensation|pay range/i.test(normalizedValue)) {
    return "你对薪资或整体待遇有什么期望？";
  }
  if (/notice period|start date|availability/i.test(normalizedValue)) {
    return "你最早什么时候可以开始工作？是否需要提前通知当前雇主？";
  }
  if (/past applications|got interviews|rejections|no response|feedback did you receive/i.test(normalizedValue)) {
    return "你过去投递的申请中，哪些获得了面试、被拒绝或没有回复？你收到过哪些反馈？";
  }
  if (/reference letters|manager quotes|describe how you work/i.test(normalizedValue)) {
    return "你是否有推荐信，或前任经理对你工作方式的评价？";
  }

  return normalizedValue || "请补充你的实际情况。";
}

function SettingChoiceCard({
  icon,
  label,
  value,
  options,
  columns = 2,
  onChange
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  options: Array<{ value: string; label: string; description?: string }>;
  columns?: 2 | 3;
  onChange: (value: string) => void;
}) {
  const hasDescriptions = options.some((option) => Boolean(option.description));

  return (
    <div className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
      <div className="flex items-center gap-3 text-sm font-semibold text-ink">
        <span className="text-brand">{icon}</span>
        {label}
      </div>
      <div className={`mt-3 grid gap-2 ${columns === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={`flex ${hasDescriptions ? "h-[64px] flex-col gap-1" : "h-10 gap-1.5"} items-center justify-center rounded-[12px] border text-sm font-semibold transition active:scale-[0.98] ${
                selected
                  ? "border-brand bg-cloud text-brand"
                  : "border-[#e5ebf4] bg-[#f8faff] text-muted"
              }`}
            >
              <span className="flex items-center justify-center gap-1">
                <CheckCircle2
                  className={selected ? "text-brand" : "text-slate-300"}
                  size={15}
                />
                {option.label}
              </span>
              {hasDescriptions ? (
                option.description ? (
                  <span className="rounded-full bg-[#dfeaff] px-2 py-0.5 text-[10px] font-semibold leading-4 text-brand">
                    {option.description}
                  </span>
                ) : (
                  <span aria-hidden="true" className="h-5" />
                )
              ) : null}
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
  loadingApplicationDetail,
  loadingFitDetail,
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
                            支持粘贴文本，或上传 PDF / Word / TXT / MD 文件。
                          </p>
                        </div>
                        <label className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-line bg-white text-slate-600">
                          <Upload size={16} />
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.txt,.md,.markdown,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown"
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
                              {getJobTitle(job, "zh")}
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
                          generating={generatingFit}
                          loadingDetail={loadingFitDetail}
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
                        loadingDetail={loadingApplicationDetail}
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

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[12px] border border-[#e2e9f3] bg-[#f8fbff] px-3 py-2 text-center">
      <p className="text-[11px] font-semibold text-[#71819a]">{label}</p>
      <p className="mt-1 text-[17px] font-bold text-ink">{value}</p>
    </div>
  );
}

function CompactProfilePicker({
  profiles,
  selectedProfileId,
  language,
  onSelectProfile
}: {
  profiles: CandidateProfile[];
  selectedProfileId: string;
  language: "zh" | "en";
  onSelectProfile: (profileId: string) => void;
}) {
  const selectedProfile = profiles.find((item) => item.id === selectedProfileId) || null;
  const isEnglish = language === "en";
  const [profileDetailOpen, setProfileDetailOpen] = useState(false);

  return (
    <div className="mt-4 space-y-3">
      {profiles.length ? (
        <label className="block">
          <span className="text-xs font-semibold text-[#60718a]">
            {isEnglish ? "Default profile" : "默认 Profile"}
          </span>
          <select
            value={selectedProfileId}
            onChange={(event) => onSelectProfile(event.target.value)}
            className={`${fieldClass} mt-2`}
          >
            {profiles.map((item) => (
              <option key={item.id} value={item.id}>
                {getProfileDisplayName(item)} · {Math.round(item.completeness_score * 100)}%
              </option>
            ))}
          </select>
        </label>
      ) : (
        <div className="rounded-[12px] border border-dashed border-[#dce5f1] bg-[#f8fbff] px-3 py-4 text-center text-xs leading-5 text-muted">
          {isEnglish
            ? "No profile yet. Go to the profile page to upload a CV and generate one."
            : "还没有 profile。请到个人页面上传 CV 并生成 profile。"}
        </div>
      )}

      {selectedProfile ? (
        <div className="rounded-[12px] border border-[#dce5f1] bg-[#f8fbff] p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {getProfileDisplayName(selectedProfile)}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">
                {getLocalizedProfileSummary(selectedProfile, language) ||
                  (isEnglish ? "Selected for this workspace." : "当前工作页已使用这个 profile。")}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-brand">
              {Math.round(selectedProfile.completeness_score * 100)}%
            </span>
          </div>
          {getLocalizedProfileSkillNames(selectedProfile, language).length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {getLocalizedProfileSkillNames(selectedProfile, language).slice(0, 6).map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-[#50607a]"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setProfileDetailOpen(true)}
            className={`${outlineActionClass} mt-3 flex h-10 w-full items-center justify-center gap-2 px-3`}
          >
            <Eye size={15} />
            {isEnglish ? "View profile" : "查看 Profile"}
          </button>
        </div>
      ) : null}

      {selectedProfile && profileDetailOpen ? (
        <ProfileDetailSheet
          profile={selectedProfile}
          language={language}
          onClose={() => setProfileDetailOpen(false)}
        />
      ) : null}
    </div>
  );
}

function ProfileDetailSheet({
  profile,
  language,
  onClose
}: {
  profile: CandidateProfile;
  language: "zh" | "en";
  onClose: () => void;
}) {
  const isEnglish = language === "en";
  const richProfile = profile as CandidateProfile & {
    internships?: unknown[];
    activities?: unknown[];
    quality_signals?: unknown[];
  };
  const skillNames = getLocalizedProfileSkillNames(profile, language);
  const pendingQuestions = profile.completion_questions.filter((question) => !question.answered);
  const identity = asProfileRecord(profile.identity);
  const identityItems = identity
    ? [
        { label: isEnglish ? "Name" : "姓名", value: readProfileString(identity, "name") },
        { label: isEnglish ? "Email" : "邮箱", value: readProfileString(identity, "email") },
        { label: isEnglish ? "Phone" : "电话", value: readProfileString(identity, "phone") },
        { label: isEnglish ? "Location" : "所在地", value: readProfileString(identity, "location") },
        {
          label: isEnglish ? "Languages" : "语言",
          value: readProfileStringList(identity, "languages").join("、")
        },
        {
          label: "LinkedIn",
          value: readProfileString(identity, "linkedin_url")
        },
        {
          label: "GitHub",
          value: readProfileString(identity, "github_url")
        }
      ].filter((item) => item.value)
    : [];

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-[#102a4c]/35">
      <button
        type="button"
        aria-label={isEnglish ? "Close profile detail" : "关闭 Profile 详情"}
        onClick={onClose}
        className="absolute inset-0"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-detail-title"
        className="safe-bottom relative flex max-h-[88%] w-full flex-col rounded-t-[24px] bg-white px-5 pb-5 pt-3 shadow-[0_-18px_50px_rgba(16,42,76,0.18)]"
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[#d7dfeb]" aria-hidden="true" />
        <header className="relative mt-3 flex min-h-10 shrink-0 items-center justify-center">
          <h2 id="profile-detail-title" className="text-[17px] font-semibold text-ink">
            {isEnglish ? "Profile detail" : "Profile 详情"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? "Close" : "关闭"}
            className="absolute right-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
          >
            <X size={22} />
          </button>
        </header>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="space-y-4">
            <section className="rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-ink">
                    {getProfileDisplayName(profile)}
                  </h3>
                  {getLocalizedProfileSummary(profile, language) ? (
                    <p className="mt-2 text-sm leading-6 text-muted">
                      {getLocalizedProfileSummary(profile, language)}
                    </p>
                  ) : null}
                </div>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-brand">
                  {Math.round(profile.completeness_score * 100)}%
                </span>
              </div>
            </section>

            {skillNames.length ? (
              <section>
                <p className="text-sm font-semibold text-ink">{isEnglish ? "Skills" : "技能"}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {skillNames.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-[#dce5f1] bg-white px-2 py-1 text-xs font-medium text-[#50607a]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}

            {identityItems.length ? (
              <ProfileInfoGrid title={isEnglish ? "Basic information" : "基础信息"} items={identityItems} />
            ) : null}

            {profile.years_of_experience != null ? (
              <section className="rounded-[14px] border border-[#dce5f1] bg-white p-3">
                <p className="text-xs font-semibold text-[#71819a]">
                  {isEnglish ? "Years of experience" : "经验年限"}
                </p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {isEnglish
                    ? `${profile.years_of_experience} years`
                    : `${profile.years_of_experience} 年`}
                </p>
              </section>
            ) : null}

            <ProfilePreferenceSection
              title={isEnglish ? "Career preferences" : "职业偏好"}
              value={profile.career_preferences}
              language={language}
            />

            <ProfileRecordSection
              title={isEnglish ? "Work experience" : "工作经历"}
              items={profile.experiences}
              emptyText={isEnglish ? "No work experience extracted." : "未提取到工作经历。"}
            />

            <ProfileRecordSection
              title={isEnglish ? "Internships" : "实习经历"}
              items={richProfile.internships || []}
              emptyText={isEnglish ? "No internship experience extracted." : "未提取到实习经历。"}
            />

            <ProfileRecordSection
              title={isEnglish ? "Projects" : "项目经历"}
              items={profile.projects}
              emptyText={isEnglish ? "No projects extracted." : "未提取到项目经历。"}
            />

            <ProfileRecordSection
              title={isEnglish ? "Activities" : "活动经历"}
              items={richProfile.activities || []}
              emptyText={isEnglish ? "No activities extracted." : "未提取到活动经历。"}
            />

            <ProfileRecordSection
              title={isEnglish ? "Education" : "教育背景"}
              items={profile.education}
              emptyText={isEnglish ? "No education extracted." : "未提取到教育背景。"}
            />

            <ProfileRecordSection
              title={isEnglish ? "Certifications" : "证书"}
              items={profile.certifications}
              emptyText={isEnglish ? "No certifications extracted." : "未提取到证书。"}
            />

            <ProfileBehaviorSection
              profile={profile}
              language={language}
            />

            <ProfileRecordSection
              title={isEnglish ? "Source records" : "来源记录"}
              items={profile.source_records || []}
              emptyText={isEnglish ? "No source records." : "暂无来源记录。"}
            />

            {pendingQuestions.length ? (
              <section>
                <p className="text-sm font-semibold text-amber-700">
                  {isEnglish ? "Pending details" : "待补充信息"}
                </p>
                <div className="mt-2 space-y-2">
                  {pendingQuestions.slice(0, 5).map((question) => (
                    <div key={question.id} className="rounded-[12px] border border-[#f1dfbd] bg-[#fff8ed] p-3">
                      <p className="text-xs leading-5 text-[#7a5a24]">
                        {localizeProfileQuestion(question.question, language)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <p className="flex items-center gap-2 rounded-[12px] bg-[#eef6ff] px-3 py-3 text-xs font-semibold text-brand">
                <CheckCircle2 size={15} />
                {isEnglish ? "No pending profile questions" : "当前没有待补充问题"}
              </p>
            )}
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}

function ProfileInfoGrid({
  title,
  items
}: {
  title: string;
  items: Array<{ label: string; value: string }>;
}) {
  if (!items.length) return null;
  return (
    <section>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="mt-2 grid gap-2">
        {items.map((item) => (
          <div
            key={`${item.label}-${item.value}`}
            className="rounded-[12px] border border-[#dce5f1] bg-white px-3 py-2"
          >
            <p className="text-[11px] font-semibold text-[#71819a]">{item.label}</p>
            <p className="mt-1 break-words text-xs leading-5 text-[#50607a]">{item.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProfilePreferenceSection({
  title,
  value,
  language
}: {
  title: string;
  value: unknown;
  language: "zh" | "en";
}) {
  const record = asProfileRecord(value);
  if (!record) return null;
  const isEnglish = language === "en";
  const items = [
    {
      label: isEnglish ? "Target roles" : "目标岗位",
      value: readProfileStringList(record, "target_roles")
    },
    {
      label: isEnglish ? "Industries" : "目标行业",
      value: readProfileStringList(record, "target_industries")
    },
    {
      label: isEnglish ? "Locations" : "偏好地点",
      value: readProfileStringList(record, "preferred_locations")
    },
    {
      label: isEnglish ? "Work modes" : "工作方式",
      value: readProfileStringList(record, "work_modes")
    },
    {
      label: isEnglish ? "Motivations" : "求职动机",
      value: readProfileStringList(record, "motivations")
    },
    {
      label: isEnglish ? "Deal breakers" : "不可接受项",
      value: readProfileStringList(record, "deal_breakers")
    }
  ].filter((item) => item.value.length);

  if (!items.length) return null;

  return (
    <section>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="mt-2 space-y-2">
        {items.map((item) => (
          <div key={item.label} className="rounded-[12px] border border-[#dce5f1] bg-white p-3">
            <p className="text-[11px] font-semibold text-[#71819a]">{item.label}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.value.map((entry) => (
                <span
                  key={`${item.label}-${entry}`}
                  className="rounded-md bg-[#f2f5f9] px-2 py-1 text-[11px] font-medium text-[#50607a]"
                >
                  {entry}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProfileRecordSection({
  title,
  items,
  emptyText
}: {
  title: string;
  items: unknown[];
  emptyText: string;
}) {
  return (
    <section>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {items.length ? (
        <div className="mt-2 space-y-2">
          {items.map((item, index) => {
            const record = asProfileRecord(item);
            if (!record) return null;
            const heading = getProfileRecordHeading(record) || `${title} ${index + 1}`;
            const meta = getProfileRecordMeta(record);
            const detailGroups = getProfileRecordDetailGroups(record);
            return (
              <article
                key={`${title}-${heading}-${index}`}
                className="rounded-[12px] border border-[#dce5f1] bg-white p-3"
              >
                <p className="text-sm font-semibold text-ink">{heading}</p>
                {meta ? <p className="mt-1 text-xs leading-5 text-muted">{meta}</p> : null}
                {detailGroups.length ? (
                  <div className="mt-2 space-y-2">
                    {detailGroups.map((group) => (
                      <div key={group.label}>
                        <p className="text-[11px] font-semibold text-[#71819a]">{group.label}</p>
                        <ul className="mt-1 space-y-1">
                          {group.items.slice(0, 4).map((entry) => (
                            <li key={entry} className="text-xs leading-5 text-[#50607a]">
                              {entry}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 rounded-[12px] border border-dashed border-[#dce5f1] bg-[#f8fbff] px-3 py-3 text-xs leading-5 text-muted">
          {emptyText}
        </p>
      )}
    </section>
  );
}

function ProfileBehaviorSection({
  profile,
  language
}: {
  profile: CandidateProfile;
  language: "zh" | "en";
}) {
  const isEnglish = language === "en";
  const behavioral = asProfileRecord(profile.behavioral_profile);
  const starExamples = profile.star_examples;
  const writingStyle = asProfileRecord(profile.writing_style);

  if (!behavioral && !starExamples.length && !writingStyle) return null;

  return (
    <section>
      <p className="text-sm font-semibold text-ink">
        {isEnglish ? "Interview evidence" : "面试可用素材"}
      </p>
      <div className="mt-2 space-y-2">
        {behavioral ? (
          <ProfileInfoGrid
            title={isEnglish ? "Behavioral signals" : "行为画像"}
            items={[
              {
                label: isEnglish ? "Strengths" : "优势",
                value: readProfileStringList(behavioral, "strengths").join("、")
              },
              {
                label: isEnglish ? "Growth areas" : "成长点",
                value: readProfileStringList(behavioral, "growth_areas").join("、")
              },
              {
                label: isEnglish ? "Communication style" : "沟通风格",
                value: readProfileString(behavioral, "communication_style")
              }
            ].filter((item) => item.value)}
          />
        ) : null}

        <ProfileRecordSection
          title={isEnglish ? "STAR examples" : "STAR 示例"}
          items={starExamples}
          emptyText={isEnglish ? "No STAR examples extracted." : "未提取到 STAR 示例。"}
        />

        {writingStyle ? (
          <ProfileInfoGrid
            title={isEnglish ? "Writing style" : "写作风格"}
            items={[
              {
                label: isEnglish ? "Tone" : "语气",
                value: readProfileStringList(writingStyle, "tone").join("、")
              },
              {
                label: isEnglish ? "Preferred structures" : "偏好结构",
                value: readProfileStringList(writingStyle, "preferred_structures").join("、")
              }
            ].filter((item) => item.value)}
          />
        ) : null}
      </div>
    </section>
  );
}

function asProfileRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readProfileString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function readProfileStringList(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string" || typeof item === "number" ? String(item).trim() : ""
      )
      .filter(Boolean);
  }
  const stringValue = readProfileString(record, key);
  return stringValue ? [stringValue] : [];
}

function getProfileRecordHeading(record: Record<string, unknown>) {
  const primary = [
    "title",
    "name",
    "role",
    "degree",
    "institution",
    "company",
    "organization"
  ]
    .map((key) => readProfileString(record, key))
    .filter(Boolean);
  return primary.slice(0, 2).join(" · ");
}

function getProfileRecordMeta(record: Record<string, unknown>) {
  const dateRange = [readProfileString(record, "start_date"), readProfileString(record, "end_date")]
    .filter(Boolean)
    .join(" - ");
  return [
    readProfileString(record, "company"),
    readProfileString(record, "institution"),
    readProfileString(record, "organization"),
    readProfileString(record, "location"),
    readProfileString(record, "field"),
    readProfileString(record, "issuer"),
    dateRange
  ]
    .filter(Boolean)
    .filter((item, index, items) => items.indexOf(item) === index)
    .join(" · ");
}

function getProfileRecordDetailGroups(record: Record<string, unknown>) {
  return [
    { label: "职责", items: readProfileStringList(record, "responsibilities") },
    { label: "成果", items: readProfileStringList(record, "achievements") },
    { label: "产出", items: readProfileStringList(record, "outcomes") },
    { label: "技术/工具", items: readProfileStringList(record, "technologies") },
    { label: "证据", items: readProfileStringList(record, "evidence") },
    { label: "事实", items: readProfileStringList(record, "extracted_facts") },
    { label: "标签", items: readProfileStringList(record, "competency_tags") }
  ].filter((group) => group.items.length);
}

function HistoryLists({
  fitHistory,
  interviewHistory,
  loading,
  onSelectFit,
  onRestore
}: {
  fitHistory: JobFitEvaluation[];
  interviewHistory: InterviewSession[];
  loading: boolean;
  onSelectFit: (evaluation: JobFitEvaluation) => void;
  onRestore: (sessionId: string) => void;
}) {
  const [selectedFitDetail, setSelectedFitDetail] = useState<JobFitEvaluation | null>(null);

  return (
    <div className="mt-4 space-y-4">
      <div>
        <p className="text-sm font-semibold text-ink">评估记录</p>
        {fitHistory.length ? (
          <div className="mt-2 space-y-2">
            {fitHistory.slice(0, 4).map((evaluation) => (
              <button
                key={evaluation.id}
                type="button"
                onClick={() => {
                  onSelectFit(evaluation);
                  setSelectedFitDetail(evaluation);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#dce5f1] bg-white px-3 py-3 text-left transition hover:border-brand/35"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {evaluation.role_title}
                  </span>
                  <span className="mt-1 block truncate text-xs text-muted">
                    {verdictLabel(evaluation.verdict)} · {formatDate(evaluation.created_at)}
                  </span>
                </span>
                <span className={fitScoreTone(evaluation.overall_score)}>
                  {Math.round(evaluation.overall_score)}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 rounded-[12px] border border-dashed border-[#dce5f1] bg-[#f8fbff] px-3 py-4 text-center text-xs leading-5 text-muted">
            暂无评估记录。
          </p>
        )}
        {selectedFitDetail ? (
          <FitEvaluationDetailSheet
            evaluation={selectedFitDetail}
            onClose={() => setSelectedFitDetail(null)}
          />
        ) : null}
      </div>

      <div>
        <p className="text-sm font-semibold text-ink">模拟面试历史</p>
        {interviewHistory.length ? (
          <div className="mt-2 space-y-2">
            {interviewHistory.slice(0, 4).map((session) => {
              const answeredCount = session.turns.filter((turn) => turn.role === "candidate").length;
              const completed = session.status === "completed";
              return (
                <article
                  key={session.id}
                  className="rounded-[12px] border border-[#dce5f1] bg-white px-3 py-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {session.blueprint.role_title}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {interviewStatusLabel(session.status)} ·{" "}
                        {completed ? "已完成" : `已回答 ${answeredCount} 题`} ·{" "}
                        {formatDate(session.updated_at)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onRestore(session.id)}
                    className={`${outlineActionClass} mt-3 h-9 w-full px-3`}
                  >
                    {completed ? "查看反馈" : "继续面试"}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 rounded-[12px] border border-dashed border-[#dce5f1] bg-[#f8fbff] px-3 py-4 text-center text-xs leading-5 text-muted">
            暂无模拟面试历史。
          </p>
        )}
      </div>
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
                    <span className="text-xs leading-5 text-slate-700">
                      {localizeProfileQuestion(question.question)}
                    </span>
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
  generating,
  loadingDetail,
  error,
  onGenerate,
  onSelect
}: {
  evaluation: JobFitEvaluation | null;
  history: JobFitEvaluation[];
  profile: CandidateProfile | null;
  generating: boolean;
  loadingDetail: boolean;
  error: string | null;
  onGenerate: () => void;
  onSelect: (evaluation: JobFitEvaluation) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);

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
        disabled={!profile || generating}
        onClick={onGenerate}
        className={`${outlineActionClass} mt-3 flex h-10 w-full items-center justify-center gap-2 px-3`}
      >
        <Gauge size={16} />
        {generating ? "正在评估岗位匹配..." : evaluation ? "重新评估当前岗位" : "生成岗位匹配"}
      </button>

      {loadingDetail ? (
        <p className="mt-2 flex items-center gap-2 text-xs text-muted">
          <RefreshCw size={14} className="animate-spin" />
          正在加载完整匹配详情...
        </p>
      ) : null}

      {evaluation ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-3">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{verdictLabel(evaluation.verdict)}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">
                  {evaluation.summary}
                </p>
              </div>
              <p className={`${fitScoreTone(evaluation.overall_score)} shrink-0`}>
                {Math.round(evaluation.overall_score)}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Metric label="岗位能力" value={evaluation.technical_score} />
              <Metric label="资历匹配" value={evaluation.experience_score} />
              <Metric label="业务场景" value={evaluation.domain_score} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold text-[#60718a]">
              <span className="rounded-md bg-white px-2 py-1">
                缺口 {evaluation.gaps.length}
              </span>
              <span className="rounded-md bg-white px-2 py-1">
                覆盖项 {evaluation.requirement_coverage.length}
              </span>
              <span className="rounded-md bg-white px-2 py-1">
                面试重点 {evaluation.interview_focus_areas.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className={`${primaryButtonClass} mt-3 h-10 w-full px-4`}
            >
              查看完整评估
            </button>
          </div>

          {detailsOpen ? (
            <FitEvaluationDetailSheet
              evaluation={evaluation}
              onClose={() => setDetailsOpen(false)}
            />
          ) : null}
        </div>
      ) : null}

      {error ? <p className="mt-2 text-xs leading-5 text-amber-700">{error}</p> : null}
    </div>
  );
}

function FitEvaluationDetailSheet({
  evaluation,
  onClose
}: {
  evaluation: JobFitEvaluation;
  onClose: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-end justify-center bg-[#102a4c]/35">
      <button
        type="button"
        aria-label="关闭匹配评估详情"
        onClick={onClose}
        className="absolute inset-0"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="fit-evaluation-detail-title"
        className="safe-bottom relative flex max-h-[88%] w-full flex-col rounded-t-[24px] bg-white px-5 pb-5 pt-3 shadow-[0_-18px_50px_rgba(16,42,76,0.18)]"
      >
        <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-[#d7dfeb]" aria-hidden="true" />
        <header className="relative mt-3 flex min-h-10 shrink-0 items-center justify-center">
          <h2 id="fit-evaluation-detail-title" className="text-[17px] font-semibold text-ink">
            完整匹配评估
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
          >
            <X size={22} />
          </button>
        </header>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="space-y-4">
            <div className="rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-3">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {verdictLabel(evaluation.verdict)}
                  </p>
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
                  {evaluation.gaps.slice(0, 5).map((gap) => (
                    <li key={gap.requirement} className="text-xs leading-5 text-slate-700">
                      {gap.requirement}: {gap.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <FocusList items={evaluation.interview_focus_areas} />
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}

function ApplicationMaterialPanel({
  material,
  history,
  profile,
  selectedCv,
  fitEvaluation,
  generating,
  loadingDetail,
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
  loadingDetail: boolean;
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

      {loadingDetail ? (
        <p className="flex items-center gap-2 text-xs text-muted">
          <RefreshCw size={14} className="animate-spin" />
          正在加载完整材料详情...
        </p>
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

function AdminApiCoveragePanel({ selectedJob }: { selectedJob: RecruitmentJob | undefined }) {
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState<RulesResponse | EffectiveRulesResponse | null>(null);
  const [templates, setTemplates] = useState<PromptTemplatesResponse | null>(null);
  const [ruleId, setRuleId] = useState("resume_deep_dive");
  const [templateId, setTemplateId] = useState("blueprint");
  const [rulePayload, setRulePayload] = useState(
    JSON.stringify(
      {
        id: "custom_role_rule",
        title: "自定义面试规则",
        description: "用于验证前端规则管理入口。",
        priority: 120,
        instructions: ["围绕岗位职责追问真实经历。"],
        question_sequence: [],
        scope: "global",
        enabled: true,
        apply_by_default: true
      },
      null,
      2
    )
  );
  const [templatePayload, setTemplatePayload] = useState(
    JSON.stringify(
      {
        id: "custom.prompt",
        title: "自定义 Prompt",
        description: "用于验证前端 Prompt 管理入口。",
        content: "请根据 {{role_title}} 生成一道面试题。",
        variables: ["role_title"],
        enabled: true
      },
      null,
      2
    )
  );
  const [statusMessage, setStatusMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(true);
    setStatusMessage("");
    try {
      const result = await action();
      setStatusMessage(`${label}成功`);
      return result;
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : `${label}失败`);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function loadRules(effective = false) {
    const result = await run(effective ? "加载生效规则" : "加载规则列表", () =>
      effective
        ? listEffectiveInterviewRules({
            industry_id: selectedJob?.industry_id || undefined,
            job_id: selectedJob?.id || undefined
          })
        : listInterviewRules({ enabled_only: false })
    );
    if (result) setRules(result as RulesResponse | EffectiveRulesResponse);
  }

  async function loadTemplates(enabledOnly = false) {
    const result = await run("加载 Prompt 模板", () => listPromptTemplates(enabledOnly));
    if (result) setTemplates(result as PromptTemplatesResponse);
  }

  function parseJsonPayload(value: string) {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      throw new Error("JSON 格式不正确，请检查后重试。");
    }
  }

  return (
    <section className="mt-3 rounded-[16px] border border-[#dce5f1] bg-[#f8fbff] p-3.5">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span>
          <span className="block text-sm font-semibold text-ink">规则 / Prompt 管理</span>
          <span className="mt-1 block text-xs leading-5 text-muted">
            覆盖面试规则、有效规则和 Prompt 模板管理接口
          </span>
        </span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-brand transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadRules(false)}
              className={`${outlineActionClass} h-10 px-3`}
            >
              规则列表
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadRules(true)}
              className={`${outlineActionClass} h-10 px-3`}
            >
              生效规则
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run("种默认规则", seedDefaultInterviewRules)}
              className={`${outlineActionClass} h-10 px-3`}
            >
              种默认规则
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run("查询规则", async () => {
                  const result = await getInterviewRule(ruleId.trim());
                  setRules({ rules: [result.rule] });
                  return result;
                })
              }
              className={`${outlineActionClass} h-10 px-3`}
            >
              查询规则
            </button>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">规则 ID</span>
            <input
              value={ruleId}
              onChange={(event) => setRuleId(event.target.value)}
              className={`${fieldClass} mt-1.5`}
            />
          </label>
          <textarea
            value={rulePayload}
            onChange={(event) => setRulePayload(event.target.value)}
            rows={8}
            className={`${textAreaClass} font-mono text-xs`}
          />
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run("保存规则", async () => {
                  const result = await upsertInterviewRule(parseJsonPayload(rulePayload));
                  setRules({ rules: [result.rule] });
                  return result;
                })
              }
              className={`${outlineActionClass} h-10 px-2`}
            >
              保存
            </button>
            <button
              type="button"
              disabled={busy || !ruleId.trim()}
              onClick={() =>
                void run("更新规则", async () => {
                  const result = await updateInterviewRule(
                    ruleId.trim(),
                    parseJsonPayload(rulePayload)
                  );
                  setRules({ rules: [result.rule] });
                  return result;
                })
              }
              className={`${outlineActionClass} h-10 px-2`}
            >
              更新
            </button>
            <button
              type="button"
              disabled={busy || !ruleId.trim()}
              onClick={() => void run("删除规则", () => deleteInterviewRule(ruleId.trim()))}
              className="h-10 rounded-lg border border-red-200 bg-white px-2 text-sm font-semibold text-red-700"
            >
              删除
            </button>
          </div>

          <div className="border-t border-[#dce5f1] pt-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void loadTemplates(false)}
                className={`${outlineActionClass} h-10 px-3`}
              >
                模板列表
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void loadTemplates(true)}
                className={`${outlineActionClass} h-10 px-3`}
              >
                启用模板
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run("种默认模板", seedDefaultPromptTemplates)}
                className={`${outlineActionClass} h-10 px-3`}
              >
                种默认模板
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run("查询模板", async () => {
                    const result = await getPromptTemplate(templateId.trim());
                    setTemplates({ templates: [result.template] });
                    return result;
                  })
                }
                className={`${outlineActionClass} h-10 px-3`}
              >
                查询模板
              </button>
            </div>

            <label className="mt-3 block">
              <span className="text-xs font-semibold text-slate-700">模板 ID</span>
              <input
                value={templateId}
                onChange={(event) => setTemplateId(event.target.value)}
                className={`${fieldClass} mt-1.5`}
              />
            </label>
            <textarea
              value={templatePayload}
              onChange={(event) => setTemplatePayload(event.target.value)}
              rows={8}
              className={`${textAreaClass} mt-3 font-mono text-xs`}
            />
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run("保存模板", async () => {
                    const result = await upsertPromptTemplate(parseJsonPayload(templatePayload));
                    setTemplates({ templates: [result.template] });
                    return result;
                  })
                }
                className={`${outlineActionClass} h-10 px-2`}
              >
                保存
              </button>
              <button
                type="button"
                disabled={busy || !templateId.trim()}
                onClick={() =>
                  void run("更新模板", async () => {
                    const result = await updatePromptTemplate(
                      templateId.trim(),
                      parseJsonPayload(templatePayload)
                    );
                    setTemplates({ templates: [result.template] });
                    return result;
                  })
                }
                className={`${outlineActionClass} h-10 px-2`}
              >
                更新
              </button>
              <button
                type="button"
                disabled={busy || !templateId.trim()}
                onClick={() =>
                  void run("删除模板", () => deletePromptTemplate(templateId.trim()))
                }
                className="h-10 rounded-lg border border-red-200 bg-white px-2 text-sm font-semibold text-red-700"
              >
                删除
              </button>
            </div>
          </div>

          {statusMessage ? (
            <p className="rounded-[10px] bg-white px-3 py-2 text-xs leading-5 text-muted">
              {busy ? "处理中..." : statusMessage}
            </p>
          ) : null}

          {rules ? (
            <pre className="max-h-52 overflow-auto rounded-[10px] bg-white p-3 text-xs leading-5 text-slate-700">
              {JSON.stringify(rules, null, 2)}
            </pre>
          ) : null}
          {templates ? (
            <pre className="max-h-52 overflow-auto rounded-[10px] bg-white p-3 text-xs leading-5 text-slate-700">
              {JSON.stringify(templates, null, 2)}
            </pre>
          ) : null}
        </div>
      ) : null}
    </section>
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
