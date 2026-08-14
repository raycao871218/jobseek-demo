import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import DOMPurify from "dompurify";
import {
  AlertTriangle,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Clipboard,
  Clock3,
  ContactRound,
  Eye,
  EllipsisVertical,
  FileCheck2,
  FileUp,
  FileText,
  Gauge,
  GraduationCap,
  History,
  Languages,
  MapPin,
  Monitor,
  PencilLine,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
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
  InterviewSession,
  InterviewStage,
  JobDescriptionAnalysis,
  JobDescriptionProfile,
  JobFitEvaluation,
  ProfileCompletionQuestion,
  PromptTemplatesResponse,
  RecruitmentJob,
  RequirementCoverageItem,
  RulesResponse
} from "../types";
import interviewHeroBackground from "../assets/interview-hero-background.png";
import interviewFeatureIcons from "../assets/interview-feature-icons.png";

const defaultResume = "";

const userStorageKey = "ai-interview-user-id";
const defaultProfileStorageKey = "ai-interview-default-profile-id";
const favoriteJobsStorageKey = "ai-interview-favorite-job-ids";
const customJobsStorageKey = "ai-interview-custom-job-ids";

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

type ResumeCheckStatus = "passed" | "attention";

type ResumeCheckItem = {
  id: string;
  title: string;
  detail: string;
  status: ResumeCheckStatus;
  suggestion?: string;
  issueLocation?: string;
  issueEvidence?: string;
};

type ResumeCheckCategory = {
  id: string;
  title: string;
  summary: string;
  items: ResumeCheckItem[];
};

type ResumeCheckReport = {
  level: "good" | "improve" | "incomplete";
  title: string;
  summary: string;
  passedCount: number;
  attentionCount: number;
  categories: ResumeCheckCategory[];
  priorities: ResumeCheckItem[];
  isEnglishResume: boolean;
};

function buildResumeCheckReport(content: string, language: "zh" | "en"): ResumeCheckReport {
  const isEnglish = language === "en";
  const normalized = content.replace(/\r/g, "").trim();
  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const experienceStartIndex = lines.findIndex((line) =>
    /^(?:work experience|employment|professional experience|career history|experience|工作经历|工作经验|职业经历)\b/i.test(
      line
    )
  );
  const nextSectionOffset =
    experienceStartIndex >= 0
      ? lines
          .slice(experienceStartIndex + 1)
          .findIndex((line) =>
            /^(?:education|qualifications?|academic|skills|technical skills|core competencies|languages?|certifications?|教育背景|教育经历|学历|技能|专业能力|核心能力|语言能力|证书)\b/i.test(
              line
            )
          )
      : -1;
  const experienceEndIndex =
    experienceStartIndex >= 0 && nextSectionOffset >= 0
      ? experienceStartIndex + 1 + nextSectionOffset
      : lines.length;
  const experienceLines =
    experienceStartIndex >= 0
      ? lines.slice(experienceStartIndex + 1, experienceEndIndex)
      : lines;
  const substantiveExperienceLines = experienceLines.filter(
    (line) =>
      line.length >= 40 &&
      !/(?:19|20)\d{2}\s*(?:-|–|—|to|至)\s*(?:present|current|至今|(?:19|20)\d{2})/i.test(line) &&
      !/^(?:(?:19|20)\d{2}|present|current|至今)\b/i.test(line)
  );
  const experienceText = experienceLines.join("\n");
  const latinCount = (normalized.match(/[A-Za-z]/g) || []).length;
  const hanCount = (normalized.match(/[\u3400-\u9fff]/g) || []).length;
  const isEnglishResume = latinCount >= Math.max(80, hanCount * 2);
  const hasEmail = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(normalized);
  const hasPhone = /(?:\+?\d[\d ()-]{7,}\d)/.test(normalized);
  const sectionPatterns = [
    /\b(summary|profile|objective|about me)\b|个人简介|职业概述|求职目标/i,
    /\b(work experience|employment|professional experience|career history|experience)\b|工作经历|工作经验|职业经历/i,
    /\b(education|qualification|academic)\b|教育背景|教育经历|学历/i,
    /\b(skills|technical skills|core competencies)\b|技能|专业能力|核心能力/i
  ];
  const sectionCount = sectionPatterns.filter((pattern) => pattern.test(normalized)).length;
  const timelineCount = (normalized.match(/(?:19|20)\d{2}/g) || []).length;
  const bulletCount = lines.filter((line) => /^[-*•▪●]\s*/.test(line)).length;
  const actionVerbMatches = experienceText.match(
    /\b(?:achieved|built|coached|communicated|coordinated|created|delivered|developed|directed|documented|improved|increased|implemented|launched|led|maintained|managed|planned|reduced|resolved|supported|trained)\b|负责|管理|协调|完成|创建|搭建|推动|提升|优化|降低|解决|支持|培训/gi
  );
  const actionVerbCount = actionVerbMatches?.length || 0;
  const actionVerbPattern =
    /\b(?:achieved|built|coached|communicated|coordinated|created|delivered|developed|directed|documented|improved|increased|implemented|launched|led|maintained|managed|planned|reduced|resolved|supported|trained)\b|负责|管理|协调|完成|创建|搭建|推动|提升|优化|降低|解决|支持|培训/i;
  const weakActionLines = substantiveExperienceLines
    .filter((line) => !actionVerbPattern.test(line))
    .slice(0, 2);
  const measurableEvidencePattern =
    /(?:\d+(?:\.\d+)?\s*%|[$¥£€]\s*\d|\b(?:NZD|AUD|USD)\s*\d|\d+[,.]?\d*\s*(?:people|users|clients|customers|projects|hours|days|weeks|months|years|人|名|个|次|小时|天|周|月|年))/i;
  const evidenceCount = experienceLines.filter((line) => measurableEvidencePattern.test(line)).length;
  const evidenceGapLines = substantiveExperienceLines
    .filter((line) => !measurableEvidencePattern.test(line))
    .slice(0, 2);
  const experienceEntryLines = experienceLines.filter((line) =>
    /(?:19|20)\d{2}\s*(?:-|–|—|to|至)\s*(?:present|current|至今|(?:19|20)\d{2})/i.test(line)
  );
  const experienceEntryCount = experienceEntryLines.length;
  const fragmentLines = experienceLines.filter((line) => {
    const words = line.replace(/^[-*•▪●]\s*/, "").trim().split(/\s+/);
    return (
      /^[a-z]/.test(line) &&
      /[.!;:]$/.test(line) &&
      words.length >= 2 &&
      words.length <= 7
    );
  });
  const claimedExperienceMatch = normalized.match(/\b(\d{1,2})\+?\s+years?\s+of experience\b/i);
  const claimedExperienceYears = claimedExperienceMatch
    ? Number(claimedExperienceMatch[1])
    : null;
  const experienceYears = Array.from(experienceText.matchAll(/(?:19|20)\d{2}/g)).map((match) =>
    Number(match[0])
  );
  const inferredExperienceYears = experienceYears.length
    ? (/\b(?:present|current)\b|至今/i.test(experienceText)
        ? new Date().getFullYear()
        : Math.max(...experienceYears)) - Math.min(...experienceYears)
    : null;
  const longLines = lines.filter((line) => line.length > 170);
  const longLineCount = longLines.length;
  const normalizedLines = lines
    .filter((line) => line.length >= 24)
    .map((line) => line.toLowerCase().replace(/\s+/g, " "));
  const repeatedLineCount = normalizedLines.length - new Set(normalizedLines).size;
  const firstPersonCount = isEnglishResume
    ? (normalized.match(/\b(?:I|me|my|mine)\b/g) || []).length
    : 0;
  const longEnglishSentenceCount = isEnglishResume
    ? normalized
        .split(/[.!?]+/)
        .filter((sentence) => sentence.trim().split(/\s+/).length > 32).length
    : 0;
  const commonTypoMatches = isEnglishResume
    ? normalized.match(
        /\b(?:acheived|communcation|educaiton|enviroment|experiance|mangement|profesional|recieved|responsibilites|seperate)\b/gi
      ) || []
    : [];
  const commonTypoCount = commonTypoMatches.length;
  const contactComplete = hasEmail && hasPhone;
  const sectionsComplete = sectionCount >= 3;
  const timelineComplete = timelineCount >= 2;
  const actionsStrong = actionVerbCount >= 3;
  const evidenceStrong = evidenceCount >= 2;
  const experienceCoverageComplete = experienceEntryCount >= 2;
  const sentencesComplete = fragmentLines.length === 0;
  const experienceYearsConsistent =
    claimedExperienceYears === null ||
    inferredExperienceYears === null ||
    inferredExperienceYears < 2 ||
    Math.abs(inferredExperienceYears - claimedExperienceYears) <= 1;
  const scanFriendly = (bulletCount >= 3 || lines.length >= 12) && longLineCount <= 1;
  const languageConsistent =
    hanCount === 0 ||
    latinCount === 0 ||
    Math.max(latinCount, hanCount) / Math.max(1, latinCount + hanCount) >= 0.82;
  const toneConsistent = !isEnglishResume || firstPersonCount <= 2;
  const spellingClean = !isEnglishResume || commonTypoCount === 0;
  const readabilityGood = longEnglishSentenceCount <= 1 && repeatedLineCount === 0;

  const item = (
    id: string,
    titleZh: string,
    titleEn: string,
    passed: boolean,
    detailZh: string,
    detailEn: string,
    suggestionZh?: string,
    suggestionEn?: string
  ): ResumeCheckItem => ({
    id,
    title: isEnglish ? titleEn : titleZh,
    detail: isEnglish ? detailEn : detailZh,
    status: passed ? "passed" : "attention",
    suggestion: passed ? undefined : isEnglish ? suggestionEn : suggestionZh
  });

  const categories: ResumeCheckCategory[] = [
    {
      id: "basics",
      title: isEnglish ? "Basic completeness" : "基础完整性",
      summary: isEnglish
        ? "Checks whether recruiters can quickly identify and contact you."
        : "检查招聘方能否快速了解并联系你。",
      items: [
        item(
          "contact",
          "联系方式",
          "Contact details",
          contactComplete,
          contactComplete
            ? "已找到邮箱和电话。"
            : hasEmail || hasPhone
              ? "目前只识别到一种联系方式。"
              : "暂未识别到清晰的联系方式。",
          contactComplete
            ? "An email address and phone number were found."
            : hasEmail || hasPhone
              ? "Only one contact method was identified."
              : "No clear contact details were identified.",
          hasEmail || hasPhone ? "建议同时补充邮箱和电话。" : "在页首补充常用邮箱和联系电话。",
          hasEmail || hasPhone
            ? "Add both an email address and phone number."
            : "Add an active email address and phone number near the top."
        ),
        item(
          "sections",
          "内容结构",
          "Resume structure",
          sectionsComplete,
          sectionsComplete
            ? `已识别 ${sectionCount} 个主要内容模块。`
            : `目前只识别到 ${sectionCount} 个主要内容模块。`,
          sectionsComplete
            ? `${sectionCount} core resume sections were identified.`
            : `Only ${sectionCount} core resume sections were identified.`,
          "建议明确区分个人概述、工作经历、教育背景和技能。",
          "Use clear headings for summary, experience, education and skills."
        ),
        item(
          "timeline",
          "经历时间线",
          "Experience timeline",
          timelineComplete,
          timelineComplete ? "经历中包含可识别的时间信息。" : "部分经历缺少清晰的时间信息。",
          timelineComplete
            ? "Recognisable dates were found in the experience timeline."
            : "Some experience entries do not have clear dates.",
          "为工作和教育经历补充清晰的起止时间。",
          "Add clear start and end dates to work and education entries."
        )
      ]
    },
    {
      id: "integrity",
      title: isEnglish ? "Content completeness" : "内容完整性",
      summary: isEnglish
        ? "Checks whether experience coverage, sentence structure and stated dates agree."
        : "检查经历覆盖、句子完整性和年限信息是否一致。",
      items: [
        item(
          "experience-coverage",
          "工作经历覆盖",
          "Experience coverage",
          experienceCoverageComplete,
          experienceCoverageComplete
            ? `已识别到 ${experienceEntryCount} 段带时间的工作经历。`
            : "目前只识别到一段带时间的工作经历。",
          experienceCoverageComplete
            ? `${experienceEntryCount} dated work experience entries were identified.`
            : "Only one dated work experience entry was identified.",
          "如果还有其他相关经历，建议补充；如果确实只有一段，请确认这段经历已覆盖最重要的职责和成果。",
          "Add other relevant roles if available. If this is your only role, make sure it covers the most important responsibilities and outcomes."
        ),
        item(
          "sentence-completeness",
          "句子完整性",
          "Sentence completeness",
          sentencesComplete,
          sentencesComplete ? "未发现明显断开的职责句子。" : "发现疑似断开或不完整的职责句子。",
          sentencesComplete
            ? "No obviously broken responsibility statements were found."
            : "A responsibility statement may be incomplete or separated from its context.",
          "补全这条职责，或与前后相关内容合并，确保每条都能独立说明完整意思。",
          "Complete the statement or merge it with the related text so each bullet makes sense on its own."
        ),
        item(
          "experience-years",
          "经验年限一致性",
          "Experience duration consistency",
          experienceYearsConsistent,
          experienceYearsConsistent
            ? "个人概述中的经验年限与经历时间线没有明显冲突。"
            : "个人概述中的经验年限与工作经历时间线可能不一致。",
          experienceYearsConsistent
            ? "The stated years of experience are broadly consistent with the employment timeline."
            : "The stated years of experience may conflict with the employment timeline.",
          "核对个人概述中的经验年限，并与工作经历的起止时间保持一致。",
          "Check the years stated in the summary and align them with the employment dates."
        )
      ]
    },
    {
      id: "content",
      title: isEnglish ? "Experience and impact" : "经历与成果",
      summary: isEnglish
        ? "Checks whether your experience shows actions, responsibility and outcomes."
        : "检查经历是否讲清行动、职责和结果。",
      items: [
        item(
          "actions",
          "行动表达",
          "Action-oriented writing",
          actionsStrong,
          actionsStrong ? "多数经历已经使用明确的行动动词。" : "部分经历仍以职责描述为主，行动不够突出。",
          actionsStrong
            ? "Most experience statements already use clear action verbs."
            : "Some experience statements describe duties without making your actions clear.",
          "仅修改没有明确行动主体的职责；已经以 Directed、Planned、Coached 等动词开头的内容无需重复改写。",
          "Only revise duties that do not show a clear action. Statements already beginning with verbs such as Directed, Planned or Coached do not need rewriting."
        ),
        item(
          "evidence",
          "成果证据",
          "Evidence of impact",
          evidenceStrong,
          evidenceStrong ? "已找到数字、规模或结果等成果证据。" : "可量化的成果证据较少。",
          evidenceStrong
            ? "Numbers, scale or outcome evidence was found."
            : "Only limited measurable evidence was found.",
          "优先补充真实的工作规模和结果，例如负责的学生或客户数量、对接机构数、活动带来的咨询量、处理申请量，以及招聘或培训人数。",
          "Add truthful scale and outcome evidence, such as students or clients supported, partner organisations, enquiries generated, applications processed, or people recruited and trained."
        ),
        item(
          "scan",
          "浏览效率",
          "Scannability",
          scanFriendly,
          scanFriendly ? "内容分段清楚，便于快速浏览。" : "部分内容较密集，不便于快速浏览。",
          scanFriendly
            ? "The content is structured for quick scanning."
            : "Some sections are too dense for quick scanning.",
          "拆分过长段落，每条只表达一个重点。",
          "Break up long paragraphs and keep each bullet focused on one point."
        )
      ]
    },
    {
      id: "language",
      title: isEnglish ? "Language and readability" : "格式与表达",
      summary: isEnglishResume
        ? isEnglish
          ? "Reviews common English resume writing and consistency issues."
          : "检查常见英文简历表达与一致性问题。"
        : isEnglish
          ? "Reviews wording consistency and readability."
          : "检查语言一致性和阅读体验。",
      items: [
        item(
          "consistency",
          "语言一致性",
          "Language consistency",
          languageConsistent,
          languageConsistent ? "主要内容使用同一种语言。" : "简历中混用了较多不同语言。",
          languageConsistent
            ? "The resume uses one primary language consistently."
            : "The resume mixes multiple languages across key sections.",
          "统一标题、职责和技能的语言，必要的专有名词可保留原文。",
          "Use one primary language across headings, experience and skills."
        ),
        item(
          "first-person",
          isEnglishResume ? "英文简历语气" : "表达方式",
          isEnglishResume ? "Resume tone" : "Writing style",
          toneConsistent,
          toneConsistent
            ? isEnglishResume
              ? "未发现明显过多的第一人称表达。"
              : "表达方式较统一。"
            : "第一人称表达较多，不符合常见英文简历习惯。",
          toneConsistent
            ? isEnglishResume
            ? "No excessive first-person phrasing was detected."
              : "The writing style is reasonably consistent."
            : "First-person phrasing is used frequently.",
          "英文简历通常可以省略 I、my 等第一人称，直接用行动动词开始。",
          "Resume bullets can usually omit I or my and begin directly with an action verb."
        ),
        item(
          "typos",
          isEnglishResume ? "常见英文拼写" : "文字准确性",
          isEnglishResume ? "Common spelling" : "Text accuracy",
          spellingClean,
          spellingClean
            ? "未发现已知的常见英文拼写错误。"
            : `发现 ${commonTypoCount} 处可能的常见英文拼写错误。`,
          spellingClean
            ? "No known common English spelling mistakes were detected."
            : `${commonTypoCount} possible common spelling mistake${commonTypoCount === 1 ? "" : "s"} detected.`,
          "建议逐段进行拼写复核，尤其注意标题和高频职业词汇。",
          "Proofread each section, especially headings and frequently used professional terms."
        ),
        item(
          "readability",
          "句子可读性",
          "Sentence readability",
          readabilityGood,
          readabilityGood
            ? "没有发现明显的超长句或重复内容。"
            : "发现超长句或重复内容，可能影响阅读。",
          readabilityGood
            ? "No obvious long sentences or repeated content were found."
            : "Long sentences or repeated content may affect readability.",
          repeatedLineCount > 0
            ? "删除重复内容，并将超长句拆成更短的要点。"
            : "将超长句拆成简短要点，优先保留行动和结果。",
          repeatedLineCount > 0
            ? "Remove duplicate content and split long sentences into concise bullets."
            : "Split long sentences into concise bullets focused on actions and outcomes."
        )
      ]
    }
  ];

  const missingSections = [
    sectionPatterns[0].test(normalized) ? "" : isEnglish ? "Summary/Profile" : "个人概述",
    sectionPatterns[1].test(normalized) ? "" : isEnglish ? "Work experience" : "工作经历",
    sectionPatterns[2].test(normalized) ? "" : isEnglish ? "Education" : "教育背景",
    sectionPatterns[3].test(normalized) ? "" : isEnglish ? "Skills" : "技能"
  ].filter(Boolean);
  const firstPersonLine = lines.find((line) => /\b(?:I|me|my|mine)\b/.test(line));
  const mixedLanguageLine = lines.find(
    (line) => /[一-鿿]/.test(line) && /[A-Za-z]{4,}/.test(line)
  );
  const repeatedLine = normalizedLines.find(
    (line, index) => normalizedLines.indexOf(line) !== index
  );
  const issueContexts: Record<string, { location: string; evidence: string }> = {
    contact: {
      location: isEnglish ? "Resume header · Contact details" : "简历顶部 · 联系方式",
      evidence: contactComplete
        ? ""
        : isEnglish
          ? `Missing: ${[!hasEmail ? "email" : "", !hasPhone ? "phone number" : ""].filter(Boolean).join(" and ")}.`
          : `未识别到：${[!hasEmail ? "邮箱" : "", !hasPhone ? "联系电话" : ""].filter(Boolean).join("、")}。`
    },
    sections: {
      location: isEnglish ? "Overall resume structure" : "简历整体结构",
      evidence: isEnglish
        ? `Missing or unclear headings: ${missingSections.join(", ")}.`
        : `缺少或未清晰识别：${missingSections.join("、")}。`
    },
    timeline: {
      location: isEnglish ? "Experience and education dates" : "工作经历 / 教育背景的时间信息",
      evidence: isEnglish
        ? `Only ${timelineCount} recognisable date ${timelineCount === 1 ? "entry was" : "entries were"} found.`
        : `仅识别到 ${timelineCount} 处明确年份，部分经历无法确认起止时间。`
    },
    "experience-coverage": {
      location: isEnglish ? "Work experience section" : "工作经历部分",
      evidence: experienceEntryLines.length
        ? experienceEntryLines.map((line) => `“${line}”`).join("；")
        : isEnglish
          ? "No complete dated role entry was identified."
          : "未识别到包含完整起止时间的工作经历。"
    },
    "sentence-completeness": {
      location: isEnglish ? "Work experience statements" : "工作经历的职责描述",
      evidence: fragmentLines.length
        ? fragmentLines.map((line) => `“${line}”`).join("；")
        : ""
    },
    "experience-years": {
      location: isEnglish ? "Summary and employment timeline" : "个人概述与工作经历时间线",
      evidence:
        claimedExperienceYears !== null && inferredExperienceYears !== null
          ? isEnglish
            ? `The summary states “${claimedExperienceMatch?.[0]}”, while the dated experience spans about ${inferredExperienceYears} years.`
            : `个人概述写有“${claimedExperienceMatch?.[0]}”，但工作经历时间线跨度约为 ${inferredExperienceYears} 年。`
          : ""
    },
    actions: {
      location: isEnglish ? "Experience descriptions" : "工作经历的职责描述",
      evidence: weakActionLines.length
        ? weakActionLines.map((line) => `“${line}”`).join("；")
        : isEnglish
          ? "Too few action-led experience statements were identified."
          : "未识别到足够多以行动动词开头的经历描述。"
    },
    evidence: {
      location: isEnglish ? "Achievements in work experience" : "工作经历中的成果说明",
      evidence: evidenceGapLines.length
        ? `${isEnglish ? "Examples without a measurable outcome" : "以下经历未体现具体结果"}：${evidenceGapLines
            .map((line) => `“${line}”`)
            .join("；")}`
        : isEnglish
          ? `Only ${evidenceCount} measurable outcome ${evidenceCount === 1 ? "was" : "were"} identified.`
          : `仅识别到 ${evidenceCount} 处数字、比例、规模或结果证据。`
    },
    scan: {
      location: isEnglish ? "Dense paragraphs" : "内容较密集的段落",
      evidence: longLines.length
        ? longLines
            .slice(0, 2)
            .map((line) => `“${line.slice(0, 110)}…”`)
            .join("；")
        : isEnglish
          ? "The experience section has too few scannable bullets."
          : "经历部分缺少便于快速浏览的短句或要点。"
    },
    consistency: {
      location: isEnglish ? "Headings and body copy" : "标题与正文语言",
      evidence:
        mixedLanguageLine ||
        (isEnglish
          ? "Multiple languages are used across core resume sections."
          : "主要模块中混用了不同语言。")
    },
    "first-person": {
      location: isEnglish ? "English experience statements" : "英文经历描述",
      evidence: firstPersonLine
        ? `“${firstPersonLine.slice(0, 120)}${firstPersonLine.length > 120 ? "…" : ""}”`
        : ""
    },
    typos: {
      location: isEnglish ? "English resume text" : "英文简历正文",
      evidence: commonTypoMatches.length
        ? `${isEnglish ? "Possible misspellings" : "可能的拼写错误"}：${Array.from(new Set(commonTypoMatches)).join("、")}`
        : ""
    },
    readability: {
      location: isEnglish ? "Long or repeated sentences" : "过长或重复的句子",
      evidence: repeatedLine
        ? `${isEnglish ? "Repeated" : "重复内容"}：“${repeatedLine.slice(0, 110)}${repeatedLine.length > 110 ? "…" : ""}”`
        : longLines[0]
          ? `“${longLines[0].slice(0, 120)}…”`
          : isEnglish
            ? `${longEnglishSentenceCount} sentences contain more than 32 words.`
            : `识别到 ${longEnglishSentenceCount} 个超过 32 个英文单词的长句。`
    }
  };

  categories.forEach((category) => {
    category.items.forEach((entry) => {
      if (entry.status !== "attention") return;
      const context = issueContexts[entry.id];
      if (!context) return;
      entry.issueLocation = context.location;
      entry.issueEvidence = context.evidence;
    });
  });

  const allItems = categories.flatMap((category) => category.items);
  const priorityOrder = [
    "contact",
    "sections",
    "experience-years",
    "sentence-completeness",
    "experience-coverage",
    "timeline",
    "typos",
    "evidence",
    "actions",
    "scan",
    "consistency",
    "first-person",
    "readability"
  ];
  const priorities = allItems
    .filter((entry) => entry.status === "attention")
    .sort((left, right) => priorityOrder.indexOf(left.id) - priorityOrder.indexOf(right.id))
    .slice(0, 3);
  const attentionCount = allItems.filter((entry) => entry.status === "attention").length;
  const passedCount = allItems.length - attentionCount;
  const level = attentionCount <= 2 ? "good" : attentionCount <= 5 ? "improve" : "incomplete";
  const titles = {
    good: isEnglish ? "Strong foundation" : "基础良好",
    improve: isEnglish ? "Worth refining" : "建议优化",
    incomplete: isEnglish ? "Needs completion" : "需要完善"
  };
  const summaries = {
    good: isEnglish
      ? "The resume is clear overall. A few focused edits can make it stronger."
      : "简历整体清楚，完成少量针对性修改后会更有说服力。",
    improve: isEnglish
      ? "The core information is present, but several areas can be made clearer and more specific."
      : "核心信息基本具备，但部分经历和表达还可以更具体。",
    incomplete: isEnglish
      ? "Some essential information is hard to identify. Complete the basics before polishing the wording."
      : "部分关键信息暂时难以识别，建议先补全基础内容，再优化表达。"
  };

  return {
    level,
    title: titles[level],
    summary: summaries[level],
    passedCount,
    attentionCount,
    categories,
    priorities,
    isEnglishResume
  };
}

export function PrepareScreen({
  language = "zh",
  audience = "candidate",
  externalSection = "workspace",
  externalWorkspaceTab = "jobs",
  externalNavigationKey = 0,
  externalUserId,
  onExternalSectionChange,
  onExternalWorkspaceTabChange,
  onExternalUserIdChange
}: {
  language?: "zh" | "en";
  audience?: WorkspaceAudience;
  externalSection?: "workspace" | "profile";
  externalWorkspaceTab?: "jobs" | "interview" | "resume";
  externalNavigationKey?: number;
  externalUserId?: string;
  onExternalSectionChange?: (value: "workspace" | "profile") => void;
  onExternalWorkspaceTabChange?: (value: "jobs" | "interview" | "resume") => void;
  onExternalUserIdChange?: (value: string) => void;
}) {
  const { start, restore, loading, settingsReturnVersion, historyReturnVersion } = useInterviewStore();
  const [localUserId, setLocalUserId] = useState(getOrCreateLocalUserId);
  const userId = externalUserId ?? localUserId;
  const changeUserId = (value: string) => {
    if (onExternalUserIdChange) {
      onExternalUserIdChange(value);
      return;
    }
    setLocalUserId(value);
  };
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
  const selectedProfileCv = useMemo(
    () =>
      cvs.find((cv) => selectedProfile?.source_cv_ids.includes(cv.id)) || null,
    [cvs, selectedProfile]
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
      return data.job;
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
    const requestKey = `${trimmedUserId}:${cvId}:${profileId || "new"}`;
    profileRequestRef.current = requestKey;
    setGeneratingProfile(true);
    setProfileError(null);
    try {
      const data = await generateCandidateProfileFromCv(trimmedUserId, cvId, profileId);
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

  async function generateProfile(cvId?: string) {
    const sourceCvId = cvId || selectedCv?.id;
    if (!sourceCvId) return;
    await generateProfileForCv(sourceCvId);
  }

  async function updateSelectedProfileFromCv(cvId?: string) {
    const sourceCvId = cvId || selectedCv?.id;
    if (!sourceCvId || !selectedProfile) return;
    await generateProfileForCv(sourceCvId, selectedProfile.id);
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
    if (!trimmedUserId || !selectedProfile) return false;
    const answers = selectedProfile.completion_questions
      .filter((question) => !question.answered)
      .map((question) => ({
        question_id: question.id,
        answer: completionDrafts[question.id]?.trim() || ""
      }))
      .filter((item) => item.answer);

    if (!answers.length) return false;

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
      return true;
    } catch (error) {
      setSavingCompletion(false);
      setProfileError(error instanceof Error ? error.message : "保存补充信息失败");
      return false;
    }
  }

  async function generateFitEvaluation() {
    if (!trimmedUserId || !selectedJob || !selectedProfile) return null;
    setGeneratingFit(true);
    setFitError(null);
    try {
      const data = await createJobFitEvaluation(trimmedUserId, {
        job_description: jobDescription,
        role_title: roleTitle,
        company_name: null,
        level,
        job_id: selectedJob.id,
        cv_id: selectedProfileCv?.id,
        profile_id: selectedProfile.id
      });
      setFitEvaluation(data.evaluation);
      setFitHistory((current) => [
        data.evaluation,
        ...current.filter((item) => item.id !== data.evaluation.id)
      ]);
      setGeneratingFit(false);
      return data.evaluation;
    } catch (error) {
      setGeneratingFit(false);
      setFitError(error instanceof Error ? error.message : "岗位匹配生成失败");
      return null;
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
    const jobFitEvaluation =
      fitEvaluation?.job_id === selectedJob.id &&
      fitEvaluation.profile_id === selectedProfile.id &&
      fitEvaluation.source_profile_version === selectedProfile.version
        ? fitEvaluation
        : fitHistory.find(
            (evaluation) =>
              evaluation.job_id === selectedJob.id &&
              evaluation.profile_id === selectedProfile.id &&
              evaluation.source_profile_version === selectedProfile.version
          ) || null;
    void start({
      user_id: trimmedUserId,
      cv_id: selectedProfileCv?.id,
      profile_id: selectedProfile?.id,
      industry_id: selectedJob.industry_id || undefined,
      job_id: selectedJob.id,
      fit_evaluation_id: jobFitEvaluation?.id,
      job_description: jobDescription,
      candidate_resume:
        selectedProfileCv?.content || buildCandidateProfileResume(selectedProfile),
      role_title: roleTitle,
      level,
      interview_stage: interviewStage,
      company_focus:
        getJobSummary(selectedJob, language) ||
        "Assess fit against the selected job description.",
      target_duration_minutes: duration,
      min_duration_minutes: 10,
      max_duration_minutes: 30,
      max_questions: duration === 10 ? 4 : duration === 30 ? 10 : 7,
      max_followups: duration === 10 ? 1 : duration === 30 ? 3 : 2
    });
  }

  return (
    <PrepareWizard
      activeStep={activeStep}
      audience={audience}
      externalSection={externalSection}
      externalWorkspaceTab={externalWorkspaceTab}
      externalNavigationKey={externalNavigationKey}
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
      onExternalSectionChange={onExternalSectionChange}
      onExternalWorkspaceTabChange={onExternalWorkspaceTabChange}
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
      onUserIdChange={changeUserId}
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
      settingsReturnVersion={settingsReturnVersion}
      historyReturnVersion={historyReturnVersion}
      selectedCv={selectedCv}
      selectedCvId={selectedCvId}
      selectedJob={selectedJob}
      selectedJobId={selectedJobId}
      selectedProfileId={selectedProfileId}
      stepCards={stepCards}
      trimmedUserId={trimmedUserId}
      userId={userId}
      wizardStarted={audience === "employer" ? false : wizardStarted}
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

function getJobCompanyPreviewName(job: RecruitmentJob, language: "zh" | "en" = "zh") {
  const companyName = getJobCompanyName(job, language);
  if (companyName) return companyName;

  const source = [job.summary_en, job.summary_cn, job.responsibilities_en, job.responsibilities_cn]
    .filter(Boolean)
    .join(" ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  const companyMatch = source.match(/(?:job description\s+)?at\s+([^,.;]+?)(?=,?\s+(?:our|we|the role|this role)\b)/i);
  return companyMatch?.[1]?.trim() || "";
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

type WorkspaceTab = "jobs" | "interview" | "resume" | "profile" | "employerJd";
type WorkspaceAudience = "candidate" | "employer";
type ProfileSection = "home" | "account" | "resumes" | "profiles" | "records";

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

function isRequiredMatchProfileQuestion(question: ProfileCompletionQuestion) {
  const source = `${question.field} ${question.question} ${question.reason}`.toLowerCase();
  return /work[_\s-]?authori[sz]ation|visa|citizenship|right to work|preferred[_\s-]?locations?|work[_\s-]?locations?|work[_\s-]?modes?|employment[_\s-]?type|full[_\s-]?time|part[_\s-]?time/.test(
    source
  );
}

function getMatchSupplementQuestions(
  profile: CandidateProfile | null,
  job: RecruitmentJob | null,
  language: "zh" | "en"
) {
  if (!profile) return [];
  const jobText = job
    ? `${getJobTitle(job, language)} ${getJobSummary(job, language)}`.toLowerCase()
    : "";
  const jobTerms = new Set(
    jobText
      .replace(/[^a-z0-9\u3400-\u9fff]+/gi, " ")
      .split(/\s+/)
      .filter((term) => term.length >= 3)
  );

  return profile.completion_questions
    .filter((question) => !question.answered)
    .map((question) => {
      const questionText = `${question.field} ${question.question} ${question.reason}`.toLowerCase();
      const relevance = questionText
        .replace(/[^a-z0-9\u3400-\u9fff]+/gi, " ")
        .split(/\s+/)
        .filter((term) => jobTerms.has(term)).length;
      return {
        question,
        required: isRequiredMatchProfileQuestion(question),
        rank: (isRequiredMatchProfileQuestion(question) ? 1000 : 0) + relevance * 50 + question.priority
      };
    })
    .sort((first, second) => second.rank - first.rank)
    .slice(0, 5);
}

function getMatchQuestionOptions(question: ProfileCompletionQuestion, language: "zh" | "en") {
  const source = `${question.field} ${question.question}`.toLowerCase();
  if (/work[_\s-]?authori[sz]ation|visa|citizenship|right to work/.test(source)) {
    return language === "en"
      ? ["Yes", "No", "Not sure"]
      : ["有", "没有", "不确定"];
  }
  if (/english|language|communication/.test(source)) {
    return language === "en"
      ? ["Basic", "Everyday", "Professional", "Fluent"]
      : ["基础", "日常沟通", "工作沟通", "熟练"];
  }
  if (/project|portfolio/.test(source)) {
    return language === "en" ? ["Yes", "Not yet"] : ["有", "暂无"];
  }
  if (/full[_\s-]?time|part[_\s-]?time|employment[_\s-]?type|work[_\s-]?mode/.test(source)) {
    return language === "en"
      ? ["Full-time", "Part-time", "Flexible"]
      : ["全职", "兼职", "均可"];
  }
  return [];
}

type PrepareWizardProps = {
  activeStep: PrepareStepId;
  audience: WorkspaceAudience;
  externalSection: "workspace" | "profile";
  externalWorkspaceTab: "jobs" | "interview" | "resume";
  externalNavigationKey: number;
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
  onExternalSectionChange?: (value: "workspace" | "profile") => void;
  onExternalWorkspaceTabChange?: (value: "jobs" | "interview" | "resume") => void;
  onCreateJob: () => Promise<RecruitmentJob | false>;
  onCvDraftChange: (value: string) => void;
  onCvTitleChange: (value: string) => void;
  onDeleteCv: (cvId: string) => void;
  onDraftChange: (questionId: string, value: string) => void;
  onDurationChange: (value: number) => void;
  onGenerateApplicationMaterial: () => void;
  onGenerateFitEvaluation: () => Promise<JobFitEvaluation | null>;
  onGenerateProfile: (cvId?: string) => void;
  onSelectProfile: (profileId: string) => void;
  onUpdateSelectedProfile: (cvId?: string) => void;
  onJdDraftChange: (value: string) => void;
  onJdUpload: (file: File | undefined) => Promise<void>;
  onJobDescriptionChange: (value: string) => void;
  onJobTitleChange: (value: string) => void;
  onLanguageChange: (value: ApplicationMaterialLanguage) => void;
  onOpenWizard: (stepId?: PrepareStepId) => void;
  onProfileCompletionSubmit: () => Promise<boolean>;
  onPreviewProfile: () => Promise<void>;
  onRefreshJobs: (params?: ListRecruitmentJobsParams) => Promise<void>;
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
  settingsReturnVersion: number;
  historyReturnVersion: number;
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
  audience,
  externalSection,
  externalWorkspaceTab,
  externalNavigationKey,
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
  onExternalSectionChange,
  onExternalWorkspaceTabChange,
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
  profile,
  profileError,
  profiles,
  profilePreview,
  roleTitle,
  previewingProfile,
  refreshingJobs,
  savingCompletion,
  savingCv,
  settingsReturnVersion,
  historyReturnVersion,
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
  const [showJobMatchCustomJobPage, setShowJobMatchCustomJobPage] = useState(false);
  const [customJobInputMode, setCustomJobInputMode] = useState<"upload" | "paste">("upload");
  const [isJobDescriptionExpanded, setIsJobDescriptionExpanded] = useState(false);
  const [showResumeUpload, setShowResumeUpload] = useState(false);
  const [isResumeCheckExpanded, setIsResumeCheckExpanded] = useState(false);
  const [previewCv, setPreviewCv] = useState<CandidateCV | null>(null);
  const [cvPendingDeletion, setCvPendingDeletion] = useState<CandidateCV | null>(null);
  const [resumeMenuId, setResumeMenuId] = useState("");
  const [editingResumeId, setEditingResumeId] = useState("");
  const [resumeNameDraft, setResumeNameDraft] = useState("");
  const resumeDisplayNames = useResumeDisplayNames();
  const [resumeInputMode, setResumeInputMode] = useState<"file" | "paste">("file");
  const [resumeUploadError, setResumeUploadError] = useState("");
  const [pendingResumeFile, setPendingResumeFile] = useState<{
    name: string;
    format: "PDF" | "Word";
  } | null>(null);
  const [showMoreSettings, setShowMoreSettings] = useState(false);
  const [showInterviewProfilePicker, setShowInterviewProfilePicker] = useState(false);
  const [showJobFilters, setShowJobFilters] = useState(false);
  const [jobSearch, setJobSearch] = useState("");
  const [resumeCheckStatus, setResumeCheckStatus] = useState<"idle" | "checking" | "complete">(
    "idle"
  );
  const [resumeCheckStep, setResumeCheckStep] = useState(0);
  const [jobListFilter, setJobListFilter] = useState<"all" | "studentFriendly">("all");
  const [jobMatchListFilter, setJobMatchListFilter] = useState<
    "latest" | "recommended" | "favorites" | "mine"
  >("latest");
  const [favoriteJobIds] = useState<string[]>(() => {
    try {
      const storedIds = window.localStorage.getItem(favoriteJobsStorageKey);
      return storedIds ? (JSON.parse(storedIds) as string[]) : [];
    } catch {
      return [];
    }
  });
  const customJobStorageKey = `${customJobsStorageKey}:${userId.trim() || "guest"}`;
  const [customJobIds, setCustomJobIds] = useState<string[]>(() => {
    try {
      const storedIds = window.localStorage.getItem(customJobStorageKey);
      return storedIds ? (JSON.parse(storedIds) as string[]) : [];
    } catch {
      return [];
    }
  });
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
  const [jobMatchStage, setJobMatchStage] = useState<
    "profile" | "supplement" | "analyzing" | "report"
  >("profile");
  const [interviewWorkspaceStage, setInterviewWorkspaceStage] = useState<
    "role" | "profile" | "settings"
  >("role");
  const jobListScrollPositionRef = useRef(0);
  const restoreJobListScrollRef = useRef(false);
  const interviewDefaultProfileJobRef = useRef("");
  const interviewPendingProfileIdRef = useRef("");
  const interviewFitRequestKeyRef = useRef("");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspaceTab>("jobs");
  const [profileSection, setProfileSection] = useState<ProfileSection>("home");
  const [returnToJobMatchProfile, setReturnToJobMatchProfile] = useState(false);
  const visibleWorkspaceTab =
    audience === "employer"
      ? "employerJd"
      : activeWorkspaceTab === "employerJd"
        ? "jobs"
        : activeWorkspaceTab;
  const isEnglish = language === "en";
  const resumeCheckReport = useMemo(
    () => buildResumeCheckReport(selectedCv?.content || "", language),
    [language, selectedCv]
  );
  const resumeCheckVisualStep =
    resumeCheckStatus === "idle" ? 1 : resumeCheckStatus === "checking" ? 2 : 3;
  const isProfileSubpage =
    visibleWorkspaceTab === "profile" && profileSection !== "home";
  const profileSectionTitle = {
    account: isEnglish ? "Personal information" : "个人信息",
    resumes: isEnglish ? "My resumes" : "我的简历",
    profiles: isEnglish ? "Career profiles" : "求职资料",
    records: isEnglish ? "My records" : "我的记录"
  }[profileSection as Exclude<ProfileSection, "home">];
  const profileDisplayNames = useProfileDisplayNames();

  useEffect(() => {
    document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
  }, [activeStep, audience, activeWorkspaceTab, profileSection, jobDetailId, showCustomJob, showJobMatchCustomJobPage, showHistory, showResumeUpload]);

  useEffect(() => {
    setResumeCheckStatus("idle");
    setResumeCheckStep(0);
  }, [selectedCvId]);

  useEffect(() => {
    if (resumeCheckStatus !== "checking") return;

    const timers = [
      window.setTimeout(() => setResumeCheckStep(1), 500),
      window.setTimeout(() => setResumeCheckStep(2), 1150),
      window.setTimeout(() => setResumeCheckStep(3), 1800),
      window.setTimeout(() => setResumeCheckStatus("complete"), 2400)
    ];

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [resumeCheckStatus]);

  useEffect(() => {
    try {
      const storedIds = window.localStorage.getItem(customJobStorageKey);
      setCustomJobIds(storedIds ? (JSON.parse(storedIds) as string[]) : []);
    } catch {
      setCustomJobIds([]);
    }
  }, [customJobStorageKey]);

  useEffect(() => {
    if (jobDetailId || !restoreJobListScrollRef.current) return;

    restoreJobListScrollRef.current = false;
    const frameId = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({
        top: jobListScrollPositionRef.current
      });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [jobDetailId]);

  useEffect(() => {
    setJobFilters(emptyJobFilters);
  }, [language]);

  useEffect(() => {
    if (audience !== "candidate") return;

    restoreJobListScrollRef.current = false;
    setShowJobMatchCustomJobPage(false);
    setShowCustomJob(false);
    setShowHistory(false);
    setShowResumeUpload(false);
    setShowJobFilters(false);
    setJobDetailId("");
    setJobMatchStage("profile");
    setInterviewWorkspaceStage("role");
    setReturnToJobMatchProfile(false);
    setResumeCheckStatus("idle");
    setResumeCheckStep(0);

    if (externalSection === "profile") {
      setActiveWorkspaceTab("profile");
      setProfileSection("home");
      return;
    }
    setProfileSection("home");
    setActiveWorkspaceTab(externalWorkspaceTab);
  }, [audience, externalNavigationKey, externalSection, externalWorkspaceTab]);

  useEffect(() => {
    if (!settingsReturnVersion) return;
    setActiveWorkspaceTab("interview");
    setInterviewWorkspaceStage("settings");
    setShowInterviewProfilePicker(false);
  }, [settingsReturnVersion]);

  useEffect(() => {
    if (!historyReturnVersion) return;
    setActiveWorkspaceTab("interview");
    setInterviewWorkspaceStage("role");
    setShowInterviewProfilePicker(false);

    const timerId = window.setTimeout(() => {
      document
        .querySelector<HTMLElement>("[data-interview-history]")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);

    return () => window.clearTimeout(timerId);
  }, [historyReturnVersion]);

  useEffect(() => {
    if (visibleWorkspaceTab !== "interview") return;
    if (!selectedJobId) {
      interviewDefaultProfileJobRef.current = "";
      interviewPendingProfileIdRef.current = "";
      interviewFitRequestKeyRef.current = "";
      setShowInterviewProfilePicker(false);
      return;
    }
    if (!profiles.length) return;
    if (interviewDefaultProfileJobRef.current === selectedJobId) return;

    const latestProfile = [...profiles].sort(
      (left, right) =>
        new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
    )[0];

    interviewDefaultProfileJobRef.current = selectedJobId;
    interviewPendingProfileIdRef.current =
      latestProfile.id === selectedProfileId ? "" : latestProfile.id;
    setShowInterviewProfilePicker(false);
    if (latestProfile.id !== selectedProfileId) onSelectProfile(latestProfile.id);
  }, [onSelectProfile, profiles, selectedJobId, selectedProfileId, visibleWorkspaceTab]);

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

  async function createCustomJob() {
    const createdJob = await onCreateJob();
    if (!createdJob) return false;

    setCustomJobIds((current) => {
      const nextIds = [createdJob.id, ...current.filter((id) => id !== createdJob.id)];
      window.localStorage.setItem(customJobStorageKey, JSON.stringify(nextIds));
      return nextIds;
    });
    return createdJob;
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
      // TODO(backend): upload and parse PDF/DOC/DOCX, then return extracted text for createUserCv.
      onResetCvUpload();
      onCvTitleChange(file.name.replace(/\.[^.]+$/, "") || "已上传简历");
      setPendingResumeFile({
        name: file.name,
        format: extension === "pdf" ? "PDF" : "Word"
      });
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
      setResumeUploadError("PDF/Word 文件解析服务尚未接入，当前暂时无法保存使用。");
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
  const jobMatchJobs = filteredGexJobs
    .filter((job) => {
      if (jobMatchListFilter === "favorites") return favoriteJobIds.includes(job.id);
      if (jobMatchListFilter === "mine") return customJobIds.includes(job.id);
      return true;
    })
    .sort((left, right) => {
    if (jobMatchListFilter !== "recommended") return 0;
    const getRecommendationWeight = (job: RecruitmentJob) =>
      Number(isStudentFriendlyJob(job)) * 4 +
      Number(Boolean(getJobCompanyName(job, language))) +
      Number(Boolean(getJobLocationLabel(job))) +
      Number(Boolean(localizeJobType(job.job_type, language))) +
      Number(Boolean(localizeWorkMode(job.work_mode, language))) +
      Math.min(getJobBadgeLabels(job, language).length, 3);
    return getRecommendationWeight(right) - getRecommendationWeight(left);
  });
  const selectedJobCompany = selectedJob
    ? getJobCompanyPreviewName(selectedJob, language) || jobAnalysis?.company_name || ""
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
    selectedJob &&
    profile &&
    fitEvaluation?.job_id === selectedJob.id &&
    fitEvaluation.profile_id === profile.id &&
    fitEvaluation.source_profile_version === profile.version
      ? fitEvaluation
      : selectedJobFitHistory.find(
          (evaluation) =>
            evaluation.profile_id === profile?.id &&
            evaluation.source_profile_version === profile?.version
        ) || null;
  const matchSupplementQuestions = useMemo(
    () => getMatchSupplementQuestions(profile, selectedJob ?? null, language),
    [language, profile, selectedJob]
  );
  const requiredMatchQuestions = matchSupplementQuestions.filter((item) => item.required);
  const suggestedMatchQuestions = matchSupplementQuestions.filter((item) => !item.required);
  const requiredMatchQuestionsComplete = requiredMatchQuestions.every((item) =>
    completionDrafts[item.question.id]?.trim()
  );
  const hasMatchSupplementDraft = matchSupplementQuestions.some((item) =>
    completionDrafts[item.question.id]?.trim()
  );
  useEffect(() => {
    if (
      visibleWorkspaceTab !== "interview" ||
      !selectedJob ||
      !profile ||
      currentJobFitEvaluation ||
      generatingFit
    ) {
      return;
    }
    if (
      interviewPendingProfileIdRef.current &&
      interviewPendingProfileIdRef.current !== profile.id
    ) {
      return;
    }

    interviewPendingProfileIdRef.current = "";
    const requestKey = `${selectedJob.id}:${profile.id}:${profile.version}`;
    if (interviewFitRequestKeyRef.current === requestKey) return;

    interviewFitRequestKeyRef.current = requestKey;
    void onGenerateFitEvaluation().then((evaluation) => {
      if (!evaluation) interviewFitRequestKeyRef.current = "";
    });
  }, [
    currentJobFitEvaluation,
    generatingFit,
    onGenerateFitEvaluation,
    profile,
    selectedJob,
    visibleWorkspaceTab
  ]);

  function renderRoleSelectionCard(job: RecruitmentJob, onSelect?: () => void) {
    const selected = job.id === selectedJobId;
    const companyName = getJobCompanyPreviewName(job, language);
    const locationLabel = getJobLocationLabel(job);
    const jobTypeLabel = localizeJobType(job.job_type, language);
    const workModeLabel = localizeWorkMode(job.work_mode, language);
    const badgeLabels = getJobBadgeLabels(job, language);

    return (
      <div
        key={job.id}
        className={`relative w-full rounded-[15px] border px-3.5 py-3 text-left transition ${
          selected
            ? "border-brand bg-[#f8fbff] shadow-[0_8px_20px_rgba(54,120,255,0.09)]"
            : "border-[#dce4ef] bg-white shadow-[0_5px_14px_rgba(42,72,115,0.045)] hover:border-brand/35"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectJob(job.id);
            onSelect?.();
          }}
          aria-pressed={selected}
          className="block w-full text-left active:scale-[0.99]"
        >
          <span className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-[#eef5ff] text-brand">
              <BriefcaseBusiness size={19} strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1 pt-0.5">
              <span className="block text-[15px] font-bold leading-5 text-ink">
                {getJobTitle(job, language)}
              </span>
              {companyName ? (
                <span className="mt-0.5 block truncate text-[12px] text-[#71819a]">
                  {companyName}
                </span>
              ) : null}
            </span>
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border transition ${
                selected
                  ? "border-brand bg-brand text-white shadow-[0_5px_12px_rgba(54,120,255,0.22)]"
                  : "border-[#bdc9d9] bg-white text-transparent"
              }`}
            >
              <CheckCircle2 size={15} strokeWidth={2.5} />
            </span>
          </span>

          <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-[52px] text-[11px] text-[#60718a]">
            {locationLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} strokeWidth={1.9} />
                {locationLabel}
              </span>
            ) : null}
            {jobTypeLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <BriefcaseBusiness size={13} strokeWidth={1.9} />
                {jobTypeLabel}
              </span>
            ) : null}
            {workModeLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <Monitor size={13} strokeWidth={1.9} />
                {workModeLabel}
              </span>
            ) : null}
          </span>

          {badgeLabels.length ? (
            <span className="mt-2.5 flex flex-wrap gap-1.5 pl-[52px]">
              {badgeLabels.slice(0, 4).map((badge) => (
                <span
                  key={badge}
                  className="rounded-md bg-[#eef6ff] px-2 py-1 text-[10px] font-semibold leading-none text-brand"
                >
                  {badge}
                </span>
              ))}
            </span>
          ) : null}
        </button>
      </div>
    );
  }

  function openJobDetail(jobId: string) {
    jobListScrollPositionRef.current =
      document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTop ?? 0;
    restoreJobListScrollRef.current = false;
    onSelectJob(jobId);
    setJobDetailId(jobId);
    setJobMatchStage("profile");
    setIsJobDescriptionExpanded(false);
  }

  function closeJobDetail() {
    restoreJobListScrollRef.current = true;
    setJobDetailId("");
    setJobMatchStage("profile");
    setIsJobDescriptionExpanded(false);
  }

  function selectInterviewJob(jobId: string) {
    interviewDefaultProfileJobRef.current = "";
    interviewPendingProfileIdRef.current = "";
    interviewFitRequestKeyRef.current = "";
    setShowInterviewProfilePicker(false);
    onSelectJob(jobId);
    setInterviewWorkspaceStage("profile");
  }

  function renderInterviewWorkspace() {
    if (interviewWorkspaceStage === "role") {
      return (
        <>
          <section className={`${surfaceCardClass} mt-4`}>
            <SectionTitle
              icon={<BriefcaseBusiness size={18} />}
              title={isEnglish ? "Choose an interview role" : "选择面试岗位"}
              description={
                isEnglish
                  ? "Choose a role and we will prepare a targeted mock interview."
                  : "选择一个岗位，我们将结合你的求职档案准备针对性的模拟面试。"
              }
            />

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
              onClick={() => setShowJobMatchCustomJobPage(true)}
              className={`${secondaryButtonClass} mt-3 flex h-11 w-full items-center justify-center gap-2 px-4`}
            >
              <Plus size={16} />
              {isEnglish ? "Add your own role" : "添加自己的岗位"}
            </button>

            <div className="mt-5 flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-ink">
                {jobListFilter === "all"
                  ? isEnglish ? "All roles" : "全部岗位"
                  : isEnglish ? "Student-friendly roles" : "留学生友好岗位"}
              </h2>
              <span className="text-[12px] text-[#71819a]">
                {isEnglish
                  ? `${filteredGexJobs.length} ${filteredGexJobs.length === 1 ? "role" : "roles"}`
                  : `${filteredGexJobs.length} 个岗位`}
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {filteredGexJobs.map((job) =>
                renderRoleSelectionCard(job, () => selectInterviewJob(job.id))
              )}
              {filteredGexJobs.length === 0 ? (
                <div className="rounded-[14px] border border-[#dce4ef] bg-white px-5 py-7 text-center shadow-soft">
                  <Search className="mx-auto text-brand" size={23} strokeWidth={1.8} />
                  <p className="mt-3 text-sm font-semibold text-ink">
                    {isEnglish ? "No matching roles found" : "没有找到匹配的岗位"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {isEnglish
                      ? "Try another search term or add your own role."
                      : "尝试更换搜索词，也可以添加自己的岗位。"}
                  </p>
                </div>
              ) : null}
            </div>

            {jobsError ? (
              <p className="mt-3 rounded-[12px] bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                {isEnglish
                  ? "The role list could not be refreshed. Available roles are shown."
                  : "岗位列表暂时无法更新，当前显示可用岗位。"}
              </p>
            ) : null}
          </section>

          <section data-interview-history className={`${surfaceCardClass} mt-4`}>
            <SectionTitle
              icon={<History size={18} />}
              title={isEnglish ? "Mock interview history" : "模拟面试历史"}
              description={
                isEnglish
                  ? "Review or continue previous practice sessions."
                  : "查看已经完成或仍在进行的模拟面试。"
              }
            />
            <HistoryLists
              fitHistory={[]}
              interviewHistory={history}
              loading={loading}
              onSelectFit={(evaluation) => onSelectFitEvaluation(evaluation)}
              onRestore={(sessionId) => void onRestore(sessionId)}
              showFitHistory={false}
            />
          </section>
        </>
      );
    }

    if (interviewWorkspaceStage === "profile") {
      return (
        <section className="safe-bottom flex min-h-full flex-col px-4 pb-24 pt-4">
          <button
            type="button"
            onClick={() => setInterviewWorkspaceStage("role")}
            className="mb-3 flex items-center gap-1 self-start text-[13px] font-semibold text-[#50607a]"
          >
            <ChevronLeft size={18} />
            {isEnglish ? "Choose another role" : "重新选择岗位"}
          </button>

          <div>
            <h2 className="text-[25px] font-bold tracking-[-0.03em] text-ink">
              {isEnglish ? "Prepare this interview" : "准备本次模拟面试"}
            </h2>
            <p className="mt-2 text-[14px] leading-6 text-muted">
              {isEnglish
                ? "Your latest career profile is selected automatically."
                : "系统已自动使用最近更新的求职档案。"}
            </p>
          </div>

          {selectedJob ? (
            <section className={`${surfaceCardClass} mt-5`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-[#eef5ff] text-brand">
                    <BriefcaseBusiness size={19} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#71819a]">
                      {isEnglish ? "Interview role" : "面试岗位"}
                    </p>
                    <h3 className="mt-1 text-[15px] font-bold leading-5 text-ink">
                      {getJobTitle(selectedJob, language)}
                    </h3>
                    {getJobCompanyPreviewName(selectedJob, language) ? (
                      <p className="mt-1 text-xs text-[#71819a]">
                        {getJobCompanyPreviewName(selectedJob, language)}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInterviewWorkspaceStage("role")}
                  className="shrink-0 text-[13px] font-semibold text-brand"
                >
                  {isEnglish ? "Change" : "更换岗位"}
                </button>
              </div>
            </section>
          ) : null}

          {!profile ? (
            <section className={`${surfaceCardClass} mt-4`}>
              <SectionTitle
                icon={<UserRound size={18} />}
                title={isEnglish ? "Career profile needed" : "需要求职档案"}
                description={
                  isEnglish
                    ? "Create a career profile before starting a mock interview."
                    : "请先创建一份求职档案，再准备模拟面试。"
                }
              />
              <button
                type="button"
                onClick={() => {
                  setActiveWorkspaceTab("profile");
                  setProfileSection("profiles");
                }}
                className={`${primaryButtonClass} mt-4 h-11 w-full px-4`}
              >
                {isEnglish ? "Create career profile" : "创建求职档案"}
              </button>
            </section>
          ) : (
            <section className={`${surfaceCardClass} mt-4`}>
              <div className="flex items-start justify-between gap-3">
                <SectionTitle
                  icon={<UserRound size={18} />}
                  title={isEnglish ? "Career profile in use" : "本次使用的求职档案"}
                  description={
                    isEnglish
                      ? "Interview questions will be based on this profile."
                      : "面试问题将结合这份档案中的经历生成。"
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowInterviewProfilePicker((visible) => !visible)}
                  className="shrink-0 pt-1 text-[13px] font-semibold text-brand"
                  aria-expanded={showInterviewProfilePicker}
                >
                  {showInterviewProfilePicker
                    ? isEnglish ? "Done" : "完成"
                    : isEnglish ? "Change" : "更换档案"}
                </button>
              </div>

              <div className="mt-4 flex items-start gap-3 rounded-[14px] border border-[#dce5f1] bg-white p-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-[#eef5ff] text-brand">
                  <UserRound size={19} strokeWidth={1.9} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 text-[14px] font-bold leading-5 text-ink">
                      {getProfileDisplayName(profile, profileDisplayNames)}
                    </p>
                    <span className="shrink-0 rounded-full bg-[#eef6ff] px-2 py-1 text-[10px] font-semibold text-brand">
                      {isEnglish
                        ? `${profile.completeness_score}% complete`
                        : `完整度 ${profile.completeness_score}%`}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#8795aa]">
                    {isEnglish ? "Updated" : "最近更新"} {formatDate(profile.updated_at)}
                  </p>
                  {getLocalizedProfileSkillNames(profile, language).length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {getLocalizedProfileSkillNames(profile, language)
                        .slice(0, 3)
                        .map((skill) => (
                          <span
                            key={skill}
                            className="rounded-md bg-[#f2f6fb] px-2 py-1 text-[10px] font-medium text-[#52647d]"
                          >
                            {skill}
                          </span>
                        ))}
                    </div>
                  ) : null}
                </div>
              </div>

              {showInterviewProfilePicker ? (
                <div className="mt-3 space-y-2 border-t border-[#e6ecf4] pt-3">
                  {[...profiles]
                    .sort(
                      (left, right) =>
                        new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
                    )
                    .map((item) => {
                      const selected = item.id === selectedProfileId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            interviewFitRequestKeyRef.current = "";
                            onSelectProfile(item.id);
                            setShowInterviewProfilePicker(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-[12px] border border-[#dce5f1] bg-white px-3 py-3 text-left transition active:bg-[#f6f9fd]"
                        >
                          <span
                            className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                              selected
                                ? "border-brand bg-brand text-white"
                                : "border-[#bdc9d9] text-transparent"
                            }`}
                          >
                            <CheckCircle2 size={14} strokeWidth={2.5} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold text-ink">
                              {getProfileDisplayName(item, profileDisplayNames)}
                            </span>
                            <span className="mt-0.5 block text-[10px] text-[#8795aa]">
                              {isEnglish ? "Updated" : "最近更新"} {formatDate(item.updated_at)}
                            </span>
                          </span>
                          <span className="text-[10px] font-semibold text-brand">
                            {item.completeness_score}%
                          </span>
                        </button>
                      );
                    })}
                </div>
              ) : null}

              <div
                className={`mt-4 flex items-center gap-3 rounded-[12px] px-3.5 py-3 ${
                  currentJobFitEvaluation
                    ? "bg-[#eefaf5] text-[#16845a]"
                    : fitError
                      ? "bg-[#fff6f2] text-[#b64c32]"
                      : "bg-[#eef6ff] text-brand"
                }`}
              >
                {currentJobFitEvaluation ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <RefreshCw size={17} className={generatingFit ? "animate-spin" : ""} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">
                    {currentJobFitEvaluation
                      ? isEnglish ? "Interview preparation complete" : "本次模拟面试已准备好"
                      : fitError
                        ? isEnglish ? "Preparation could not be completed" : "暂时无法完成准备"
                        : isEnglish ? "Preparing your mock interview..." : "正在准备本次模拟面试…"}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-4 opacity-80">
                    {currentJobFitEvaluation
                      ? isEnglish
                        ? "The role and profile have been combined for question planning."
                        : "岗位与求职档案已用于生成本次面试策略。"
                      : isEnglish
                        ? "Combining the role requirements with your profile."
                        : "正在结合岗位要求和当前求职档案。"}
                  </p>
                </div>
                {fitError ? (
                  <button
                    type="button"
                    onClick={() => {
                      interviewFitRequestKeyRef.current = "";
                      void onGenerateFitEvaluation();
                    }}
                    className="shrink-0 text-[12px] font-semibold"
                  >
                    {isEnglish ? "Retry" : "重试"}
                  </button>
                ) : null}
              </div>
            </section>
          )}

          <div className="safe-bottom sticky bottom-0 z-20 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
            <button
              type="button"
              disabled={!currentJobFitEvaluation || !profile}
              onClick={() => setInterviewWorkspaceStage("settings")}
              className={`${primaryButtonClass} h-12 w-full px-4`}
            >
              {currentJobFitEvaluation
                ? isEnglish ? "Continue to interview setup" : "进入面试设置"
                : isEnglish ? "Preparing interview..." : "正在准备面试…"}
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="safe-bottom flex min-h-full flex-col px-4 pb-24 pt-4">
        <button
          type="button"
          onClick={() => setInterviewWorkspaceStage("profile")}
          className="mb-3 flex items-center gap-1 self-start text-[13px] font-semibold text-[#50607a]"
        >
          <ChevronLeft size={18} />
          {isEnglish ? "Back" : "返回"}
        </button>

        <div>
          <h2 className="text-[25px] font-bold tracking-[-0.03em] text-ink">
            {isEnglish ? "Interview setup" : "面试设置"}
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            {isEnglish
              ? "Choose the round and duration for this practice."
              : "选择本次模拟的面试轮次和时长。"}
          </p>
        </div>

        {selectedJob && profile ? (
          <section className={`${surfaceCardClass} mt-5`}>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-[#eef5ff] text-brand">
                <BriefcaseBusiness size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-bold leading-5 text-ink">
                  {getJobTitle(selectedJob, language)}
                </h3>
                <p className="mt-1 text-xs text-[#71819a]">
                  {getProfileDisplayName(profile, profileDisplayNames)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInterviewWorkspaceStage("profile")}
                className="shrink-0 text-[12px] font-semibold text-brand"
              >
                {isEnglish ? "Change profile" : "更换档案"}
              </button>
            </div>
          </section>
        ) : null}

        <div className="mt-4 space-y-4">
          <SettingChoiceCard
            icon={<UsersRound size={18} />}
            label={isEnglish ? "Interview round" : "面试轮次"}
            value={interviewStage}
            options={stageOptions.map((option) => ({
              value: option.value,
              label: isEnglish
                ? option.value === "general"
                  ? "Full interview"
                  : option.value === "hr"
                    ? "Initial conversation"
                    : option.value === "team_leader"
                      ? "Professional interview"
                      : "Final interview"
                : option.label.replace("（推荐）", ""),
              description:
                option.value === "general"
                  ? isEnglish ? "Recommended" : "推荐"
                  : undefined
            }))}
            onChange={(value) => onSelectInterviewStage(value as InterviewStage)}
          />
          <SettingChoiceCard
            icon={<Clock3 size={18} />}
            label={isEnglish ? "Duration" : "面试时长"}
            value={String(duration)}
            options={[
              { value: "10", label: isEnglish ? "10 min" : "10 分钟" },
              {
                value: "20",
                label: isEnglish ? "20 min" : "20 分钟",
                description: isEnglish ? "Recommended" : "推荐"
              },
              { value: "30", label: isEnglish ? "30 min" : "30 分钟" }
            ]}
            columns={3}
            onChange={(value) => onDurationChange(Number(value))}
          />
        </div>

        <div className="mt-4 rounded-[13px] bg-[#eef6ff] px-4 py-3 text-[12px] leading-5 text-[#5f7592]">
          {isEnglish
            ? "Questions and follow-ups will adapt to the selected role, profile, round and duration."
            : "题目和追问将根据岗位、求职档案、面试轮次和时长动态生成。"}
        </div>

        <button
          type="button"
          onClick={() => setInterviewWorkspaceStage("role")}
          className="mt-4 text-center text-[13px] font-semibold text-brand"
        >
          {isEnglish ? "View mock interview history" : "查看模拟面试历史"}
        </button>

        <div className="safe-bottom sticky bottom-0 z-20 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
          <button
            type="button"
            disabled={!canStartInterview || loading || !currentJobFitEvaluation}
            onClick={onStartInterview}
            className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-4`}
          >
            <CirclePlay size={18} />
            {loading
              ? isEnglish ? "Generating interview questions..." : "正在生成面试问题..."
              : isEnglish ? "Start mock interview" : "开始模拟面试"}
          </button>
        </div>
      </section>
    );
  }

  async function runJobMatchAnalysis() {
    setJobMatchStage("analyzing");
    const [evaluation] = await Promise.all([
      onGenerateFitEvaluation(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 3200)),
    ]);
    setJobMatchStage(evaluation ? "report" : "profile");
  }

  async function continueFromMatchSupplement(saveDrafts: boolean) {
    if (!requiredMatchQuestionsComplete) return;
    if (saveDrafts && hasMatchSupplementDraft) {
      const saved = await onProfileCompletionSubmit();
      if (!saved) return;
    }
    await runJobMatchAnalysis();
  }

  if (showJobMatchCustomJobPage) {
    const canSaveCustomJob =
      !creatingJob &&
      (customJobInputMode === "paste" ||
        (Boolean(customJobFilename) && !pendingCustomJobFile)) &&
      Boolean(newJobTitle.trim()) &&
      newJobDescription.trim().length >= 20 &&
      newJobDescription.length <= 5000;
    const customJobSaveIssue = (() => {
      if (customJobInputMode === "upload") {
        if (pendingCustomJobFile) {
          return isEnglish
            ? "PDF and Word parsing needs backend support. Use TXT, MD, or paste the JD for now."
            : "PDF、Word 仍需接入内容解析；目前请使用 TXT、MD，或直接粘贴 JD。";
        }
        if (!customJobFilename) {
          return isEnglish
            ? "Choose a TXT or MD file first."
            : "请先选择一份 TXT 或 MD 岗位文件。";
        }
      }
      if (!newJobTitle.trim()) {
        return isEnglish ? "Enter the role title first." : "请先填写岗位名称。";
      }
      if (!newJobDescription.trim()) {
        return isEnglish ? "Paste the job description first." : "请先粘贴岗位描述。";
      }
      if (newJobDescription.trim().length < 20) {
        return isEnglish
          ? "Enter at least 20 characters in the job description."
          : `岗位描述至少需要 20 个字，当前为 ${newJobDescription.trim().length} 个字。`;
      }
      return "";
    })();

    return (
      <section className="safe-bottom flex min-h-full flex-col bg-white px-4 pb-24 pt-4">
        <header className="relative flex min-h-11 items-center justify-center">
          <button
            type="button"
            onClick={() => setShowJobMatchCustomJobPage(false)}
            aria-label={isEnglish ? "Back" : "返回"}
            className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[17px] font-semibold text-ink">
            {isEnglish ? "Add your own role" : "添加自己的岗位"}
          </h1>
        </header>

        <div className="mt-5 flex items-center justify-between text-[13px] font-medium text-[#50607a]">
          <span>{isEnglish ? "Step 1 of 4" : "第 1 步，共 4 步"}</span>
          <span>25%</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]" aria-hidden="true">
          <div className="h-full w-1/4 rounded-full bg-brand" />
        </div>

        <div className="mt-7">
          <h2 className="text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-ink">
            {isEnglish ? "Add a job description" : "添加岗位描述"}
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            {isEnglish
              ? "Upload a job file or paste the full JD. Saved roles will appear under Mine."
              : "上传岗位文件或粘贴完整 JD，保存后可在“我的”中找到。"}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-[14px] bg-[#eef3f8] p-1.5">
          <button
            type="button"
            onClick={() => setCustomJobInputMode("upload")}
            className={`flex h-11 items-center justify-center gap-2 rounded-[10px] text-[13px] font-semibold transition ${
              customJobInputMode === "upload"
                ? "bg-white text-brand shadow-soft"
                : "text-[#60718a]"
            }`}
          >
            <Upload size={16} />
            {isEnglish ? "Upload file" : "上传文件"}
          </button>
          <button
            type="button"
            onClick={() => setCustomJobInputMode("paste")}
            className={`flex h-11 items-center justify-center gap-2 rounded-[10px] text-[13px] font-semibold transition ${
              customJobInputMode === "paste"
                ? "bg-white text-brand shadow-soft"
                : "text-[#60718a]"
            }`}
          >
            <Clipboard size={16} />
            {isEnglish ? "Paste JD" : "粘贴 JD"}
          </button>
        </div>

        {customJobInputMode === "upload" ? (
          <div className="mt-5 space-y-4">
            <label className="flex cursor-pointer items-center gap-3 rounded-[16px] border border-dashed border-[#bcd3f5] bg-[#f8fbff] p-4 transition active:scale-[0.99]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-white text-brand shadow-soft">
                <FileUp size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold text-ink">
                  {customJobFilename
                    ? isEnglish
                      ? "Job file selected"
                      : "岗位文件已选择"
                    : isEnglish
                      ? "Choose a job file"
                      : "选择岗位文件"}
                </span>
                <span className="mt-1 block truncate text-xs text-[#71819a]">
                  {customJobFilename ||
                    (isEnglish
                      ? "PDF, Word, TXT and MD"
                      : "支持 PDF、Word、TXT、MD 格式")}
                </span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold text-brand">
                {customJobFilename
                  ? isEnglish
                    ? "Choose again"
                    : "重新选择"
                  : isEnglish
                    ? "Choose"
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
              <p className="text-xs leading-5 text-red-600">{customJobFileError}</p>
            ) : pendingCustomJobFile ? (
              <div className="flex items-start gap-2 rounded-[12px] bg-[#fff8ed] px-3 py-2.5 text-xs leading-5 text-[#9a641f]">
                <AlertTriangle className="mt-0.5 shrink-0" size={15} />
                <span>
                  {isEnglish
                    ? "The file is selected. PDF and Word parsing still needs backend support before this role can be saved."
                    : "文件已选择。PDF、Word 的岗位内容读取仍需后端接入，暂时不能直接保存。"}
                </span>
              </div>
            ) : customJobFilename && newJobDescription.trim() ? (
              <div className="rounded-[14px] border border-[#dce5f1] bg-white p-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <CheckCircle2 className="text-[#11a86b]" size={17} />
                  {isEnglish ? "Job content is ready" : "岗位内容已读取"}
                </div>
                <p className="mt-2 line-clamp-3 text-xs leading-5 text-[#60718a]">
                  {newJobDescription}
                </p>
              </div>
            ) : (
              <p className="text-xs leading-5 text-[#71819a]">
                {isEnglish
                  ? "TXT and MD files can be read directly."
                  : "TXT、MD 文件可直接读取岗位内容。"}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <label className="block">
              <span className="text-[14px] font-bold text-ink">
                {isEnglish ? "Role title" : "岗位名称"}
              </span>
              <input
                value={newJobTitle}
                onChange={(event) => onJobTitleChange(event.target.value)}
                maxLength={100}
                placeholder={isEnglish ? "For example: Front Desk Agent" : "例如：酒店前台"}
                className="mt-2 h-[52px] w-full rounded-[14px] border border-[#d5deea] bg-white px-4 text-[14px] text-ink outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:ring-4 focus:ring-brand/10"
              />
            </label>
            <label className="block">
              <span className="text-[14px] font-bold text-ink">
                {isEnglish ? "Job description" : "岗位描述"}
              </span>
              <span className="relative mt-2 block">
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
                  rows={7}
                  placeholder={
                    isEnglish
                      ? "Paste the responsibilities and application requirements"
                      : "粘贴岗位职责和申请要求"
                  }
                  className="min-h-[170px] w-full resize-none rounded-[14px] border border-[#d5deea] bg-white px-4 pb-10 pt-4 text-[14px] leading-6 text-ink outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:ring-4 focus:ring-brand/10"
                />
                <span className="pointer-events-none absolute bottom-3 right-4 text-xs tabular-nums text-[#71819a]">
                  {newJobDescription.length} / 5000
                </span>
              </span>
            </label>
            <div className="flex items-center gap-2.5 rounded-[13px] bg-[#eef6ff] px-4 py-3 text-[12px] leading-5 text-[#5f7592]">
              <Sparkles className="shrink-0 text-brand" size={17} />
              {isEnglish
                ? "No formatting needed. Paste the complete JD directly."
                : "不用整理格式，直接粘贴完整 JD 即可。"}
            </div>
          </div>
        )}

        {createJobError ? (
          <p className="mt-4 text-sm text-red-600">
            {isEnglish
              ? "The role could not be saved. Check the content and try again."
              : "暂时无法保存岗位，请检查内容后重试。"}
          </p>
        ) : null}

        <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
          {customJobSaveIssue ? (
            <p className="mb-2 text-center text-[12px] leading-5 text-[#71819a]">
              {customJobSaveIssue}
            </p>
          ) : null}
          <button
            type="button"
            disabled={!canSaveCustomJob}
            onClick={() => {
              void createCustomJob().then((created) => {
                if (!created) return;
                setJobMatchListFilter("mine");
                setShowJobMatchCustomJobPage(false);
                if (visibleWorkspaceTab === "interview") {
                  setInterviewWorkspaceStage("profile");
                }
              });
            }}
            className={`${primaryButtonClass} h-12 w-full px-4`}
          >
            {creatingJob
              ? isEnglish
                ? "Saving..."
                : "正在保存..."
              : isEnglish
                ? "Save and use this role"
                : "保存并使用这个岗位"}
          </button>
        </div>
      </section>
    );
  }

  if (jobDetailId && selectedJob && !returnToJobMatchProfile) {
    if (jobMatchStage === "supplement") {
      const questionGroups = [
        {
          id: "required",
          title: isEnglish ? "Required confirmation" : "需要确认",
          description: isEnglish
            ? "These details affect how the role match is assessed."
            : "这些信息会影响岗位匹配判断，请确认后继续。",
          items: requiredMatchQuestions
        },
        {
          id: "suggested",
          title: isEnglish ? "Suggested details" : "建议补充",
          description: isEnglish
            ? "You can continue without answering these questions."
            : "不填写也可以继续，本次只展示与当前岗位较相关的问题。",
          items: suggestedMatchQuestions
        }
      ].filter((group) => group.items.length);

      return (
        <section className="safe-bottom flex min-h-full flex-col bg-[#f6f8fc] px-4 pt-4">
          <header className="relative flex min-h-11 items-center justify-center">
            <button
              type="button"
              onClick={() => setJobMatchStage("profile")}
              aria-label={isEnglish ? "Back" : "返回"}
              className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
            >
              <ChevronLeft size={22} />
            </button>
            <h1 className="text-[17px] font-semibold text-ink">
              {isEnglish ? "Job Match" : "岗位匹配"}
            </h1>
          </header>

          <main className="pb-28">
            <h2 className="mt-6 text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-ink">
              {isEnglish ? "Add career information" : "补充求职信息"}
            </h2>
            <p className="mt-2 text-[14px] leading-6 text-muted">
              {isEnglish
                ? "Answer the question below to improve your job match result."
                : "回答以下问题，帮助我们更准确评估岗位匹配度。"}
            </p>

            <div className="mt-5 space-y-5">
              {questionGroups.map((group) => (
                <section key={group.id}>
                  {group.id === "required" ? (
                    <div className="mb-3 rounded-[12px] bg-[#fff7eb] px-3 py-2.5">
                      <h3 className="text-[13px] font-bold text-[#9b6117]">{group.title}</h3>
                      <p className="mt-0.5 text-[11px] leading-5 text-[#92734c]">
                        {group.description}
                      </p>
                    </div>
                  ) : null}

                  <div className="space-y-3">
                    {group.items.map(({ question }) => {
                      const options = getMatchQuestionOptions(question, language);
                      const answer = completionDrafts[question.id] || "";
                      const questionNumber =
                        matchSupplementQuestions.findIndex(
                          (item) => item.question.id === question.id
                        ) + 1;
                      return (
                        <article
                          key={question.id}
                          className="rounded-[14px] border border-[#dce5f1] bg-white p-4 shadow-soft"
                        >
                          <p className="text-[13px] font-semibold leading-5 text-ink">
                            {matchSupplementQuestions.length > 1 ? `${questionNumber}. ` : ""}
                            {localizeProfileQuestion(question.question, language)}
                          </p>
                          {options.length ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {options.map((option) => (
                                <button
                                  key={option}
                                  type="button"
                                  onClick={() => onDraftChange(question.id, option)}
                                  className={`min-h-9 rounded-[10px] border px-3 text-[12px] font-semibold transition ${
                                    answer === option
                                      ? "border-brand bg-[#eef5ff] text-brand"
                                      : "border-[#dce5f1] bg-white text-[#50607a]"
                                  }`}
                                >
                                  {option}
                                </button>
                              ))}
                            </div>
                          ) : null}
                          <textarea
                            value={answer}
                            onChange={(event) => onDraftChange(question.id, event.target.value)}
                            rows={2}
                            placeholder={
                              options.length
                                ? isEnglish
                                  ? "Add details if needed"
                                  : "补充说明（选填）"
                                : isEnglish
                                  ? "Add your answer"
                                  : "输入补充内容"
                            }
                            className="mt-3 w-full rounded-[12px] border border-[#e2e9f3] bg-[#fbfcfe] px-3 py-2 text-[13px] leading-5 text-ink outline-none transition placeholder:text-[#95a1b4] focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
                          />
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <p className="mt-5 flex items-start gap-2 rounded-[12px] bg-[#eef6ff] px-3 py-3 text-[11px] leading-5 text-[#506b96]">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-brand" />
              {isEnglish
                ? "Your answer will be saved to this career profile."
                : "回答将保存至当前求职档案。"}
            </p>
            {profileError ? (
              <p className="mt-3 text-xs leading-5 text-amber-700">{profileError}</p>
            ) : null}
          </main>

          <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-auto grid grid-cols-[0.9fr_1.35fr] gap-2 border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
            <button
              type="button"
              disabled={!requiredMatchQuestionsComplete || savingCompletion || generatingFit}
              onClick={() => void continueFromMatchSupplement(requiredMatchQuestions.length > 0)}
              className={`${outlineActionClass} h-12 px-3`}
            >
              {requiredMatchQuestions.length
                ? isEnglish
                  ? "Skip suggestions"
                  : "跳过建议项"
                : isEnglish
                  ? "Skip for now"
                  : "暂时跳过"}
            </button>
            <button
              type="button"
              disabled={
                !requiredMatchQuestionsComplete ||
                !hasMatchSupplementDraft ||
                savingCompletion ||
                generatingFit
              }
              onClick={() => void continueFromMatchSupplement(true)}
              className={`${primaryButtonClass} h-12 px-3`}
            >
              {savingCompletion
                ? isEnglish
                  ? "Saving..."
                  : "正在保存..."
                : isEnglish
                  ? "Save and continue"
                  : "保存并继续"}
            </button>
          </div>
        </section>
      );
    }

    if (jobMatchStage === "analyzing") {
      const analysisItems = isEnglish
        ? ["Role requirements", "Work experience", "Education", "Skills", "Career profile"]
        : ["岗位要求", "工作经历", "教育背景", "技能", "求职资料"];

      return (
        <section className="safe-bottom flex min-h-full flex-col bg-white px-5 pb-8 pt-4">
          <header className="flex min-h-11 items-center justify-center">
            <h1 className="text-[17px] font-semibold text-ink">
              {isEnglish ? "Job Match" : "岗位匹配"}
            </h1>
          </header>

          <div className="mt-5 flex items-center justify-between text-[13px] font-medium text-[#50607a]">
            <span>{isEnglish ? "Step 3 of 4" : "第 3 步，共 4 步"}</span>
            <span>75%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]" aria-hidden="true">
            <div className="analysis-step-progress h-full w-3/4 rounded-full bg-brand" />
          </div>

          <main className="flex flex-1 flex-col items-center pt-14 text-center">
            <div className="analysis-ai-mark relative grid h-24 w-24 place-items-center" aria-hidden="true">
              <span className="analysis-ai-ring absolute inset-0 rounded-full border border-brand/15" />
              <span className="absolute inset-2 rounded-full border border-brand/20 bg-[#eef6ff]" />
              <span className="analysis-ai-core relative grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-[0_12px_28px_rgba(54,120,255,0.28)]">
                <Sparkles size={25} />
              </span>
            </div>

            <h2 className="mt-8 text-[24px] font-bold tracking-[-0.03em] text-ink">
              {isEnglish ? "Analysing your role match" : "正在分析岗位匹配度"}
            </h2>
            <p className="mt-5 max-w-[300px] text-[16px] font-bold leading-6 text-ink">
              {roleTitle}
            </p>
            {selectedJobCompany ? (
              <p className="mt-1 text-[14px] text-[#71819a]">{selectedJobCompany}</p>
            ) : null}

            <section className="mt-8 w-full rounded-[16px] border border-[#dce5f1] bg-[#f8fbff] p-4 text-left">
              <p className="text-[14px] font-bold text-ink">
                {isEnglish ? "AI is reviewing" : "正在结合"}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3" aria-live="polite">
                {analysisItems.map((item, index) => (
                  <span
                    key={item}
                    className="analysis-check-item flex items-center gap-2 text-[13px] text-[#50607a]"
                    style={{ animationDelay: `${index * 0.55}s` }}
                  >
                    <CheckCircle2
                      size={16}
                      className="analysis-check-icon shrink-0 text-brand"
                      style={{ animationDelay: `${index * 0.55 + 0.22}s` }}
                    />
                    {item}
                  </span>
                ))}
              </div>
            </section>

            <p className="mt-5 flex items-center gap-2 text-[13px] text-[#7a8aa0]">
              <RefreshCw size={14} className="animate-spin text-brand" />
              {isEnglish ? "This usually takes a few seconds" : "预计需要几秒"}
            </p>
          </main>
        </section>
      );
    }

    if (jobMatchStage === "report") {
      return (
        <section className="safe-bottom flex min-h-full flex-col bg-[#f6f8fc] px-4 pt-4">
          <header className="relative flex min-h-11 items-center justify-center">
            <button
              type="button"
              onClick={() => setJobMatchStage("profile")}
              aria-label="返回"
              className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a]"
            >
              <ChevronLeft size={22} />
            </button>
            <h1 className="text-[17px] font-semibold text-ink">岗位匹配结果</h1>
          </header>

          <div className="mt-5 flex items-center justify-between text-[13px] font-medium text-[#50607a]">
            <span>第 4 步，共 4 步</span>
            <span>100%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]" aria-hidden="true">
            <div className="h-full w-full rounded-full bg-brand" />
          </div>

          <div className="mt-7">
            <h2 className="text-[20px] font-bold leading-7 tracking-[-0.02em] text-ink">
              {roleTitle}
            </h2>
            {selectedJobCompany ? (
              <p className="mt-1 text-[14px] leading-6 text-muted">{selectedJobCompany}</p>
            ) : null}
          </div>

          <section className="mt-6 pb-6">
            {loadingFitDetail ? (
              <p className="flex items-center gap-2 rounded-[14px] border border-[#dce5f1] bg-white px-4 py-3 text-xs text-muted">
                <RefreshCw size={14} className="animate-spin text-brand" />
                正在加载完整匹配评估...
              </p>
            ) : null}
            {currentJobFitEvaluation ? (
              <FitEvaluationDetailContent evaluation={currentJobFitEvaluation} />
            ) : (
              <div className="rounded-[14px] border border-[#dce5f1] bg-white p-4 text-center">
                <p className="text-sm font-semibold text-ink">暂未生成匹配评估</p>
                {fitError ? <p className="mt-2 text-xs leading-5 text-amber-700">{fitError}</p> : null}
                <button
                  type="button"
                  disabled={generatingFit}
                  onClick={() => void onGenerateFitEvaluation()}
                  className={`${primaryButtonClass} mt-4 h-10 w-full px-4`}
                >
                  {generatingFit ? "正在分析..." : "重新分析"}
                </button>
              </div>
            )}
          </section>

          <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-auto grid grid-cols-[0.85fr_1.35fr] gap-2 border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
            <button
              type="button"
              onClick={() => {
                setReturnToJobMatchProfile(true);
                setActiveWorkspaceTab("profile");
                setProfileSection("profiles");
              }}
              className={`${secondaryButtonClass} h-12 px-3`}
            >
              更新求职档案
            </button>
            <button
              type="button"
              onClick={() => {
                setJobDetailId("");
                setJobMatchStage("profile");
                setActiveWorkspaceTab("interview");
                onExternalSectionChange?.("workspace");
                onExternalWorkspaceTabChange?.("interview");
              }}
              className={`${primaryButtonClass} h-12 px-3`}
            >
              开始模拟面试
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="safe-bottom flex min-h-full flex-col bg-[#f6f8fc] px-4 pt-4">
        <header className="relative flex min-h-11 items-center justify-center">
          <button
            type="button"
            onClick={closeJobDetail}
            aria-label={isEnglish ? "Back" : "返回"}
            className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[17px] font-semibold text-ink">
            {isEnglish ? "Job Match" : "岗位匹配"}
          </h1>
        </header>

        <div className="mt-5 flex items-center justify-between text-[13px] font-medium text-[#50607a]">
          <span>{isEnglish ? "Step 2 of 4" : "第 2 步，共 4 步"}</span>
          <span>50%</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]" aria-hidden="true">
          <div className="h-full w-1/2 rounded-full bg-brand" />
        </div>

        <h2 className="mt-7 text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-ink">
          {isEnglish ? "Choose a career profile" : "选择求职档案"}
        </h2>
        <p className="mt-2 text-[14px] leading-6 text-muted">
          {isEnglish
            ? "Choose one profile to analyse your match with the target role."
            : "选择一份档案，用于分析你与目标岗位的匹配程度。"}
        </p>

        <section className="mt-6">
          <p className="text-[15px] font-bold text-ink">
            {isEnglish ? "Target role" : "目标岗位"}
          </p>
          <div className="mt-3 flex items-center gap-3 rounded-[16px] border border-[#dce4ef] bg-white p-4 shadow-soft">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-[#eef6ff] text-brand">
              <BriefcaseBusiness size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold leading-5 text-ink">{roleTitle}</p>
              {selectedJobCompany ? (
                <p className="mt-1 text-[13px] text-[#71819a]">{selectedJobCompany}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={closeJobDetail}
              className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-brand"
            >
              {isEnglish ? "Change" : "更换岗位"}
              <ChevronRight size={16} />
            </button>
          </div>
        </section>

        <section className="mt-6 pb-6">
          <h3 className="text-[17px] font-bold text-ink">
            {isEnglish ? "My career profiles" : "我的求职档案"}
          </h3>
          <CompactProfilePicker
            profiles={profiles}
            selectedProfileId={selectedProfileId}
            language={language}
            onSelectProfile={onSelectProfile}
            onEditProfile={(profileId) => {
              onSelectProfile(profileId);
              setReturnToJobMatchProfile(true);
              setActiveWorkspaceTab("profile");
              setProfileSection("profiles");
            }}
            onCreateProfile={() => {
              setReturnToJobMatchProfile(true);
              setActiveWorkspaceTab("profile");
              setProfileSection("profiles");
            }}
          />
          {fitError ? (
            <p className="mt-3 rounded-[12px] bg-[#fff3f4] px-3 py-2 text-xs leading-5 text-[#c53d52]">
              {fitError}
            </p>
          ) : null}
        </section>

        <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
          <button
            type="button"
            disabled={!profile || generatingFit}
            onClick={() => {
              if (matchSupplementQuestions.length) {
                setJobMatchStage("supplement");
                return;
              }
              void runJobMatchAnalysis();
            }}
            className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-4`}
          >
            <Sparkles size={17} />
            {generatingFit
              ? isEnglish
                ? "Matching..."
                : "正在分析匹配度..."
              : isEnglish
                ? "Start AI Match"
                : "开始 AI 匹配"}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="safe-bottom flex min-h-full flex-col bg-[#f6f8fc] px-4 pb-6 pt-4">
      <header className="relative flex min-h-11 items-center justify-center">
        <button
          type="button"
          onClick={() => {
            if (
              returnToJobMatchProfile &&
              visibleWorkspaceTab === "profile" &&
              profileSection === "profiles"
            ) {
              setReturnToJobMatchProfile(false);
              setProfileSection("home");
              setActiveWorkspaceTab("jobs");
              return;
            }
            if (isProfileSubpage) {
              setProfileSection("home");
              return;
            }
            if (visibleWorkspaceTab === "profile" && onExternalSectionChange) {
              onExternalSectionChange("workspace");
              return;
            }
            window.history.back();
          }}
          aria-label={isEnglish ? "Back" : "返回"}
          className="absolute left-[-8px] grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[17px] font-semibold text-ink">
          {visibleWorkspaceTab === "profile" && profileSection === "home"
            ? isEnglish
              ? "Personal profile"
              : "个人档案"
            : isProfileSubpage
            ? profileSectionTitle
            : visibleWorkspaceTab === "jobs"
              ? isEnglish
                ? "Job Match"
                : "岗位匹配"
              : isEnglish
                ? "AI Interview Workspace"
                : "AI 面试工作台"}
        </h1>
      </header>

      {visibleWorkspaceTab === "profile" ? (
        <>
          {profileSection === "home" ? (
            <>
              <section className={`${surfaceCardClass} mt-4`}>
                <SectionTitle
                  icon={<UserRound size={18} />}
                  title={isEnglish ? "Candidate centre" : "个人中心"}
                  description={
                    isEnglish
                      ? "Manage the information and records used for job matching and interview practice."
                      : "管理岗位匹配和面试练习使用的资料与记录。"
                  }
                />
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <MiniStat label={isEnglish ? "Resumes" : "简历"} value={cvs.length} />
                  <MiniStat label={isEnglish ? "Career profiles" : "求职资料"} value={profiles.length} />
                  <MiniStat label={isEnglish ? "Interviews" : "面试"} value={history.length} />
                </div>
              </section>

              <section className="mt-4 space-y-3">
                {[
                  {
                    id: "account" as const,
                    icon: <ContactRound size={21} />,
                    title: isEnglish ? "Personal information" : "个人信息",
                    description: isEnglish
                      ? "Manage the basic details shared by all career profiles."
                      : "管理姓名、联系方式和求职偏好，所有求职资料共用。",
                    meta: isEnglish ? "Shared" : "固定资料"
                  },
                  {
                    id: "resumes" as const,
                    icon: <FileText size={21} />,
                    title: isEnglish ? "My resumes" : "我的简历",
                    description: isEnglish
                      ? "Upload, select, preview or remove a resume."
                      : "上传、选择、查看或删除简历。",
                    meta: isEnglish ? `${cvs.length} resumes` : `${cvs.length} 份`
                  },
                  {
                    id: "profiles" as const,
                    icon: <UserRound size={21} />,
                    title: isEnglish ? "Career profiles" : "求职资料",
                    description: isEnglish
                      ? "Create or update profiles from a resume for different job directions."
                      : "根据简历整理经历和技能，用于岗位匹配与模拟面试。",
                    meta: isEnglish ? `${profiles.length} profiles` : `${profiles.length} 个`
                  },
                  {
                    id: "records" as const,
                    icon: <History size={21} />,
                    title: isEnglish ? "My records" : "我的记录",
                    description: isEnglish
                      ? "Review job evaluations and mock interviews."
                      : "查看岗位评估与模拟面试记录。",
                    meta: isEnglish
                      ? `${fitHistory.length + history.length} records`
                      : `${fitHistory.length + history.length} 条`
                  }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setProfileSection(item.id)}
                    className="flex w-full items-center gap-3 rounded-[16px] border border-[#dce5f1] bg-white p-4 text-left shadow-soft transition active:scale-[0.99]"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-cloud text-brand">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="text-[15px] font-semibold text-ink">{item.title}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-brand">{item.meta}</span>
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted">{item.description}</span>
                    </span>
                    <ChevronRight className="shrink-0 text-[#90a0b6]" size={18} />
                  </button>
                ))}
              </section>
            </>
          ) : null}

          {profileSection === "account" ? (
            <div className="mt-4">
              <AccountProfileOverview
                profile={profile}
                userId={userId}
                language={language}
              />
            </div>
          ) : null}

          {profileSection === "resumes" ? (
            <section className="mt-4 flex min-h-0 flex-1 flex-col">
              {showResumeUpload ? (
                <div className="rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-3">
                  <div className="grid grid-cols-2 rounded-[12px] bg-[#eaf0f8] p-1">
                    {[
                      {
                        value: "file" as const,
                        label: isEnglish ? "Choose file" : "选择文件",
                        icon: <Upload size={16} />
                      },
                      {
                        value: "paste" as const,
                        label: isEnglish ? "Paste text" : "粘贴文字",
                        icon: <Clipboard size={16} />
                      }
                    ].map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => changeResumeInputMode(option.value)}
                        className={`flex h-9 items-center justify-center gap-1.5 rounded-[9px] text-[13px] font-semibold ${
                          resumeInputMode === option.value
                            ? "bg-white text-brand shadow-soft"
                            : "text-[#64748b]"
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
                    placeholder={isEnglish ? "Resume name" : "简历名称"}
                    className={`${fieldClass} mt-3`}
                  />
                  {resumeInputMode === "file" ? (
                    <label className="mt-3 grid min-h-28 cursor-pointer place-items-center rounded-[12px] border border-dashed border-[#b9cce8] bg-white px-4 py-5 text-center">
                      <Upload className="text-brand" size={22} />
                      <span className="mt-2 text-sm font-semibold text-ink">
                        {cvFilename || pendingResumeFile?.name || (isEnglish ? "Choose resume file" : "选择简历文件")}
                      </span>
                      <span className="mt-1 text-xs text-muted">
                        {isEnglish
                          ? "PDF and Word need file parsing; TXT and Markdown can be read directly."
                          : "PDF、Word 需接入文件解析；TXT、Markdown 可直接读取。"}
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
                  ) : (
                    <textarea
                      value={cvDraft}
                      onChange={(event) => {
                        onCvDraftChange(event.target.value);
                        setResumeUploadError("");
                      }}
                      rows={8}
                      placeholder={isEnglish ? "Paste resume text" : "粘贴简历文字"}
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
                    {savingCv
                      ? isEnglish
                        ? "Saving..."
                        : "正在保存..."
                      : isEnglish
                        ? "Save and use this resume"
                        : "保存并使用这份简历"}
                  </button>
                </div>
              ) : null}

              {cvs.length ? (
                <div className="mt-4 space-y-2.5">
                  {cvs.map((cv) => {
                    const displayName = getResumeDisplayName(cv, resumeDisplayNames);
                    const editing = editingResumeId === cv.id;
                    return (
                      <article
                        key={cv.id}
                        className="relative rounded-[13px] border border-[#dce5f1] bg-white p-3 shadow-[0_6px_18px_rgba(54,120,255,0.05)]"
                      >
                        <div className="flex items-start gap-2.5 pr-8">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-cloud text-brand">
                            <FileText size={18} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-[14px] font-semibold text-ink">{displayName}</h3>
                            <p className="mt-1 truncate text-[11px] text-[#8795aa]">
                              {isEnglish ? "Uploaded" : "上传于"} {formatDate(cv.created_at)}
                              {cv.source_filename ? ` · ${cv.source_filename}` : ""}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={isEnglish ? "More resume actions" : "更多简历操作"}
                          aria-expanded={resumeMenuId === cv.id}
                          onClick={() => setResumeMenuId((current) => current === cv.id ? "" : cv.id)}
                          className="absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-full text-[#71819a] transition hover:bg-[#f1f5fb]"
                        >
                          <EllipsisVertical size={18} />
                        </button>
                        {resumeMenuId === cv.id ? (
                          <div className="absolute right-3 top-11 z-10 min-w-28 rounded-[10px] border border-[#dce5f1] bg-white p-1 shadow-[0_10px_28px_rgba(15,42,76,0.14)]">
                            <button
                              type="button"
                              onClick={() => {
                                setResumeMenuId("");
                                setEditingResumeId(cv.id);
                                setResumeNameDraft(displayName);
                              }}
                              className="flex h-9 w-full items-center gap-2 rounded-[8px] px-3 text-left text-xs font-semibold text-[#50607a] hover:bg-[#f4f7fb]"
                            >
                              <PencilLine size={14} />
                              {isEnglish ? "Rename" : "重命名"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResumeMenuId("");
                                setCvPendingDeletion(cv);
                              }}
                              className="flex h-9 w-full items-center gap-2 rounded-[8px] px-3 text-left text-xs font-semibold text-[#c94b5d] hover:bg-[#fff4f5]"
                            >
                              <Trash2 size={14} />
                              {isEnglish ? "Delete" : "删除简历"}
                            </button>
                          </div>
                        ) : null}

                        {editing ? (
                          <div className="mt-4 rounded-[12px] bg-[#f6f9ff] p-3">
                            <label className="block">
                              <span className="text-[11px] font-semibold text-[#60718a]">
                                {isEnglish ? "Resume name" : "简历名称"}
                              </span>
                              <input
                                value={resumeNameDraft}
                                onChange={(event) => setResumeNameDraft(event.target.value)}
                                maxLength={40}
                                autoFocus
                                className={`${fieldClass} mt-1.5 h-10 bg-white`}
                                placeholder={isEnglish ? "Enter a resume name" : "例如：酒店前台求职简历"}
                              />
                            </label>
                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingResumeId("");
                                  setResumeNameDraft("");
                                }}
                                className={`${outlineActionClass} h-9 px-3`}
                              >
                                {isEnglish ? "Cancel" : "取消"}
                              </button>
                              <button
                                type="button"
                                disabled={!resumeNameDraft.trim()}
                                onClick={() => {
                                  setResumeDisplayName(cv.id, resumeNameDraft);
                                  setEditingResumeId("");
                                  setResumeNameDraft("");
                                }}
                                className={`${primaryButtonClass} h-9 px-3`}
                              >
                                {isEnglish ? "Save name" : "保存名称"}
                              </button>
                            </div>
                          </div>
                        ) : null}

                        <div className="mt-2.5 flex justify-end border-t border-[#e7edf5] pt-2.5">
                            <button
                              type="button"
                              onClick={() => setPreviewCv({ ...cv, title: displayName })}
                              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[9px] border border-[#cfe0fb] bg-[#f7faff] px-3 text-[11px] font-semibold text-brand"
                            >
                              <Eye size={13} />
                              {isEnglish ? "View resume" : "查看简历"}
                            </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 rounded-[12px] border border-dashed border-[#dce5f1] bg-[#f8fbff] px-3 py-5 text-center text-xs leading-5 text-muted">
                  {isEnglish ? "No resumes yet." : "还没有简历，点击下方按钮添加。"}
                </p>
              )}

              <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
                <button
                  type="button"
                  onClick={() => setShowResumeUpload((visible) => !visible)}
                  className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-4`}
                  aria-expanded={showResumeUpload}
                >
                  <Plus
                    size={17}
                    className={`transition-transform ${showResumeUpload ? "rotate-45" : ""}`}
                  />
                  {showResumeUpload
                    ? isEnglish
                      ? "Close upload"
                      : "收起上传"
                    : isEnglish
                      ? "Add resume"
                      : "添加简历"}
                </button>
              </div>
            </section>
          ) : null}

          {profileSection === "profiles" ? (
            <div className="mt-4 space-y-4">
              <ProfileSelectorCard
                profiles={profiles}
                selectedProfileId={selectedProfileId}
                cvs={cvs}
                selectedCv={selectedCv}
                generating={generatingProfile}
                language={language}
                onSelectProfile={onSelectProfile}
                onGenerateProfile={onGenerateProfile}
                onUpdateSelectedProfile={onUpdateSelectedProfile}
                managementMode
                onUploadResume={() => {
                  resetResumeUpload();
                  setResumeInputMode("file");
                  setShowResumeUpload(true);
                  setProfileSection("resumes");
                }}
              />
            </div>
          ) : null}

          {profileSection === "records" ? (
            <section className={`${surfaceCardClass} mt-4`}>
              <SectionTitle
                icon={<History size={18} />}
                title={isEnglish ? "My records" : "我的记录"}
                description={
                  isEnglish
                    ? "Review previous job evaluations and mock interview sessions."
                    : "查看以往的岗位评估和模拟面试记录。"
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
          ) : null}
        </>
      ) : visibleWorkspaceTab === "resume" ? (
        <>
          <section className={`${surfaceCardClass} mt-4`}>
            <div>
              <SectionTitle
                icon={<FileCheck2 size={18} />}
                title={isEnglish ? "Resume check" : "简历检查"}
                description={
                  isEnglish
                    ? "Review completeness, experience writing and readability before you apply."
                    : "检查简历完整性、经历表达和阅读体验。"
                  }
              />
            </div>

            <div className="mt-4 rounded-[13px] border border-[#dce5f1] bg-white px-3 py-3">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[#50607a]">
                <span>
                  {isEnglish
                    ? `Step ${resumeCheckVisualStep} of 3`
                    : `第 ${resumeCheckVisualStep} 步，共 3 步`}
                </span>
                <span>{Math.round((resumeCheckVisualStep / 3) * 100)}%</span>
              </div>
              <div
                className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-300"
                  style={{ width: `${(resumeCheckVisualStep / 3) * 100}%` }}
                />
              </div>
            </div>

            <div className={resumeCheckStatus === "idle" ? "mt-4" : "hidden"}>
              <label className="text-xs font-semibold text-[#50607a]">
                {isEnglish ? "Resume to check" : "选择要检查的简历"}
              </label>
              <div className="mt-2 flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <select
                    value={selectedCvId}
                    onChange={(event) => {
                      onSelectCv(event.target.value);
                      setIsResumeCheckExpanded(false);
                    }}
                    disabled={!cvs.length}
                    className="h-12 w-full appearance-none rounded-[12px] border border-[#d7e1ef] bg-white pl-4 pr-10 text-sm font-semibold text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/10 disabled:text-[#9aa8ba]"
                  >
                    {!cvs.length ? (
                      <option value="">{isEnglish ? "No resumes yet" : "暂无简历"}</option>
                    ) : null}
                    {cvs.map((cv) => (
                      <option key={cv.id} value={cv.id}>
                        {cv.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    size={17}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#71819a]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowResumeUpload((visible) => !visible)}
                  className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-[12px] border border-[#cfe0fb] bg-[#f5f9ff] px-3 text-xs font-bold text-brand"
                >
                  <Plus size={17} />
                  {isEnglish ? "Add" : "新增"}
                </button>
              </div>
            </div>

            {resumeCheckStatus === "idle" && showResumeUpload ? (
              <div className="mt-4 rounded-[14px] border border-[#dce5f1] bg-[#f8fbff] p-3">
                <div className="grid grid-cols-2 rounded-[12px] bg-[#eaf0f8] p-1">
                  {[
                    {
                      value: "file" as const,
                      label: isEnglish ? "Choose file" : "选择文件",
                      icon: <Upload size={16} />
                    },
                    {
                      value: "paste" as const,
                      label: isEnglish ? "Paste text" : "粘贴文字",
                      icon: <Clipboard size={16} />
                    }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => changeResumeInputMode(option.value)}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-[9px] text-[13px] font-semibold ${
                        resumeInputMode === option.value
                          ? "bg-white text-brand shadow-soft"
                          : "text-[#64748b]"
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
                  placeholder={isEnglish ? "Resume name" : "简历名称"}
                  className={`${fieldClass} mt-3`}
                />
                {resumeInputMode === "file" ? (
                  <label className="mt-3 grid min-h-28 cursor-pointer place-items-center rounded-[12px] border border-dashed border-[#b9cce8] bg-white px-4 py-5 text-center">
                    <Upload className="text-brand" size={22} />
                    <span className="mt-2 text-sm font-semibold text-ink">
                      {cvFilename || pendingResumeFile?.name || (isEnglish ? "Choose resume file" : "选择简历文件")}
                    </span>
                    <span className="mt-1 text-xs text-muted">
                      {isEnglish
                        ? "Supports PDF, Word, TXT and Markdown."
                        : "支持 PDF、Word、TXT 和 Markdown 格式。"}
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
                ) : (
                  <textarea
                    value={cvDraft}
                    onChange={(event) => {
                      onCvDraftChange(event.target.value);
                      setResumeUploadError("");
                    }}
                    rows={7}
                    placeholder={isEnglish ? "Paste resume text" : "粘贴简历文字"}
                    className={`${textAreaClass} mt-3 min-h-40`}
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
                  {savingCv
                    ? isEnglish
                      ? "Saving..."
                      : "正在保存..."
                    : isEnglish
                      ? "Save and use this resume"
                      : "保存并使用这份简历"}
                </button>
              </div>
            ) : null}

            <div className="mt-4">
              {selectedCv ? (
                <article>
                  <div
                    className={`flex items-start gap-3 border-b border-[#e5ebf4] px-4 py-3.5 ${
                      resumeCheckStatus === "idle" ? "" : "hidden"
                    }`}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-cloud text-brand">
                      <FileText size={19} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-ink">
                        {selectedCv.title}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#8795aa]">
                        {isEnglish ? "Uploaded" : "上传于"} {formatDate(selectedCv.created_at)}
                      </span>
                    </span>
                    <span className="rounded-full bg-[#eaf2ff] px-2 py-1 text-[10px] font-semibold text-brand">
                      {isEnglish ? "For this check" : "本次检查"}
                    </span>
                  </div>
                  <div className={resumeCheckStatus === "idle" ? "px-4 py-4" : "hidden"}>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-ink">
                        {isEnglish ? "Resume preview" : "简历内容预览"}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setIsResumeCheckExpanded((expanded) => !expanded)}
                        className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand"
                        aria-expanded={isResumeCheckExpanded}
                      >
                        <ChevronDown
                          size={14}
                          className={`transition-transform ${isResumeCheckExpanded ? "rotate-180" : ""}`}
                        />
                        {isResumeCheckExpanded
                          ? isEnglish
                            ? "Collapse"
                            : "收起"
                          : isEnglish
                            ? "View all"
                            : "查看全部"}
                      </button>
                    </div>
                    <p
                      className={`mt-3 whitespace-pre-wrap break-words text-[12px] leading-6 text-[#50607a] ${
                        isResumeCheckExpanded ? "" : "line-clamp-6"
                      }`}
                    >
                      {selectedCv.content ||
                        (isEnglish
                          ? "No resume content is available."
                          : "暂无可核对的简历内容。")}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!selectedCv.content.trim() || resumeCheckStatus === "checking"}
                    onClick={() => {
                      setResumeCheckStep(0);
                      setResumeCheckStatus("checking");
                    }}
                    className={`${primaryButtonClass} mt-2 h-12 w-full items-center justify-center gap-2 px-4 ${
                      resumeCheckStatus === "idle" ? "flex" : "hidden"
                    }`}
                  >
                    {resumeCheckStatus === "checking" ? (
                      <RefreshCw size={17} className="animate-spin" />
                    ) : (
                      <FileCheck2 size={17} />
                    )}
                    {resumeCheckStatus === "checking"
                      ? isEnglish
                        ? "Checking resume..."
                        : "正在检查简历..."
                      : resumeCheckStatus === "complete"
                        ? isEnglish
                          ? "Check again"
                          : "重新检查"
                        : isEnglish
                          ? "Check resume"
                          : "开始检查"}
                  </button>

                  {resumeCheckStatus === "checking" ? (
                    <div
                      className="mt-4 rounded-[14px] border border-[#d7e5fb] bg-[#f5f9ff] p-4"
                      aria-live="polite"
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_8px_18px_rgba(54,120,255,0.2)]">
                          <Sparkles size={19} />
                        </span>
                        <div>
                          <p className="text-sm font-bold text-ink">
                            {isEnglish ? "Reviewing your resume" : "正在检查你的简历"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {isEnglish
                              ? "This usually takes a few seconds."
                              : "通常只需要几秒。"}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 space-y-2.5">
                        {[
                          isEnglish ? "Checking basic information" : "检查基础信息",
                          isEnglish ? "Reviewing experience and outcomes" : "检查经历与成果",
                          isEnglish ? "Reviewing language and readability" : "检查格式与表达"
                        ].map((label, index) => {
                          const complete = resumeCheckStep > index;
                          const active = resumeCheckStep === index;
                          return (
                            <div
                              key={label}
                              className={`flex min-h-9 items-center gap-2.5 rounded-[10px] px-3 text-xs font-semibold transition-all duration-300 ${
                                active
                                  ? "bg-white text-brand shadow-soft"
                                  : complete
                                    ? "text-[#16855f]"
                                    : "text-[#95a1b4]"
                              }`}
                            >
                              {complete ? (
                                <CheckCircle2 size={16} />
                              ) : active ? (
                                <RefreshCw size={16} className="animate-spin" />
                              ) : (
                                <span className="h-4 w-4 rounded-full border border-[#c8d5e7]" />
                              )}
                              {label}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {resumeCheckStatus === "complete" ? (
                    <div className="mt-5" aria-live="polite">
                      <section className="rounded-[14px] border border-[#d7e5fb] bg-[#f5f9ff] p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-brand">
                              {isEnglish ? "Resume check result" : "简历检查结果"}
                            </p>
                            <h3 className="mt-1 text-xl font-bold text-ink">
                              {resumeCheckReport.title}
                            </h3>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              resumeCheckReport.level === "good"
                                ? "bg-[#e8f8f1] text-[#16855f]"
                                : "bg-[#fff4df] text-[#a96512]"
                            }`}
                          >
                            {isEnglish
                              ? `${resumeCheckReport.attentionCount} to review`
                              : `${resumeCheckReport.attentionCount} 项待关注`}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-[#62738c]">
                          {resumeCheckReport.summary}
                        </p>
                        <div className="mt-4 grid grid-cols-2 divide-x divide-[#dbe5f2] rounded-[11px] bg-white py-3 text-center">
                          <div>
                            <strong className="block text-lg text-[#16855f]">
                              {resumeCheckReport.passedCount}
                            </strong>
                            <span className="text-[11px] text-muted">
                              {isEnglish ? "Looks good" : "表现良好"}
                            </span>
                          </div>
                          <div>
                            <strong className="block text-lg text-[#a96512]">
                              {resumeCheckReport.attentionCount}
                            </strong>
                            <span className="text-[11px] text-muted">
                              {isEnglish ? "Needs attention" : "建议关注"}
                            </span>
                          </div>
                        </div>
                      </section>

                      {resumeCheckReport.priorities.length ? (
                        <section className="mt-5">
                          <h3 className="text-[15px] font-bold text-ink">
                            {isEnglish ? "Fix these first" : "优先修改"}
                          </h3>
                          <div className="mt-2 divide-y divide-[#e5ebf4] border-y border-[#e5ebf4]">
                            {resumeCheckReport.priorities.map((entry, index) => (
                              <div key={entry.id} className="flex gap-3 py-3.5">
                                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#fff4df] text-[11px] font-bold text-[#a96512]">
                                  {index + 1}
                                </span>
                                <div>
                                  <p className="text-sm font-semibold text-ink">{entry.title}</p>
                                  <p className="mt-1 text-xs leading-5 text-[#62738c]">
                                    {entry.detail}
                                  </p>
                                  {entry.issueEvidence ? (
                                    <div className="mt-2 rounded-[8px] bg-[#fff8ec] px-2.5 py-2">
                                      <p className="text-[10px] font-semibold text-[#a96512]">
                                        {isEnglish ? "What we found" : "检查依据"}
                                      </p>
                                      <p className="mt-1 break-words text-[11px] leading-5 text-[#76501d]">
                                        {entry.issueEvidence}
                                      </p>
                                    </div>
                                  ) : null}
                                  {entry.suggestion ? (
                                    <div className="mt-2">
                                      <p className="text-[10px] font-semibold text-[#50607a]">
                                        {isEnglish ? "What to change" : "修改方向"}
                                      </p>
                                      <p className="mt-1 text-xs leading-5 text-[#344b6c]">
                                        {entry.suggestion}
                                      </p>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      ) : null}

                      <section className="mt-5">
                        <h3 className="text-[15px] font-bold text-ink">
                          {isEnglish ? "Detailed check" : "详细检查"}
                        </h3>
                        <div className="mt-1 divide-y divide-[#e5ebf4]">
                          {resumeCheckReport.categories.map((category) => (
                            <div key={category.id} className="py-4">
                              <h4 className="text-sm font-bold text-ink">{category.title}</h4>
                              <p className="mt-1 text-[11px] leading-5 text-muted">
                                {category.summary}
                              </p>
                              <div className="mt-3 space-y-3">
                                {category.items.map((entry) => (
                                  <details
                                    key={entry.id}
                                    className="group rounded-[10px] border border-[#e5ebf4] bg-white"
                                  >
                                    <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                                      {entry.status === "passed" ? (
                                        <CheckCircle2 size={17} className="shrink-0 text-[#11a36f]" />
                                      ) : (
                                        <AlertTriangle size={17} className="shrink-0 text-[#d47a16]" />
                                      )}
                                      <p className="min-w-0 flex-1 text-[13px] font-semibold text-ink">
                                        {entry.title}
                                      </p>
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                          entry.status === "passed"
                                            ? "bg-[#e8f8f1] text-[#16855f]"
                                            : "bg-[#fff4df] text-[#a96512]"
                                        }`}
                                      >
                                        {entry.status === "passed"
                                          ? isEnglish
                                            ? "Good"
                                            : "良好"
                                          : isEnglish
                                            ? "Review"
                                            : "建议关注"}
                                      </span>
                                      <ChevronDown
                                        size={15}
                                        className="shrink-0 text-[#95a1b4] transition-transform group-open:rotate-180"
                                      />
                                    </summary>
                                    <div className="border-t border-[#e5ebf4] px-3 py-3">
                                      <p className="text-xs leading-5 text-[#62738c]">{entry.detail}</p>
                                      {entry.status === "attention" && entry.issueEvidence ? (
                                        <div className="mt-2 rounded-[9px] bg-[#fffaf1] px-2.5 py-2">
                                          <p className="text-[10px] font-semibold text-[#a96512]">
                                            {isEnglish ? "Evidence" : "检查依据"}
                                          </p>
                                          <p className="mt-1 break-words text-[11px] leading-5 text-[#76501d]">
                                            {entry.issueEvidence}
                                          </p>
                                        </div>
                                      ) : null}
                                      {entry.suggestion ? (
                                        <div className="mt-2">
                                          <p className="text-[10px] font-semibold text-[#50607a]">
                                            {isEnglish ? "What to change" : "修改方向"}
                                          </p>
                                          <p className="mt-1 text-xs leading-5 text-[#344b6c]">
                                            {entry.suggestion}
                                          </p>
                                        </div>
                                      ) : null}
                                    </div>
                                  </details>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>

                      <p className="rounded-[11px] bg-[#f6f8fc] px-3 py-2.5 text-[11px] leading-5 text-[#7a8aa0]">
                        {isEnglish
                          ? "This is an initial review based on common resume writing rules. It does not assess fit for a specific role."
                          : "本结果基于常见简历写作规则进行初步检查，不包含特定岗位匹配判断。"}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setResumeCheckStatus("idle");
                          setResumeCheckStep(0);
                        }}
                        className={`${secondaryButtonClass} mt-4 h-11 w-full px-4`}
                      >
                        {isEnglish ? "Check another resume" : "检查其他简历"}
                      </button>
                    </div>
                  ) : null}
                </article>
              ) : (
                <div
                  className={`rounded-[14px] border border-dashed border-[#c9d7eb] bg-white px-5 py-8 text-center ${
                    resumeCheckStatus === "idle" ? "" : "hidden"
                  }`}
                >
                  <FileCheck2 className="mx-auto text-brand" size={25} strokeWidth={1.8} />
                  <p className="mt-3 text-sm font-semibold text-ink">
                    {isEnglish ? "No resume to check" : "还没有可以检查的简历"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {isEnglish ? "Upload a resume to get started." : "先上传一份简历，再开始检查。"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowResumeUpload(true)}
                    className={`${primaryButtonClass} mt-4 h-10 px-5`}
                  >
                    {isEnglish ? "Upload resume" : "上传简历"}
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      ) : visibleWorkspaceTab === "interview" ? (
        renderInterviewWorkspace()
      ) : visibleWorkspaceTab === "employerJd" ? (
        <EmployerJdBuilder
          language={language}
          onSaveGeneratedJob={onSaveEmployerGeneratedJob}
        />
      ) : (
        <>

      <div className="mt-5 flex items-center justify-between text-[13px] font-medium text-[#50607a]">
        <span>{isEnglish ? "Step 1 of 4" : "第 1 步，共 4 步"}</span>
        <span>25%</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e4ebf5]" aria-hidden="true">
        <div className="h-full w-1/4 rounded-full bg-brand" />
      </div>

      <div className="mt-7">
        <div>
          <h2 className="text-[26px] font-bold leading-[1.3] tracking-[-0.03em] text-ink">
            {isEnglish ? "Choose a target role" : "选择目标岗位"}
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            {isEnglish
              ? "Choose a role and AI will compare it with your career profile."
              : "我们将结合你的求职资料分析匹配度。"}
          </p>
        </div>
      </div>

      <section className="mt-6">
        <div className="flex items-center gap-2.5">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#71819a]"
              size={19}
            />
            <input
              id="job-match-search"
              type="search"
              value={jobSearch}
              onChange={(event) => setJobSearch(event.target.value)}
              placeholder={isEnglish ? "Search by role or keyword" : "搜索岗位名称或关键词"}
              className="h-12 w-full rounded-[14px] border border-[#d7e1ee] bg-white pl-11 pr-4 text-[14px] outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setCustomJobInputMode("upload");
              setShowJobMatchCustomJobPage(true);
            }}
            aria-label={isEnglish ? "Add your own role" : "添加自己的岗位"}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] border border-[#cfe0ff] bg-white text-brand shadow-soft transition active:scale-95"
          >
            <Plus size={20} />
          </button>
        </div>
      </section>

      <section className="mt-3 rounded-[16px] border border-[#dce5f1] bg-white p-2.5 pb-4 shadow-soft">
        <div className="grid grid-cols-4 gap-1 rounded-[12px] bg-[#f0f4f9] p-1.5">
          <button
            type="button"
            onClick={() => setJobMatchListFilter("latest")}
            className={`flex h-10 items-center justify-center rounded-[9px] text-[13px] font-semibold transition ${
              jobMatchListFilter === "latest"
                ? "bg-white text-brand shadow-soft"
                : "text-[#5f6f87] hover:bg-white/70"
            }`}
          >
            {isEnglish ? "Latest" : "最新"}
          </button>
          <button
            type="button"
            onClick={() => setJobMatchListFilter("recommended")}
            className={`flex h-10 items-center justify-center rounded-[9px] text-[13px] font-semibold transition ${
              jobMatchListFilter === "recommended"
                ? "bg-white text-brand shadow-soft"
                : "text-[#5f6f87] hover:bg-white/70"
            }`}
          >
            {isEnglish ? "Recommended" : "推荐"}
          </button>
          <button
            type="button"
            onClick={() => setJobMatchListFilter("favorites")}
            className={`flex h-10 items-center justify-center rounded-[9px] text-[13px] font-semibold transition ${
              jobMatchListFilter === "favorites"
                ? "bg-white text-brand shadow-soft"
                : "text-[#5f6f87] hover:bg-white/70"
            }`}
          >
            {isEnglish ? "Saved" : "收藏"}
          </button>
          <button
            type="button"
            onClick={() => setJobMatchListFilter("mine")}
            className={`flex h-10 items-center justify-center rounded-[9px] text-[13px] font-semibold transition ${
              jobMatchListFilter === "mine"
                ? "bg-white text-brand shadow-soft"
                : "text-[#5f6f87] hover:bg-white/70"
            }`}
          >
            {isEnglish ? "Mine" : "我的"}
          </button>
        </div>

        <div className="mt-2.5 space-y-2.5">
          {jobMatchJobs.map((job) => renderRoleSelectionCard(job))}
        </div>

        {jobMatchJobs.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <Search className="mx-auto text-brand" size={24} strokeWidth={1.8} />
            <p className="mt-3 text-sm font-semibold text-ink">
              {jobMatchListFilter === "mine"
                ? isEnglish
                  ? "No roles added yet"
                  : "还没有添加自己的岗位"
                : isEnglish
                  ? "No matching roles found"
                  : "没有找到匹配的岗位"}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              {jobMatchListFilter === "mine"
                ? isEnglish
                  ? "Use the + button beside search to add a JD."
                  : "点击搜索框旁的 +，添加并保存一份 JD。"
                : isEnglish
                  ? "Try another keyword or filter."
                  : "可以更换搜索词或筛选条件。"}
            </p>
          </div>
        ) : null}

        {jobsError ? (
          <p className="mt-3 rounded-[12px] bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
            {isEnglish
              ? "Jobs could not be refreshed. Available cached roles are shown."
              : "岗位列表暂时无法更新，当前显示可用岗位。"}
          </p>
        ) : null}
      </section>

      <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-auto border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
        <button
          type="button"
          disabled={!selectedJobId}
          onClick={() => selectedJobId && openJobDetail(selectedJobId)}
          className={`${primaryButtonClass} h-12 w-full px-4`}
        >
          {isEnglish ? "Next" : "下一步"}
        </button>
      </div>
        </>
      )}

      {previewCv ? (
        <ResumePreviewSheet
          cv={previewCv}
          isSelected={previewCv.id === selectedCvId}
          language={language}
          onClose={() => setPreviewCv(null)}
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
              void createCustomJob().then((created) => {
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
                              <Clock3 size={14} />
                              {pendingResumeFile?.format} 文件已选择，等待解析服务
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
                  <p className="flex items-start gap-2 rounded-[10px] bg-[#fff8ed] px-3 py-2.5 text-xs leading-5 text-[#9a641f]">
                    <AlertTriangle className="mt-0.5 shrink-0" size={15} />
                    前端文件选择已完成；接入 PDF/Word 解析接口后即可读取并保存。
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
                      className={`grid grid-cols-2 border-t ${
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
              cvs={cvs}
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
              options={[
                {
                  value: "10",
                  label: isEnglish ? "10 min" : "10 分钟"
                },
                {
                  value: "20",
                  label: isEnglish ? "20 min" : "20 分钟",
                  description: isEnglish ? "Recommended" : "推荐"
                },
                {
                  value: "30",
                  label: isEnglish ? "30 min" : "30 分钟"
                }
              ]}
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
  onSaveGeneratedJob
}: {
  language: "zh" | "en";
  onSaveGeneratedJob: (title: string, description: string) => Promise<RecruitmentJob>;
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
  const [flowStep, setFlowStep] = useState<"input" | "result" | "profile">("input");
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
    setFlowStep("input");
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
    setFlowStep("result");
    document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
  }

  async function copyGeneratedJd() {
    if (!result) return;
    await navigator.clipboard.writeText(result.fullText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function generateJdProfile(
    jobId = savedJobId,
    persist = Boolean(savedJobId),
    advance = true
  ) {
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
      if (nextProfile && advance) {
        setFlowStep("profile");
        document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
      }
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
      await generateJdProfile(job.id, true, false);
      setFlowStep("profile");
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

  async function analyzeExistingJd(
    jobId = savedJobId,
    persist = Boolean(savedJobId),
    advance = true
  ) {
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
      if (nextProfile && advance) {
        setFlowStep("profile");
        document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
      }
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
      await analyzeExistingJd(job.id, true, false);
      setFlowStep("profile");
      setSaveMessage("已保存岗位，并生成 JD Profile。");
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "暂时无法保存这个 JD。");
    } finally {
      setSaving(false);
    }
  }

  const totalFlowSteps = mode === "guided" ? 3 : 2;
  const currentFlowStep =
    flowStep === "input" ? 1 : flowStep === "result" ? 2 : totalFlowSteps;
  const flowTitle =
    flowStep === "input"
      ? isEnglish
        ? "Define the hiring need"
        : "填写招聘需求"
      : flowStep === "result"
        ? isEnglish
          ? "Review the generated JD"
          : "查看生成结果"
        : isEnglish
          ? "Confirm the role profile"
          : "确认岗位画像";
  const flowDescription =
    flowStep === "input"
      ? isEnglish
        ? "Clarify the goal before generating a usable JD."
        : "先说明招聘目标，再生成可发布、可筛选的 JD。"
      : flowStep === "result"
        ? isEnglish
          ? "Review the role positioning, capability model and full JD."
          : "依次确认岗位定位、能力模型和完整 JD。"
        : isEnglish
          ? "Check the structured role profile before saving it."
          : "确认结构化岗位信息，确认无误后保存。";

  function goBackOneFlowStep() {
    setFlowStep(flowStep === "profile" && mode === "guided" ? "result" : "input");
    setSaveMessage("");
    setProfileError("");
    document.querySelector<HTMLElement>(".device-scroll-area")?.scrollTo({ top: 0 });
  }

  return (
    <>
      <section className={`${surfaceCardClass} mt-4`}>
        <div className="mb-4">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#60718a]">
            <span>{isEnglish ? `Step ${currentFlowStep} of ${totalFlowSteps}` : `第 ${currentFlowStep} 步，共 ${totalFlowSteps} 步`}</span>
            <span>{Math.round((currentFlowStep / totalFlowSteps) * 100)}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e6edf7]">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${(currentFlowStep / totalFlowSteps) * 100}%` }}
            />
          </div>
        </div>
        {flowStep !== "input" ? (
          <button
            type="button"
            onClick={goBackOneFlowStep}
            className="mb-3 inline-flex h-9 items-center gap-1 rounded-[10px] px-1 text-sm font-semibold text-brand"
          >
            <ChevronLeft size={18} />
            {isEnglish ? "Back to edit" : "返回修改"}
          </button>
        ) : null}
        <SectionTitle
          icon={<Sparkles size={18} />}
          title={flowTitle}
          description={flowDescription}
        />

        {flowStep === "input" ? (
          <>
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
          </>
        ) : null}
      </section>

      {flowStep === "profile" && mode === "existing" && jdProfile ? (
        <EmployerJdProfilePanel profile={jdProfile} language={language} />
      ) : null}

      {flowStep === "result" && mode === "guided" && result ? (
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
          </section>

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
          {profileError ? (
            <p className="mt-3 rounded-[12px] bg-red-50 px-3 py-2 text-xs leading-5 text-[#c53d52]">
              {profileError}
            </p>
          ) : null}
          <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-4 border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
            <button
              type="button"
              disabled={profileStatus === "loading"}
              onClick={() => void generateJdProfile("", false)}
              className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-4`}
            >
              <BrainCircuit className={profileStatus === "loading" ? "animate-pulse" : ""} size={17} />
              {profileStatus === "loading"
                ? isEnglish
                  ? "Generating role profile..."
                  : "正在生成岗位画像..."
                : isEnglish
                  ? "Confirm and generate role profile"
                  : "确认并生成岗位画像"}
            </button>
          </div>
        </>
      ) : null}

      {flowStep === "profile" && mode === "guided" && jdProfile ? (
        <EmployerJdProfilePanel profile={jdProfile} language={language} />
      ) : null}

      {flowStep === "profile" && jdProfile ? (
        <>
          {saveMessage ? (
            <p className="mt-3 rounded-[12px] bg-cloud px-3 py-2 text-xs leading-5 text-[#526985]">
              {saveMessage}
            </p>
          ) : null}
          {profileError ? (
            <p className="mt-3 rounded-[12px] bg-red-50 px-3 py-2 text-xs leading-5 text-[#c53d52]">
              {profileError}
            </p>
          ) : null}
          <div className="safe-bottom sticky bottom-0 z-30 -mx-4 mt-4 border-t border-[#e5ebf4] bg-white/95 px-4 pt-3 backdrop-blur">
            <button
              type="button"
              disabled={saving || Boolean(savedJobId)}
              onClick={() => void (mode === "guided" ? saveGeneratedJd() : saveExistingJd())}
              className={`${primaryButtonClass} flex h-12 w-full items-center justify-center gap-2 px-4`}
            >
              {savedJobId ? <CheckCircle2 size={17} /> : <Save size={17} />}
              {saving
                ? isEnglish
                  ? "Saving..."
                  : "正在保存..."
                : savedJobId
                  ? isEnglish
                    ? "Role saved"
                    : "岗位已保存"
                  : isEnglish
                    ? "Save this role"
                    : "保存这个岗位"}
            </button>
          </div>
        </>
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
  cvs,
  selectedCv,
  generating,
  language,
  onSelectProfile,
  onGenerateProfile,
  onUpdateSelectedProfile,
  managementMode = false,
  onUploadResume
}: {
  profiles: CandidateProfile[];
  selectedProfileId: string;
  cvs: CandidateCV[];
  selectedCv: CandidateCV | null;
  generating: boolean;
  language: "zh" | "en";
  onSelectProfile: (profileId: string) => void;
  onGenerateProfile: (cvId?: string) => void;
  onUpdateSelectedProfile: (cvId?: string) => void;
  managementMode?: boolean;
  onUploadResume?: () => void;
}) {
  const selectedProfile = profiles.find((profile) => profile.id === selectedProfileId) || null;
  const [sourceCvId, setSourceCvId] = useState(selectedCv?.id || cvs[0]?.id || "");
  const [profileDetailOpen, setProfileDetailOpen] = useState(false);
  const resumeDisplayNames = useResumeDisplayNames();
  const profileDisplayNames = useProfileDisplayNames();
  const [editingProfileId, setEditingProfileId] = useState("");
  const [profileNameDraft, setProfileNameDraft] = useState("");
  const [showCreateProfilePage, setShowCreateProfilePage] = useState(false);

  useEffect(() => {
    if (sourceCvId && cvs.some((cv) => cv.id === sourceCvId)) return;
    setSourceCvId(selectedCv?.id || cvs[0]?.id || "");
  }, [cvs, selectedCv, sourceCvId]);

  function startRenamingProfile(item: CandidateProfile) {
    setEditingProfileId(item.id);
    setProfileNameDraft(getProfileDisplayName(item, profileDisplayNames));
  }

  function saveProfileName(profileId: string) {
    setProfileDisplayName(profileId, profileNameDraft);
    setEditingProfileId("");
    setProfileNameDraft("");
  }

  if (managementMode) {
    const portalTarget = document.querySelector<HTMLElement>(".app-canvas") || document.body;
    const createProfilePage = showCreateProfilePage
      ? createPortal(
          <section className="absolute inset-0 z-[9999] flex min-h-0 flex-col overflow-hidden bg-[#f6f8fc]">
            <header className="relative flex min-h-16 shrink-0 items-center justify-center border-b border-[#e5ebf4] bg-white px-5">
              <button
                type="button"
                onClick={() => setShowCreateProfilePage(false)}
                aria-label={language === "en" ? "Back" : "返回"}
                className="absolute left-3 grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
              >
                <ChevronLeft size={22} />
              </button>
              <h2 className="text-[17px] font-semibold text-ink">
                {language === "en" ? "Create career profile" : "新建求职档案"}
              </h2>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <h3 className="text-[22px] font-bold text-ink">
                {language === "en" ? "Choose a resume" : "选择一份简历"}
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted">
                {language === "en"
                  ? "We will organise the experience and skills in this resume into a new career profile."
                  : "我们会根据这份简历整理经历和技能，生成新的求职档案。"}
              </p>

              {cvs.length ? (
                <div className="mt-5 space-y-3">
                  {cvs.map((cv) => {
                    const selected = cv.id === sourceCvId;
                    return (
                      <button
                        key={cv.id}
                        type="button"
                        onClick={() => setSourceCvId(cv.id)}
                        className="flex w-full items-start gap-3 rounded-[14px] border border-[#dce5f1] bg-white p-4 text-left shadow-soft transition active:scale-[0.99]"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
                          <FileText size={19} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">
                            {getResumeDisplayName(cv, resumeDisplayNames)}
                          </span>
                          <span className="mt-1 block text-[11px] text-muted">
                            {language === "en" ? "Uploaded" : "上传于"} {formatDate(cv.created_at || cv.updated_at)}
                          </span>
                        </span>
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                            selected ? "border-brand bg-brand text-white" : "border-[#c9d7e8] bg-white"
                          }`}
                        >
                          {selected ? <Check size={13} strokeWidth={3} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5 rounded-[14px] border border-dashed border-[#c9d7eb] bg-white px-5 py-8 text-center">
                  <FileText className="mx-auto text-brand" size={24} />
                  <p className="mt-3 text-sm font-semibold text-ink">
                    {language === "en" ? "No resumes yet" : "还没有简历"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {language === "en"
                      ? "Upload a resume before creating a career profile."
                      : "请先上传简历，再创建求职档案。"}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onUploadResume}
                className={`${secondaryButtonClass} mt-4 flex h-12 w-full items-center justify-center gap-2 px-4`}
              >
                <Upload size={17} />
                {language === "en" ? "Upload a new resume" : "上传新简历"}
              </button>
            </div>

            <div className="safe-bottom shrink-0 border-t border-[#e5ebf4] bg-white px-4 pb-4 pt-3">
              <button
                type="button"
                disabled={!sourceCvId || generating}
                onClick={() => {
                  onGenerateProfile(sourceCvId);
                  setShowCreateProfilePage(false);
                }}
                className={`${primaryButtonClass} h-12 w-full px-5`}
              >
                {generating
                  ? language === "en"
                    ? "Creating..."
                    : "正在生成..."
                  : language === "en"
                    ? "Create from this resume"
                    : "使用这份简历新建"}
              </button>
            </div>
          </section>,
          portalTarget
        )
      : null;

    return (
      <section className="pb-2">
        {profiles.length ? (
          <div className="space-y-3">
            {profiles.map((item) => {
              const selected = item.id === selectedProfileId;
              const editing = editingProfileId === item.id;
              return (
                <article key={item.id} className="rounded-[14px] border border-[#dce5f1] bg-white p-4 shadow-soft">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectProfile(item.id)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
                      <UserRound size={19} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block line-clamp-2 text-sm font-semibold leading-5 text-ink">
                        {getProfileDisplayName(item, profileDisplayNames)}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted">
                        {item.summary || item.headline || (language === "en" ? "Career profile" : "已根据简历整理求职资料。")}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#8795aa]">
                        {Math.round(item.completeness_score * 100)}% · {language === "en" ? "Updated" : "更新于"} {formatDate(item.updated_at)}
                      </span>
                    </span>
                    <span
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                        selected ? "border-brand bg-brand text-white" : "border-[#c9d7e8] bg-white"
                      }`}
                    >
                      {selected ? <Check size={13} strokeWidth={3} /> : null}
                    </span>
                  </button>

                  {editing ? (
                    <div className="mt-3 border-t border-[#e5ebf4] pt-3">
                      <input
                        value={profileNameDraft}
                        onChange={(event) => setProfileNameDraft(event.target.value)}
                        maxLength={40}
                        autoFocus
                        className={`${fieldClass} h-10`}
                        placeholder={language === "en" ? "Enter a profile name" : "输入求职档案名称"}
                      />
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProfileId("");
                            setProfileNameDraft("");
                          }}
                          className={`${outlineActionClass} h-9 px-3`}
                        >
                          {language === "en" ? "Cancel" : "取消"}
                        </button>
                        <button
                          type="button"
                          disabled={!profileNameDraft.trim()}
                          onClick={() => saveProfileName(item.id)}
                          className={`${primaryButtonClass} h-9 px-3`}
                        >
                          {language === "en" ? "Save" : "保存"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#e5ebf4] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProfile(item.id);
                          setProfileDetailOpen(true);
                        }}
                        className={`${outlineActionClass} flex h-9 items-center justify-center gap-1.5 px-3`}
                      >
                        <Eye size={14} />
                        {language === "en" ? "View" : "查看档案"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startRenamingProfile(item)}
                        className="flex h-9 items-center justify-center gap-1.5 text-xs font-semibold text-[#50607a]"
                      >
                        <PencilLine size={14} />
                        {language === "en" ? "Rename" : "重命名"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[14px] border border-dashed border-[#c9d7eb] bg-white px-5 py-8 text-center">
            <UserRound className="mx-auto text-brand" size={24} />
            <p className="mt-3 text-sm font-semibold text-ink">
              {language === "en" ? "No career profiles yet" : "还没有求职档案"}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              {language === "en"
                ? "Create one from an existing or newly uploaded resume."
                : "可以从已有简历或新上传的简历创建。"}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowCreateProfilePage(true)}
          className={`${primaryButtonClass} mt-4 flex h-12 w-full items-center justify-center gap-2 px-5`}
        >
          <Plus size={17} />
          {language === "en" ? "Create career profile" : "新建求职档案"}
        </button>

        {selectedProfile && profileDetailOpen ? (
          <ProfileDetailPage
            profile={selectedProfile}
            language={language}
            onClose={() => setProfileDetailOpen(false)}
          />
        ) : null}
        {createProfilePage}
      </section>
    );
  }

  return (
    <section className="rounded-[14px] border border-[#e2e9f3] bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-cloud text-brand">
          <UserRound size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-ink">
            {language === "en" ? "Career profiles" : "求职资料"}
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            {language === "en"
              ? "Choose one for job matching and interview practice, or create one from a resume."
              : "选择一份用于岗位匹配和模拟面试，也可以从简历新建或更新。"}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-[12px] bg-[#f6f9ff] p-3">
        <label className="block">
          <span className="text-[12px] font-semibold text-ink">
            {language === "en" ? "Resume to use" : "选择一份简历"}
          </span>
          <select
            value={sourceCvId}
            onChange={(event) => setSourceCvId(event.target.value)}
            className={`${fieldClass} mt-2 h-11 bg-white`}
          >
            {!cvs.length ? (
              <option value="">
                {language === "en" ? "No resumes available" : "还没有简历"}
              </option>
            ) : null}
            {cvs.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {getResumeDisplayName(cv, resumeDisplayNames)}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-[11px] leading-5 text-muted">
          {language === "en"
            ? "Nothing changes until you choose create or update below."
            : "这里只是选择资料来源，点击下方按钮后才会新建或更新。"}
        </p>
      </div>

      {profiles.length ? (
        <div className="mt-3 space-y-2">
          {profiles.map((item) => {
            const selected = item.id === selectedProfileId;
            const sourceCvTitles = item.source_cv_ids
              .map((cvId) => {
                const sourceCv = cvs.find((cv) => cv.id === cvId);
                return sourceCv ? getResumeDisplayName(sourceCv, resumeDisplayNames) : cvId;
              })
              .slice(0, 2);
            const editing = editingProfileId === item.id;
            return (
              <article
                key={item.id}
                className={`rounded-[12px] border px-3 py-3 transition ${
                  selected ? "border-brand bg-cloud" : "border-[#e2e9f3] bg-[#f8fbff]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectProfile(item.id)}
                  className="flex w-full items-start justify-between gap-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {getProfileDisplayName(item, profileDisplayNames)}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted">
                      {item.summary || item.headline || "已根据简历整理求职资料。"}
                    </span>
                    <span className="mt-1 block text-[11px] text-[#8795aa]">
                      {sourceCvTitles.length ? `来源简历：${sourceCvTitles.join("、")}` : "暂未记录来源简历"} · 更新于 {formatDate(item.updated_at)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${
                      selected ? "bg-white text-brand" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {selected ? "默认" : "设为默认"} · {Math.round(item.completeness_score * 100)}%
                  </span>
                </button>

                {editing ? (
                  <div className="mt-3 border-t border-[#dce5f1] pt-3">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-[#60718a]">
                        {language === "en" ? "Profile name" : "求职资料名称"}
                      </span>
                      <input
                        value={profileNameDraft}
                        onChange={(event) => setProfileNameDraft(event.target.value)}
                        maxLength={40}
                        autoFocus
                        className={`${fieldClass} mt-1.5 h-10`}
                        placeholder={language === "en" ? "Enter a profile name" : "例如：市场岗位求职资料"}
                      />
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProfileId("");
                          setProfileNameDraft("");
                        }}
                        className={`${outlineActionClass} h-9 px-3`}
                      >
                        {language === "en" ? "Cancel" : "取消"}
                      </button>
                      <button
                        type="button"
                        disabled={!profileNameDraft.trim()}
                        onClick={() => saveProfileName(item.id)}
                        className={`${primaryButtonClass} h-9 px-3`}
                      >
                        {language === "en" ? "Save name" : "保存名称"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startRenamingProfile(item)}
                    className="mt-2 inline-flex h-8 items-center gap-1.5 text-xs font-semibold text-brand"
                  >
                    <PencilLine size={14} />
                    {language === "en" ? "Rename" : "重命名"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-3 rounded-[12px] bg-[#f8fbff] px-3 py-3 text-xs leading-5 text-muted">
          {language === "en"
            ? "No career profiles yet. Choose a resume above to create your first one."
            : "还没有求职资料。请先在上方选择一份简历，再创建第一份求职资料。"}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!sourceCvId || generating}
          onClick={() => onGenerateProfile(sourceCvId)}
          className={`${outlineActionClass} h-10 px-3`}
        >
          {generating
            ? language === "en" ? "Creating..." : "正在生成..."
            : language === "en" ? "Create profile" : "新建求职资料"}
        </button>
        <button
          type="button"
          disabled={!sourceCvId || !selectedProfile || generating}
          onClick={() => onUpdateSelectedProfile(sourceCvId)}
          className={`${outlineActionClass} h-10 px-3`}
        >
          {language === "en" ? "Update with this resume" : "用这份简历更新"}
        </button>
      </div>
      {selectedProfile ? (
        <button
          type="button"
          onClick={() => setProfileDetailOpen(true)}
          className={`${primaryButtonClass} mt-2 flex h-10 w-full items-center justify-center gap-2 px-3`}
        >
          <Eye size={15} />
          {language === "en" ? "View selected profile" : "查看已选求职资料"}
        </button>
      ) : null}
      {selectedProfile && profileDetailOpen ? (
        <ProfileDetailPage
          profile={selectedProfile}
          language={language}
          onClose={() => setProfileDetailOpen(false)}
        />
      ) : null}
    </section>
  );
}

const resumeDisplayNamesStorageKey = "ai-interview-resume-display-names";
const resumeDisplayNamesChangedEvent = "ai-interview-resume-display-names-changed";

function readResumeDisplayNames() {
  try {
    const storedValue = window.localStorage.getItem(resumeDisplayNamesStorageKey);
    if (!storedValue) return {};
    const parsedValue = JSON.parse(storedValue) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsedValue).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string"
      )
    );
  } catch {
    return {};
  }
}

function setResumeDisplayName(cvId: string, value: string) {
  const names = readResumeDisplayNames();
  const nextValue = value.trim();
  if (nextValue) names[cvId] = nextValue;
  else delete names[cvId];
  window.localStorage.setItem(resumeDisplayNamesStorageKey, JSON.stringify(names));
  window.dispatchEvent(new Event(resumeDisplayNamesChangedEvent));
}

function useResumeDisplayNames() {
  const [names, setNames] = useState<Record<string, string>>(readResumeDisplayNames);

  useEffect(() => {
    const refreshNames = () => setNames(readResumeDisplayNames());
    window.addEventListener(resumeDisplayNamesChangedEvent, refreshNames);
    window.addEventListener("storage", refreshNames);
    return () => {
      window.removeEventListener(resumeDisplayNamesChangedEvent, refreshNames);
      window.removeEventListener("storage", refreshNames);
    };
  }, []);

  return names;
}

function getResumeDisplayName(
  cv: CandidateCV,
  resumeDisplayNames: Record<string, string> = readResumeDisplayNames()
) {
  return resumeDisplayNames[cv.id]?.trim() || cv.title;
}

const profileDisplayNamesStorageKey = "ai-interview-profile-display-names";
const profileDisplayNamesChangedEvent = "ai-interview-profile-display-names-changed";

function readProfileDisplayNames() {
  try {
    const storedValue = window.localStorage.getItem(profileDisplayNamesStorageKey);
    if (!storedValue) return {};
    const parsedValue = JSON.parse(storedValue) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsedValue).filter((entry): entry is [string, string] => typeof entry[1] === "string")
    );
  } catch {
    return {};
  }
}

function setProfileDisplayName(profileId: string, value: string) {
  const names = readProfileDisplayNames();
  const nextValue = value.trim();
  if (nextValue) names[profileId] = nextValue;
  else delete names[profileId];
  window.localStorage.setItem(profileDisplayNamesStorageKey, JSON.stringify(names));
  window.dispatchEvent(new Event(profileDisplayNamesChangedEvent));
}

function useProfileDisplayNames() {
  const [names, setNames] = useState<Record<string, string>>(readProfileDisplayNames);

  useEffect(() => {
    const refreshNames = () => setNames(readProfileDisplayNames());
    window.addEventListener(profileDisplayNamesChangedEvent, refreshNames);
    window.addEventListener("storage", refreshNames);
    return () => {
      window.removeEventListener(profileDisplayNamesChangedEvent, refreshNames);
      window.removeEventListener("storage", refreshNames);
    };
  }, []);

  return names;
}

function getProfileDisplayName(
  profile: CandidateProfile,
  profileDisplayNames: Record<string, string> = readProfileDisplayNames()
) {
  const customName = profileDisplayNames[profile.id]?.trim();
  if (customName) return customName;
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
  return profile.headline || sourceTitle?.title || targetRole || "求职资料";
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
                {isEnglish ? "Career profile details" : "已选求职资料"}
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                {usesSelectedCv
                  ? isEnglish
                    ? "This profile is linked to the selected resume."
                    : "这份求职资料已关联当前简历。"
                  : isEnglish
                    ? "This profile may come from another resume or target direction."
                    : "这份求职资料可能来自另一份简历或求职方向。"}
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
                    : "求职资料已与当前简历同步"}
              </p>
            </div>
          ) : selectedCv ? (
            <p className="mt-3 text-[11px] leading-5 text-muted">
              {generating
                ? isEnglish
                  ? "Building your profile from the current resume..."
                  : "正在根据当前简历生成求职资料..."
                : isEnglish
                  ? "The current resume has not been synced to your profile"
                  : "当前简历尚未生成求职资料"}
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
            : "正在根据这份简历更新求职资料..."}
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
            {isEnglish ? "View profile" : "查看求职资料详情"}
          </button>
        </div>
      ) : null}
      {currentProfile && profileDetailOpen ? (
        <ProfileDetailPage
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
            : "暂时没有新的补充问题，可以用其他简历更新这份求职资料。"}
        </p>
      ) : currentProfile ? (
        <p className="mt-4 flex items-center gap-2 border-t border-[#e5ebf4] pt-3 text-xs text-[#16875f]">
          <CheckCircle2 size={15} />
          {isEnglish ? "Profile complete" : "求职资料已完善"}
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 text-xs leading-5 text-amber-700">
          {isEnglish
            ? "The profile could not be updated. Please try again later."
            : "求职资料暂时无法更新，请稍后重试。"}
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

  return "还有哪些与该岗位相关的经历或求职偏好？";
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
  onSelectProfile,
  onEditProfile,
  onCreateProfile
}: {
  profiles: CandidateProfile[];
  selectedProfileId: string;
  language: "zh" | "en";
  onSelectProfile: (profileId: string) => void;
  onEditProfile: (profileId: string) => void;
  onCreateProfile: () => void;
}) {
  const isEnglish = language === "en";
  const profileDisplayNames = useProfileDisplayNames();
  const [expandedExperienceIds, setExpandedExperienceIds] = useState<Set<string>>(
    () => new Set()
  );
  const [profileToPreview, setProfileToPreview] = useState<CandidateProfile | null>(null);

  function toggleExperience(profileId: string) {
    setExpandedExperienceIds((current) => {
      const next = new Set(current);
      if (next.has(profileId)) next.delete(profileId);
      else next.add(profileId);
      return next;
    });
  }

  return (
    <div className="mt-3 space-y-2.5">
      {profiles.length ? (
        profiles.map((item) => {
          const selected = item.id === selectedProfileId;
          const skills = getLocalizedProfileSkillNames(item, language).slice(0, 3);
          const coreExperiences = [...item.experiences, ...item.projects]
            .map((entry) => asProfileRecord(entry))
            .filter((entry): entry is Record<string, unknown> => Boolean(entry))
            .slice(0, 2);
          const experienceExpanded = expandedExperienceIds.has(item.id);
          return (
            <article
              key={item.id}
              className="overflow-hidden rounded-[14px] border border-[#dce5f1] bg-white"
            >
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectProfile(item.id)}
                className="flex w-full items-start gap-3 bg-white px-3.5 py-3 text-left transition active:bg-[#f3f7fd]"
              >
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                    selected ? "border-brand" : "border-[#b8c5d7]"
                  }`}
                >
                  {selected ? <span className="h-2.5 w-2.5 rounded-full bg-brand" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className="line-clamp-2 block text-[14px] font-bold leading-5 text-ink">
                      {getProfileDisplayName(item, profileDisplayNames)}
                    </span>
                    <span className="mt-0.5 shrink-0 whitespace-nowrap text-[10px] text-[#8795aa]">
                      <span className="font-semibold text-brand">
                        {isEnglish ? "Complete" : "完整度"} {Math.round(item.completeness_score * 100)}%
                      </span>
                      <span className="mx-1 text-[#c1ccda]">·</span>
                      {formatShortDate(item.updated_at)} {isEnglish ? "updated" : "更新"}
                    </span>
                  </span>
                  {skills.length ? (
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-[#eef5ff] px-2 py-1 text-[10px] font-medium leading-none text-[#506b96]"
                        >
                          {skill}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </span>
              </button>

              {coreExperiences.length ? (
                <div className="border-t border-[#e2e9f3] px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleExperience(item.id)}
                    aria-expanded={experienceExpanded}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <span className="text-[12px] font-semibold text-ink">
                      {isEnglish ? "Core experience" : "核心经历"}
                      <span className="ml-1.5 font-normal text-[#8795aa]">
                        {coreExperiences.length} {isEnglish ? "items" : "段"}
                      </span>
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-[#8795aa] transition-transform ${experienceExpanded ? "rotate-180" : ""}`}
                    />
                  </button>
                  {experienceExpanded ? (
                    <div className="mt-2 space-y-2">
                      {coreExperiences.map((experience, index) => {
                        const heading = getProfileRecordHeading(experience);
                        const meta = getProfileRecordMeta(experience);
                        const detail = getProfileRecordDetailGroups(experience)[0]?.items[0];
                        return (
                          <div key={`${item.id}-experience-${index}`} className="rounded-[10px] bg-[#f8fbff] px-3 py-2">
                            <p className="text-[12px] font-semibold leading-5 text-ink">
                              {heading || (isEnglish ? `Experience ${index + 1}` : `经历 ${index + 1}`)}
                            </p>
                            {meta ? <p className="mt-0.5 text-[11px] leading-4 text-[#71819a]">{meta}</p> : null}
                            {detail ? <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#62738d]">{detail}</p> : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-2 border-t border-[#e2e9f3] p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectProfile(item.id);
                    setProfileToPreview(item);
                  }}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[#cfe0ff] bg-white text-[12px] font-semibold text-brand"
                >
                  <Eye size={14} />
                  {isEnglish ? "View full profile" : "查看完整档案"}
                </button>
                <button
                  type="button"
                  onClick={() => onEditProfile(item.id)}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[#dce5f1] bg-white text-[12px] font-semibold text-[#50607a] transition active:bg-[#f3f7fd]"
                >
                  <PencilLine size={14} />
                  {isEnglish ? "Edit profile" : "编辑档案"}
                </button>
              </div>
            </article>
          );
        })
      ) : (
        <div className="rounded-[12px] border border-dashed border-[#dce5f1] bg-[#f8fbff] px-3 py-4 text-center text-xs leading-5 text-muted">
          {isEnglish
            ? "No career profiles yet. Create one before starting the match."
            : "还没有求职档案，请先新建一份。"}
        </div>
      )}

      <button
        type="button"
        onClick={onCreateProfile}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-[#dce5f1] bg-white text-[13px] font-semibold text-ink transition active:scale-[0.99]"
      >
        <Plus size={16} />
        {isEnglish ? "Create career profile" : "新建求职档案"}
      </button>

      {profileToPreview ? (
        <ProfileDetailPage
          profile={profileToPreview}
          language={language}
          onClose={() => setProfileToPreview(null)}
        />
      ) : null}
    </div>
  );
}

function ProfileDetailPage({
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

  const portalTarget = document.querySelector<HTMLElement>(".app-canvas") || document.body;

  return createPortal(
      <section
        aria-labelledby="profile-detail-title"
        className="absolute inset-0 z-[9999] flex min-h-0 flex-col overflow-hidden bg-[#f6f8fc]"
      >
        <header className="relative flex min-h-16 shrink-0 items-center justify-center border-b border-[#e5ebf4] bg-white px-5">
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? "Back" : "返回"}
            className="absolute left-3 grid h-10 w-10 place-items-center text-[#0f172a] transition active:scale-95"
          >
            <ChevronLeft size={22} />
          </button>
          <h2 id="profile-detail-title" className="text-[17px] font-semibold text-ink">
            {isEnglish ? "Career profile" : "求职档案详情"}
          </h2>
        </header>

        <div className="safe-bottom min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
      </section>,
    portalTarget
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

type AccountProfileField = {
  key: string;
  label: string;
  value: string;
};

function AccountProfileOverview({
  profile,
  userId,
  language
}: {
  profile: CandidateProfile | null;
  userId: string;
  language: "zh" | "en";
}) {
  const isEnglish = language === "en";
  const storageKey = `gex-fixed-account-profile:${userId || "guest"}`;
  const legacyStorageKey = `gex-profile-preview:${userId || "guest"}`;
  const [editing, setEditing] = useState(false);
  const [localValues, setLocalValues] = useState<Record<string, string>>(() => {
    try {
      const stored =
        window.localStorage.getItem(storageKey) ??
        window.localStorage.getItem(legacyStorageKey);
      return stored ? (JSON.parse(stored) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      const stored =
        window.localStorage.getItem(storageKey) ??
        window.localStorage.getItem(legacyStorageKey);
      setLocalValues(stored ? (JSON.parse(stored) as Record<string, string>) : {});
      if (stored && !window.localStorage.getItem(storageKey)) {
        window.localStorage.setItem(storageKey, stored);
      }
    } catch {
      setLocalValues({});
    }
    setEditing(false);
  }, [legacyStorageKey, storageKey]);

  const identity = asProfileRecord(profile?.identity);
  const preferences = asProfileRecord(profile?.career_preferences);
  const education = profile?.education
    .map((item) => asProfileRecord(item))
    .find((item): item is Record<string, unknown> => Boolean(item));
  const firstValue = (...values: string[]) => values.find((value) => value.trim()) || "";
  const listValue = (record: Record<string, unknown> | null, ...keys: string[]) =>
    record
      ? keys
          .flatMap((key) => readProfileStringList(record, key))
          .filter(Boolean)
          .join(isEnglish ? ", " : "、")
      : "";
  const profileDefaults = {
    name: identity ? readProfileString(identity, "name") : "",
    birthday: identity
      ? firstValue(
          readProfileString(identity, "birthday"),
          readProfileString(identity, "date_of_birth")
        )
      : "",
    gender: identity ? readProfileString(identity, "gender") : "",
    wechat: identity ? readProfileString(identity, "wechat") : "",
    email: identity ? readProfileString(identity, "email") : "",
    phone: identity ? readProfileString(identity, "phone") : "",
    identity: identity
      ? firstValue(
          readProfileString(identity, "current_status"),
          readProfileString(identity, "status"),
          readProfileString(identity, "candidate_type")
        )
      : "",
    country: preferences
      ? firstValue(
          readProfileString(preferences, "country"),
          listValue(preferences, "preferred_countries")
        )
      : "",
    city: firstValue(
      preferences ? listValue(preferences, "preferred_locations", "cities") : "",
      identity ? readProfileString(identity, "location") : ""
    ),
    targetRoles: listValue(preferences, "target_roles"),
    jobTypes: listValue(preferences, "employment_types", "job_types", "work_modes"),
    availableFrom: preferences ? readProfileString(preferences, "available_from") : "",
    education: education
      ? [
          firstValue(
            readProfileString(education, "institution"),
            readProfileString(education, "school")
          ),
          firstValue(
            readProfileString(education, "major"),
            readProfileString(education, "field")
          )
        ]
          .filter(Boolean)
          .join(" · ")
      : "",
    languages: listValue(identity, "languages")
  };
  const profileDefaultsFingerprint = JSON.stringify(profileDefaults);

  useEffect(() => {
    const defaultValues = JSON.parse(profileDefaultsFingerprint) as Record<string, string>;
    if (!Object.values(defaultValues).some(Boolean)) return;
    if (window.localStorage.getItem(storageKey)) return;

    window.localStorage.setItem(storageKey, profileDefaultsFingerprint);
    setLocalValues(defaultValues);
  }, [profileDefaultsFingerprint, storageKey]);

  const baseValue = (key: string) => localValues[key] ?? "";

  const basicFields: AccountProfileField[] = [
    {
      key: "name",
      label: isEnglish ? "Name" : "姓名",
      value: baseValue("name")
    },
    {
      key: "birthday",
      label: isEnglish ? "Date of birth" : "生日",
      value: baseValue("birthday")
    },
    {
      key: "gender",
      label: isEnglish ? "Gender" : "性别",
      value: baseValue("gender")
    },
    {
      key: "wechat",
      label: isEnglish ? "WeChat" : "微信",
      value: baseValue("wechat")
    },
    {
      key: "email",
      label: isEnglish ? "Email" : "邮箱",
      value: baseValue("email")
    },
    {
      key: "phone",
      label: isEnglish ? "Phone" : "电话",
      value: baseValue("phone")
    },
    {
      key: "identity",
      label: isEnglish ? "Current status" : "当前身份",
      value: baseValue("identity")
    }
  ];

  const preferenceFields: AccountProfileField[] = [
    {
      key: "country",
      label: isEnglish ? "Country" : "国家",
      value: baseValue("country")
    },
    {
      key: "city",
      label: isEnglish ? "City" : "城市",
      value: baseValue("city")
    },
    {
      key: "targetRoles",
      label: isEnglish ? "Target roles" : "求职方向",
      value: baseValue("targetRoles")
    },
    {
      key: "jobTypes",
      label: isEnglish ? "Preferred job types" : "希望工作类型",
      value: baseValue("jobTypes")
    },
    {
      key: "availableFrom",
      label: isEnglish ? "Available from" : "可开始时间",
      value: baseValue("availableFrom")
    },
    {
      key: "education",
      label: isEnglish ? "School / major" : "学校 / 专业",
      value: baseValue("education")
    },
    {
      key: "languages",
      label: isEnglish ? "Languages" : "语言能力",
      value: baseValue("languages")
    }
  ];

  function updateValue(key: string, value: string) {
    setLocalValues((current) => ({ ...current, [key]: value }));
  }

  function savePreviewProfile() {
    window.localStorage.setItem(storageKey, JSON.stringify(localValues));
    setEditing(false);
  }

  return (
    <section className="space-y-4">
      <div className="rounded-[16px] border border-[#dbe6f5] bg-[#f6f9ff] px-4 py-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-white text-brand shadow-soft">
            <UserRound size={18} />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-ink">
              {isEnglish ? "Shared personal information" : "固定个人资料"}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              {isEnglish
                ? "This information is shared by every career profile and does not change when you switch profiles."
                : "这些信息由所有求职档案共用，切换档案不会改变。"}
            </p>
          </div>
        </div>
      </div>
      <AccountProfileGroup
        title={isEnglish ? "Basic information" : "基本信息"}
        subtitle={isEnglish ? "Personal details" : "个人信息"}
        fields={basicFields}
        editing={editing}
        emptyLabel={isEnglish ? "Not provided" : "未填写"}
        onChange={updateValue}
        action={
          <button
            type="button"
            onClick={() => (editing ? savePreviewProfile() : setEditing(true))}
            className="ml-auto flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#cfe0fb] bg-[#f5f9ff] px-2.5 text-[11px] font-bold text-brand transition-colors hover:bg-[#eaf2ff]"
          >
            {editing ? <CheckCircle2 size={13} /> : <PencilLine size={13} />}
            {editing
              ? isEnglish
                ? "Save"
                : "保存"
              : isEnglish
                ? "Edit"
                : "编辑"}
          </button>
        }
      />
      <AccountProfileGroup
        title={isEnglish ? "Career preferences" : "求职偏好"}
        subtitle={isEnglish ? "Job preferences" : "求职偏好"}
        fields={preferenceFields}
        editing={editing}
        emptyLabel={isEnglish ? "Not provided" : "未填写"}
        onChange={updateValue}
      />
    </section>
  );
}

function AccountProfileGroup({
  title,
  subtitle,
  fields,
  editing,
  emptyLabel,
  onChange,
  action
}: {
  title: string;
  subtitle: string;
  fields: AccountProfileField[];
  editing: boolean;
  emptyLabel: string;
  onChange: (key: string, value: string) => void;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-[16px] border border-[#e3eaf3] bg-white p-3 shadow-soft">
      <div className="flex items-center gap-2 px-1 pb-3">
        <span className="h-5 w-[3px] rounded-full bg-brand" />
        <h2 className="text-[15px] font-bold text-brand">{title}</h2>
        <span className="text-[15px] font-semibold text-ink">{subtitle}</span>
        {action}
      </div>
      <div className="overflow-hidden rounded-[12px] border border-[#e3eaf3]">
        {fields.map((field, index) => (
          <label
            key={field.key}
            className={`flex min-h-11 items-center gap-4 bg-white px-3 ${
              index ? "border-t border-[#e8edf4]" : ""
            }`}
          >
            <span className="w-24 shrink-0 text-[12px] font-semibold text-[#71819a]">
              {field.label}
            </span>
            {editing ? (
              <input
                value={field.value}
                onChange={(event) => onChange(field.key, event.target.value)}
                placeholder={emptyLabel}
                className="h-10 min-w-0 flex-1 bg-transparent text-right text-[13px] font-semibold text-ink outline-none placeholder:text-[#9aa8ba]"
              />
            ) : (
              <span className={`min-w-0 flex-1 break-words text-right text-[13px] font-semibold ${field.value ? "text-ink" : "text-[#9aa8ba]"}`}>
                {field.value || emptyLabel}
              </span>
            )}
          </label>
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
  onRestore,
  showFitHistory = true
}: {
  fitHistory: JobFitEvaluation[];
  interviewHistory: InterviewSession[];
  loading: boolean;
  onSelectFit: (evaluation: JobFitEvaluation) => void;
  onRestore: (sessionId: string) => void;
  showFitHistory?: boolean;
}) {
  const [selectedFitDetail, setSelectedFitDetail] = useState<JobFitEvaluation | null>(null);

  return (
    <div className="mt-4 space-y-4">
      {showFitHistory ? <div>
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
      </div> : null}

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
          <FitEvaluationDetailContent evaluation={evaluation} />
        </div>
      </section>
    </div>,
    document.body
  );
}

function FitEvaluationDetailContent({ evaluation }: { evaluation: JobFitEvaluation }) {
  const matchGroups = buildFitMatchGroups(evaluation);
  const recommendation = buildApplicationRecommendation(evaluation);
  const nextSteps = buildFitNextSteps(evaluation, matchGroups);

  return (
    <div className="space-y-4">
      <section className="rounded-[16px] border border-[#d7e3f2] bg-white p-4 shadow-soft">
        <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
          {verdictLabel(evaluation.verdict)} · {Math.round(evaluation.overall_score)}
        </p>
        <p className="mt-2 text-[13px] leading-6 text-[#657792]">
          {fitConclusionSummary(evaluation.overall_score)}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-[12px] bg-[#f6f9fd] p-2 text-center">
          <Metric label="岗位能力" value={evaluation.technical_score} />
          <Metric label="资历匹配" value={evaluation.experience_score} />
          <Metric label="业务场景" value={evaluation.domain_score} />
        </div>
      </section>

      <section className="rounded-[16px] border border-[#dce5f1] bg-white p-4 shadow-soft">
        <h3 className="text-[16px] font-bold text-ink">你与岗位的匹配情况</h3>
        <FitMatchGroup title="已匹配" tone="positive" items={matchGroups.matched} />
        <FitMatchGroup title="部分匹配" tone="partial" items={matchGroups.partial} />
        <FitMatchGroup title="当前缺口" tone="attention" items={matchGroups.gaps} />
      </section>

      <section className="rounded-[16px] border border-[#dce5f1] bg-white p-4 shadow-soft">
        <h3 className="text-[16px] font-bold text-ink">投递建议</h3>
        <div className="mt-3 rounded-[12px] bg-[#eef6ff] p-3.5">
          <p className="text-[15px] font-bold text-[#175ecf]">{recommendation.title}</p>
          <p className="mt-1.5 text-[12px] leading-5 text-[#506b91]">
            {recommendation.description}
          </p>
        </div>
      </section>

      <section className="rounded-[16px] border border-[#d7e3f2] bg-white p-4 shadow-soft">
        <h3 className="text-[16px] font-bold text-ink">下一步建议</h3>
        <FitActionList title="建议补充" items={nextSteps.supplements} />
        <FitActionList title="投递前建议" items={nextSteps.beforeApply} />
      </section>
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

type UserFacingFitItem = {
  key: string;
  title: string;
  description: string;
};

type FitMatchGroups = {
  matched: UserFacingFitItem[];
  partial: UserFacingFitItem[];
  gaps: UserFacingFitItem[];
};

function FitMatchGroup({
  title,
  tone,
  items
}: {
  title: string;
  tone: "positive" | "partial" | "attention";
  items: UserFacingFitItem[];
}) {
  if (!items.length) return null;

  const toneClass = {
    positive: "text-[#16845b] bg-[#eaf9f2]",
    partial: "text-[#2767c8] bg-[#eef6ff]",
    attention: "text-[#b56a16] bg-[#fff7e8]"
  }[tone];

  return (
    <div className="mt-4">
      <p className={`inline-flex rounded-full px-2.5 py-1 text-[12px] font-bold ${toneClass}`}>{title}</p>
      <div className="mt-2 space-y-2">
        {items.map((item) => (
          <article key={item.key} className="border-b border-[#e8edf4] py-2.5 last:border-b-0">
            <p className="text-[13px] font-semibold text-ink">{item.title}</p>
            <p className="mt-1 text-[12px] leading-5 text-[#657792]">{item.description}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function buildFitMatchGroups(evaluation: JobFitEvaluation): FitMatchGroups {
  const coverageItems = evaluation.requirement_coverage.filter(isUserFacingRequirement);

  const matched = coverageItems
    .filter((item) => ["covered", "covered_by_senior_evidence"].includes(item.status))
    .map((item, index) => coverageToUserFacingItem(item, "matched", index));
  const partial = coverageItems
    .filter((item) => ["synonym_only", "missing_have_it"].includes(item.status))
    .map((item, index) => coverageToUserFacingItem(item, "partial", index));
  const gaps = coverageItems
    .filter((item) => item.status === "true_gap")
    .map((item, index) => coverageToUserFacingItem(item, "gap", index));
  const jobDescription = evaluation.job_description.toLowerCase();

  if (
    evaluation.technical_score < 70 &&
    /food science|science|engineering|technical background|理工|工程|食品科学/.test(jobDescription)
  ) {
    gaps.push({
      key: "gap-professional-background",
      title: "理工专业背景",
      description: "岗位更偏科学、工程或食品研发等理工背景，当前档案中的相关证据不足。"
    });
  }
  if (
    evaluation.domain_score < 65 &&
    /research|r&d|food|packaging|manufacturing|laboratory|fmcg|研发|包装|制造|实验室/.test(
      jobDescription
    )
  ) {
    gaps.push({
      key: "gap-domain-context",
      title: "研发与制造场景经验",
      description: "目前没有明确体现食品研发、包装、制造创新或实验室相关经历。"
    });
  }

  if (!matched.length) {
    matched.push(
      ...evaluation.matched_requirements
        .filter((item) => isUserFacingRequirement({ requirement: item.requirement, status: "covered" }))
        .map((item, index) => {
          const title = localizeFitTerm(item.requirement, `已匹配能力 ${index + 1}`);
          return {
            key: `matched-${index}-${item.requirement}`,
            title,
            description: `档案中已有与“${title}”相关的经历或能力证据。`
          };
        })
    );
  }

  if (!gaps.length) {
    gaps.push(
      ...evaluation.gaps
        .filter((item) => isUserFacingRequirement({ requirement: item.requirement, status: "true_gap" }))
        .map((item, index) => {
          const title = localizeFitTerm(item.requirement, `待补强能力 ${index + 1}`);
          return {
            key: `gap-${index}-${item.requirement}`,
            title,
            description: `当前档案中尚未找到与“${title}”直接相关的经历或能力证据。`
          };
        })
    );
  }

  const matchedFallback: UserFacingFitItem = {
    key: "matched-fallback",
    title: "基础工作能力",
    description: "当前档案中已有部分通用工作经验，可支持岗位的基础要求。"
  };

  return {
    matched: uniqueUserFacingFitItems(matched).slice(0, 3).length
      ? uniqueUserFacingFitItems(matched).slice(0, 3)
      : [matchedFallback],
    partial: uniqueUserFacingFitItems(partial).slice(0, 3),
    gaps: uniqueUserFacingFitItems(gaps).slice(0, 3)
  };
}

function isUserFacingRequirement(item: Pick<RequirementCoverageItem, "requirement" | "status">) {
  if (item.status === "not_applicable") return false;
  return !/calibration|score|turnover|retention|overqualified/i.test(item.requirement);
}

function coverageToUserFacingItem(
  item: RequirementCoverageItem,
  group: "matched" | "partial" | "gap",
  index: number
): UserFacingFitItem {
  const title =
    item.status === "covered_by_senior_evidence" && /graduate|graduation/i.test(item.requirement)
      ? "经验水平"
      : localizeFitTerm(item.requirement, `岗位要求 ${index + 1}`);
  const descriptions = {
    matched:
      item.status === "covered_by_senior_evidence"
        ? `你的现有经历水平可以支持“${title}”相关要求。`
        : `档案中已有与“${title}”相关的经历或能力证据。`,
    partial:
      item.status === "missing_have_it"
        ? `可能具备“${title}”相关能力，建议补充更明确的经历或成果。`
        : `档案中已有相近能力，但对“${title}”的表达还不够直接。`,
    gap: `当前档案中尚未找到与“${title}”直接相关的经历或能力证据。`
  };

  return {
    key: `${group}-${index}-${item.requirement}`,
    title,
    description: descriptions[group]
  };
}

function uniqueUserFacingFitItems(items: UserFacingFitItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.title)) return false;
    seen.add(item.title);
    return true;
  });
}

function localizeFitTerm(source: string, fallback: string) {
  const cleaned = source.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const normalized = cleaned.toLowerCase();
  const mappings: Array<[RegExp, string]> = [
    [/sales representative|representative/, "销售代表相关经验"],
    [/customer service|client service|customer relation/, "客户服务"],
    [/experience depth/, "经验深度"],
    [/seniority match/, "资历匹配"],
    [/entry[ -]?level|seniority|experience level|^level$/, "经验水平"],
    [/graduate|graduation/, "应届生要求"],
    [/program|programme/, "项目经历"],
    [/food science/, "食品科学背景"],
    [/research and development|r&d/, "研发场景经验"],
    [/science|engineering/, "理工专业背景"],
    [/product development/, "产品开发经验"],
    [/packaging/, "包装研发经验"],
    [/manufacturing/, "制造与创新经验"],
    [/laboratory|lab experience/, "实验室经验"],
    [/fmcg|consumer goods/, "快消品行业经验"],
    [/problem solving/, "问题解决"],
    [/teamwork|collaboration|cross-functional/, "团队协作"],
    [/analytical|analysis capability/, "分析能力"],
    [/work authori[sz]ation|work rights?|visa|citizenship/, "工作权限"],
    [/communication|stakeholder/, "沟通协调"],
    [/administrat|office support/, "行政支持"],
    [/microsoft office|ms office/, "办公软件能力"],
    [/project management|project support/, "项目支持"],
    [/data analys|analytics/, "数据分析"],
    [/leadership|team lead/, "团队协作与带领"],
    [/healthcare|health care|palliative|patient care|nursing/, "医疗照护经验"],
    [/assistant|assistance|support role/, "协助与支持经验"],
    [/hospitality|guest service/, "宾客服务"],
    [/retail/, "零售服务经验"],
    [/sales|business development/, "销售与客户开发"],
    [/technical|technology/, "专业技术能力"]
  ];
  const match = mappings.find(([pattern]) => pattern.test(normalized));
  if (match) return match[1];
  if (/[一-鿿]/.test(cleaned)) return cleaned.length > 28 ? `${cleaned.slice(0, 28)}…` : cleaned;
  return fallback;
}

function fitConclusionSummary(score: number) {
  if (score >= 80) return "你的经历和核心能力与岗位要求匹配度较高，可以重点准备并投递。";
  if (score >= 65) return "你的背景与岗位较匹配，主要要求已有覆盖，仍有少数能力点值得补充。";
  if (score >= 50) {
    return "你的经验水平和部分通用能力可以支持这个岗位，但专业背景和岗位场景相关经历目前匹配较弱。";
  }
  return "当前档案与岗位的直接匹配证据较少，建议补充相关经历后再决定是否投递。";
}

function buildApplicationRecommendation(evaluation: JobFitEvaluation) {
  const score = evaluation.overall_score;
  if (score >= 80) {
    return {
      title: "值得重点投递",
      description: "岗位核心要求与当前档案匹配度较高，建议针对岗位重点完善材料并尽快投递。"
    };
  }
  if (score >= 65) {
    return {
      title: "可以投递，建议先补强关键材料",
      description: "大部分基础要求已有支持。补充当前缺少的项目或场景证据后，申请会更有说服力。"
    };
  }
  if (score >= 50) {
    return {
      title: "可以尝试，但不是高匹配岗位",
      description: "通用工作能力和经验水平可以支持部分要求，但岗位所需的专业背景或场景经验仍需补充。"
    };
  }
  return {
    title: "建议谨慎投递",
    description: "当前档案与岗位的直接关联较少。建议先确认关键资格，并补充相关经历后再决定。"
  };
}

function buildFitNextSteps(evaluation: JobFitEvaluation, groups: FitMatchGroups) {
  const missingItems = uniqueUserFacingFitItems([...groups.gaps, ...groups.partial]).slice(0, 3);
  const supplements = missingItems.length
    ? missingItems.map((item) => fitSupplementAction(item.title))
    : ["补充与岗位相关的具体项目、职责和可量化成果"];

  const searchableRequirements = [
    ...evaluation.requirement_coverage.map((item) => item.requirement),
    ...evaluation.gaps.map((item) => item.requirement)
  ].join(" ");
  const beforeApply: string[] = [];

  if (/work authori[sz]ation|work rights?|visa|citizenship/i.test(searchableRequirements)) {
    beforeApply.push("确认岗位的工作权限和申请资格要求");
  }
  if (/graduate|graduation|programme|program/i.test(searchableRequirements)) {
    beforeApply.push("确认毕业生项目的学历、毕业时间和申请资格");
  }
  beforeApply.push("准备能证明核心能力的具体案例");

  return {
    supplements: Array.from(new Set(supplements)).slice(0, 3),
    beforeApply: Array.from(new Set(beforeApply)).slice(0, 3)
  };
}

function fitSupplementAction(title: string) {
  if (title === "工作权限") return "补充当前工作权限与签证情况";
  if (title === "理工专业背景") return "补充科学、工程或相关理工科背景";
  return `补充与“${title}”相关的课程、项目、职责或成果`;
}

function FitActionList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-4">
      <h4 className="text-[13px] font-bold text-ink">{title}</h4>
      <div className="mt-2 space-y-2">
        {items.map((item) => (
          <p key={item} className="flex items-start gap-2 text-[12px] leading-5 text-[#657792]">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-brand" />
            <span>{item}</span>
          </p>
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

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit"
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
