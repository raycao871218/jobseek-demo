import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Clock3,
  FileText,
  History,
  Save,
  Sparkles,
  Upload,
  UserRound,
  UsersRound
} from "lucide-react";
import {
  createUserCv,
  listRecruitmentJobs,
  listUserCvs,
  listUserInterviews
} from "../api";
import { useInterviewStore } from "../store";
import type { CandidateCV, InterviewSession, InterviewStage, RecruitmentJob } from "../types";

const defaultResume = `4 years of cross-border e-commerce operations experience across Shopify, AliExpress, and Amazon. Improved Shopify conversion rate using Google Analytics and Hotjar, managed PPC campaigns, KOL/KOC outreach, bilingual English/Chinese product copy, and VIP customer communication.`;

const userStorageKey = "ai-interview-user-id";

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
  { value: "team_leader", label: "Team Leader", description: "Execution and project depth" },
  { value: "hr", label: "HR", description: "Motivation and culture fit" },
  { value: "cxo", label: "CXO", description: "Business impact and judgment" },
  { value: "boss", label: "Boss", description: "Trust, ownership, long-term fit" },
  { value: "general", label: "General", description: "Balanced interview" }
];

export function PrepareScreen() {
  const { start, restore, loading } = useInterviewStore();
  const [userId, setUserId] = useState(() => window.localStorage.getItem(userStorageKey) || "");
  const [jobs, setJobs] = useState<RecruitmentJob[]>(fallbackJobs);
  const [selectedJobId, setSelectedJobId] = useState(fallbackJobs[0].id);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [cvs, setCvs] = useState<CandidateCV[]>([]);
  const [selectedCvId, setSelectedCvId] = useState("");
  const [cvTitle, setCvTitle] = useState("My CV");
  const [cvDraft, setCvDraft] = useState(defaultResume);
  const [cvFilename, setCvFilename] = useState<string | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [savingCv, setSavingCv] = useState(false);
  const [history, setHistory] = useState<InterviewSession[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [interviewStage, setInterviewStage] = useState<InterviewStage>("team_leader");
  const [duration, setDuration] = useState(40);

  const selectedJob = useMemo(
    () => jobs.find((job) => job.id === selectedJobId) || jobs[0],
    [jobs, selectedJobId]
  );
  const selectedCv = useMemo(
    () => cvs.find((cv) => cv.id === selectedCvId) || null,
    [cvs, selectedCvId]
  );
  const jobDescription = useMemo(() => buildJobDescription(selectedJob), [selectedJob]);
  const roleTitle = selectedJob?.title_en || selectedJob?.title || "";
  const level = inferLevel(roleTitle);
  const trimmedUserId = userId.trim();

  useEffect(() => {
    let alive = true;
    listRecruitmentJobs()
      .then((data) => {
        if (!alive || data.jobs.length === 0) return;
        setJobs(data.jobs);
        setSelectedJobId((current) =>
          data.jobs.some((job) => job.id === current) ? current : data.jobs[0].id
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
    if (!trimmedUserId) {
      setCvs([]);
      setHistory([]);
      setSelectedCvId("");
      return;
    }
    window.localStorage.setItem(userStorageKey, trimmedUserId);
    let alive = true;
    Promise.all([listUserCvs(trimmedUserId), listUserInterviews(trimmedUserId)])
      .then(([cvData, historyData]) => {
        if (!alive) return;
        setCvs(cvData.cvs);
        setSelectedCvId((current) =>
          cvData.cvs.some((cv) => cv.id === current) ? current : cvData.cvs[0]?.id || ""
        );
        setHistory(historyData.sessions);
        setCvError(null);
        setHistoryError(null);
      })
      .catch((error: Error) => {
        if (!alive) return;
        setCvError(error.message);
        setHistoryError(error.message);
      });
    return () => {
      alive = false;
    };
  }, [trimmedUserId]);

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    const content = await file.text();
    setCvFilename(file.name);
    setCvTitle(file.name.replace(/\.[^.]+$/, "") || "Uploaded CV");
    setCvDraft(content);
  }

  async function saveCv() {
    if (!trimmedUserId || cvDraft.trim().length < 20) return;
    setSavingCv(true);
    setCvError(null);
    try {
      const data = await createUserCv(trimmedUserId, {
        title: cvTitle.trim() || cvFilename || "My CV",
        content: cvDraft.trim(),
        source_filename: cvFilename
      });
      setCvs((current) => [data.cv, ...current.filter((cv) => cv.id !== data.cv.id)]);
      setSelectedCvId(data.cv.id);
      setSavingCv(false);
    } catch (error) {
      setSavingCv(false);
      setCvError(error instanceof Error ? error.message : "Failed to save CV");
    }
  }

  return (
    <section className="safe-bottom px-5 py-5">
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-slate-50 p-4">
          <div className="flex items-start gap-3">
            <BriefcaseBusiness className="mt-0.5 text-teal-700" size={20} />
            <div>
              <h1 className="text-lg font-semibold leading-7">面试准备</h1>
              <p className="mt-1 text-sm leading-6 text-muted">
                输入用户 ID 后，可以选择该用户保存过的 CV 和历史面试，再选择岗位开始英文 AI 面试。
              </p>
            </div>
          </div>
        </div>

        <InfoGrid duration={duration} cvCount={cvs.length} historyCount={history.length} />

        <label className="block">
          <span className="flex items-center gap-2 text-sm font-medium">
            <UserRound size={16} />
            用户 ID
          </span>
          <input
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            placeholder="例如 user_123 / candidate_001"
            className="mt-2 w-full rounded-lg border border-line px-3 py-3 text-sm outline-none focus:border-teal-700"
          />
        </label>

        {history.length > 0 ? (
          <div>
            <span className="flex items-center gap-2 text-sm font-medium">
              <History size={16} />
              历史面试
            </span>
            <div className="mt-2 space-y-2">
              {history.slice(0, 3).map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => void restore(session.id)}
                  className="w-full rounded-lg border border-line px-3 py-2 text-left"
                >
                  <span className="block text-sm font-semibold">
                    {session.blueprint.role_title}
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {session.status} · {formatDate(session.created_at)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : historyError && trimmedUserId ? (
          <p className="text-xs leading-5 text-amber-700">历史面试加载失败：{historyError}</p>
        ) : null}

        <div>
          <span className="text-sm font-medium">面试阶段</span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {stageOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setInterviewStage(option.value)}
                className={`min-h-16 rounded-lg border px-3 py-2 text-left ${
                  interviewStage === option.value
                    ? "border-teal-700 bg-teal-50 text-teal-900"
                    : "border-line bg-white text-slate-700"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <UsersRound size={15} />
                  {option.label}
                </span>
                <span className="mt-1 block text-xs leading-4 text-muted">{option.description}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="text-sm font-medium">工作岗位</span>
          <select
            value={selectedJobId}
            onChange={(event) => setSelectedJobId(event.target.value)}
            className="mt-2 w-full rounded-lg border border-line bg-white px-3 py-3 text-sm outline-none focus:border-teal-700"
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

        <div>
          <span className="text-sm font-medium">JD / 岗位描述</span>
          <div className="mt-2 max-h-44 overflow-auto rounded-lg border border-line bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-700">
            {jobDescription}
          </div>
        </div>

        <div>
          <span className="flex items-center gap-2 text-sm font-medium">
            <FileText size={16} />
            CV
          </span>
          <select
            value={selectedCvId}
            onChange={(event) => setSelectedCvId(event.target.value)}
            disabled={!trimmedUserId || cvs.length === 0}
            className="mt-2 w-full rounded-lg border border-line bg-white px-3 py-3 text-sm outline-none focus:border-teal-700 disabled:bg-slate-100"
          >
            <option value="">请选择已保存的 CV</option>
            {cvs.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {cv.title}
              </option>
            ))}
          </select>
          {selectedCv ? (
            <div className="mt-2 max-h-36 overflow-auto rounded-lg border border-line bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-700">
              {selectedCv.content}
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-line p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">上传或粘贴新 CV</span>
            <label className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-line text-slate-600">
              <Upload size={16} />
              <input
                type="file"
                accept=".txt,.md,.markdown,text/plain,text/markdown"
                className="hidden"
                onChange={(event) => void handleFileUpload(event.target.files?.[0])}
              />
            </label>
          </div>
          <input
            value={cvTitle}
            onChange={(event) => setCvTitle(event.target.value)}
            placeholder="CV 名称"
            className="mt-3 w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-teal-700"
          />
          <textarea
            value={cvDraft}
            onChange={(event) => setCvDraft(event.target.value)}
            rows={5}
            placeholder="粘贴 CV 文本，或上传 txt/md 文件"
            className="mt-2 w-full rounded-lg border border-line px-3 py-3 text-sm leading-6 outline-none focus:border-teal-700"
          />
          <button
            type="button"
            disabled={!trimmedUserId || savingCv || cvDraft.trim().length < 20}
            onClick={() => void saveCv()}
            className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-teal-700 px-3 text-sm font-semibold text-teal-800 disabled:border-slate-300 disabled:text-slate-400"
          >
            <Save size={16} />
            {savingCv ? "Saving CV..." : "Save CV"}
          </button>
          {cvError ? <p className="mt-2 text-xs leading-5 text-amber-700">{cvError}</p> : null}
        </div>

        <label className="block">
          <span className="flex items-center justify-between text-sm font-medium">
            目标时长
            <span className="text-muted">{duration} min</span>
          </span>
          <input
            type="range"
            min={30}
            max={45}
            step={5}
            value={duration}
            onChange={(event) => setDuration(Number(event.target.value))}
            className="mt-3 w-full accent-teal-700"
          />
        </label>

        <button
          type="button"
          disabled={
            loading ||
            !trimmedUserId ||
            !selectedCv ||
            !selectedJob ||
            !jobDescription.trim()
          }
          onClick={() =>
            selectedCv &&
            void start({
              user_id: trimmedUserId,
              cv_id: selectedCv.id,
              industry_id: selectedJob.industry_id || undefined,
              job_id: selectedJob.id,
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
              min_duration_minutes: 30,
              max_duration_minutes: 45,
              max_questions: 7,
              max_followups: 2
            })
          }
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Upload size={17} />
          {loading ? "Generating blueprint..." : "Start Interview"}
        </button>
      </div>
    </section>
  );
}

function buildJobDescription(job: RecruitmentJob | undefined) {
  if (!job) return "";
  return [
    `Title: ${job.title_en || job.title}`,
    job.summary_en || job.summary_cn ? `Summary:\n${job.summary_en || job.summary_cn}` : "",
    job.responsibilities_en || job.responsibilities_cn
      ? `Responsibilities:\n${job.responsibilities_en || job.responsibilities_cn}`
      : "",
    job.requirements_en || job.requirements_cn
      ? `Requirements:\n${job.requirements_en || job.requirements_cn}`
      : "",
    job.suitable_people_en || job.suitable_people_cn
      ? `Suitable candidate:\n${job.suitable_people_en || job.suitable_people_cn}`
      : ""
  ]
    .filter(Boolean)
    .join("\n\n");
}

function inferLevel(roleTitle: string) {
  const normalized = roleTitle.toLowerCase();
  if (normalized.includes("senior") || normalized.includes("architect") || roleTitle.includes("高级")) {
    return "Senior / Architect";
  }
  if (normalized.includes("lead") || normalized.includes("manager")) {
    return "Lead / Manager";
  }
  return "Mid-level / Experienced IC";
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
      <div className="rounded-lg border border-line p-3">
        <Clock3 className="text-teal-700" size={18} />
        <p className="mt-2 text-xs text-muted">Time</p>
        <p className="text-sm font-semibold">{duration}m</p>
      </div>
      <div className="rounded-lg border border-line p-3">
        <FileText className="text-teal-700" size={18} />
        <p className="mt-2 text-xs text-muted">CVs</p>
        <p className="text-sm font-semibold">{cvCount}</p>
      </div>
      <div className="rounded-lg border border-line p-3">
        <Sparkles className="text-teal-700" size={18} />
        <p className="mt-2 text-xs text-muted">History</p>
        <p className="text-sm font-semibold">{historyCount}</p>
      </div>
    </div>
  );
}
