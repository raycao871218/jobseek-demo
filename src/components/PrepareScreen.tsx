import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Clipboard,
  FileText,
  Gauge,
  History,
  CirclePlay,
  Languages,
  Plus,
  Save,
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
  const [jdDraft, setJdDraft] = useState("");
  const [jdFilename, setJdFilename] = useState<string | null>(null);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [newJobTitle, setNewJobTitle] = useState("");
  const [newJobDescription, setNewJobDescription] = useState("");
  const [creatingJob, setCreatingJob] = useState(false);
  const [createJobError, setCreateJobError] = useState<string | null>(null);
  const [cvs, setCvs] = useState<CandidateCV[]>([]);
  const [selectedCvId, setSelectedCvId] = useState("");
  const [cvTitle, setCvTitle] = useState("My CV");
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
  const defaultJobDescription = useMemo(() => buildJobDescription(selectedJob), [selectedJob]);
  const jobDescription = jdDraft.trim() || defaultJobDescription;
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
    ])
      .then(([cvResult, historyResult, profileResult, fitResult, applicationResult]) => {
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
          setCvError(cvResult.reason instanceof Error ? cvResult.reason.message : "CV 加载失败");
        }
        if (historyResult.status === "fulfilled") {
          setHistory(historyResult.value.sessions);
          setHistoryError(null);
        } else {
          setHistoryError(
            historyResult.reason instanceof Error ? historyResult.reason.message : "历史面试加载失败"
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

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    const content = await file.text();
    setCvFilename(file.name);
    setCvTitle(file.name.replace(/\.[^.]+$/, "") || "Uploaded CV");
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
    const jobDescription = newJobDescription.trim();
    if (!title || jobDescription.length < 20) return;
    setCreatingJob(true);
    setCreateJobError(null);
    try {
      const data = await createRecruitmentJob({
        title,
        job_description: jobDescription
      });
      setJobs((current) => [data.job, ...current.filter((job) => job.id !== data.job.id)]);
      setSelectedJobId(data.job.id);
      setJdDraft(buildJobDescription(data.job));
      setJdFilename(null);
      setNewJobTitle("");
      setNewJobDescription("");
      setCreatingJob(false);
    } catch (error) {
      setCreatingJob(false);
      setCreateJobError(error instanceof Error ? error.message : "岗位创建失败");
    }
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

  async function generateProfile() {
    if (!trimmedUserId || !selectedCv) return;
    setGeneratingProfile(true);
    setProfileError(null);
    try {
      const data = await generateCandidateProfileFromCv(trimmedUserId, selectedCv.id);
      setProfile(data.profile);
      setGeneratingProfile(false);
    } catch (error) {
      setGeneratingProfile(false);
      setProfileError(error instanceof Error ? error.message : "画像生成失败");
    }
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
      setProfileError(error instanceof Error ? error.message : "补录失败");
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
      setFitError(error instanceof Error ? error.message : "岗位匹配失败");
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

  return (
    <section className="safe-bottom bg-slate-50 px-6 py-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-sm font-medium text-teal-700">
              <BriefcaseBusiness size={17} />
              Interview preparation workspace
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">
              面试工作台
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              按顺序完成用户画像、CV/JD、岗位匹配和模拟面试。每个板块都使用更宽的桌面空间，方便对照检查。
            </p>
          </div>
          <InfoGrid duration={duration} cvCount={cvs.length} historyCount={history.length} />
        </div>

        <section className="grid gap-4 lg:grid-cols-[minmax(280px,340px)_1fr]">
          <div className="rounded-lg border border-line bg-white p-4">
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
          </div>

          <div className="rounded-lg border border-line bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              <History size={16} />
              历史面试
            </div>
            {history.length > 0 ? (
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {history.slice(0, 3).map((session) => (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => void restore(session.id)}
                    className="min-h-20 rounded-lg border border-line px-3 py-2 text-left hover:border-teal-700"
                  >
                    <span className="block text-sm font-semibold">{session.blueprint.role_title}</span>
                    <span className="mt-1 block text-xs text-muted">
                      {session.status} · {formatDate(session.created_at)}
                    </span>
                  </button>
                ))}
              </div>
            ) : historyError && trimmedUserId ? (
              <p className="mt-2 text-xs leading-5 text-amber-700">历史面试加载失败：{historyError}</p>
            ) : (
              <p className="mt-2 text-sm text-muted">当前用户暂无历史面试。</p>
            )}
          </div>
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(380px,0.9fr)]">
          <div className="space-y-6">
            <section className="rounded-lg border border-line bg-white p-5">
              <SectionTitle
                icon={<FileText size={18} />}
                title="CV / JD"
                description="上传或选择 CV，并选择本次模拟面试使用的岗位描述。"
              />

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <div className="space-y-4">
                  <label className="block">
                    <span className="text-sm font-medium">已保存 CV</span>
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
                  </label>

                  {selectedCv ? (
                    <div className="h-72 overflow-auto rounded-lg border border-line bg-slate-50 px-3 py-3 text-sm leading-6 text-slate-700">
                      {selectedCv.content}
                    </div>
                  ) : (
                    <div className="grid h-72 place-items-center rounded-lg border border-dashed border-line bg-slate-50 text-sm text-muted">
                      先保存或选择一份 CV。
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="rounded-lg border border-line p-4">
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
                      rows={8}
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
                </div>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-[320px_1fr]">
                <div className="space-y-4">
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

                  <div className="rounded-lg border border-line p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Plus size={16} />
                      创建新岗位
                    </div>
                    <input
                      value={newJobTitle}
                      onChange={(event) => setNewJobTitle(event.target.value)}
                      placeholder="岗位名称"
                      className="mt-3 w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-teal-700"
                    />
                    <textarea
                      value={newJobDescription}
                      onChange={(event) => setNewJobDescription(event.target.value)}
                      rows={7}
                      placeholder="粘贴完整 JD / 岗位描述"
                      className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm leading-5 outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      disabled={creatingJob || !newJobTitle.trim() || newJobDescription.trim().length < 20}
                      onClick={() => void createJobFromForm()}
                      className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 text-sm font-semibold text-white disabled:bg-slate-300"
                    >
                      <Plus size={15} />
                      {creatingJob ? "创建中..." : "创建岗位"}
                    </button>
                    {createJobError ? (
                      <p className="mt-2 text-xs leading-5 text-amber-700">{createJobError}</p>
                    ) : null}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">JD / 岗位描述</span>
                    <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-xs font-medium text-slate-600">
                      <Upload size={14} />
                      Upload JD
                      <input
                        type="file"
                        accept=".txt,.md,.markdown,text/plain,text/markdown"
                        className="hidden"
                        onChange={(event) => void handleJdUpload(event.target.files?.[0])}
                      />
                    </label>
                  </div>
                  <textarea
                    value={jdDraft}
                    onChange={(event) => setJdDraft(event.target.value)}
                    rows={9}
                    placeholder="选择岗位后会自动填入 JD，也可以粘贴或上传自定义 JD。"
                    className="mt-2 h-52 w-full rounded-lg border border-line bg-slate-50 px-3 py-3 text-sm leading-6 outline-none focus:border-teal-700"
                  />
                  {jdFilename ? (
                    <p className="mt-2 text-xs text-muted">Loaded from {jdFilename}</p>
                  ) : null}
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-line bg-white p-5">
              <SectionTitle
                icon={<Target size={18} />}
                title="Job Fit"
                description="用用户画像和当前 JD 生成岗位匹配、缺口和面试重点。"
              />
              <div className="mt-5">
                <FitEvaluationPanel
                  evaluation={fitEvaluation}
                  history={fitHistory}
                  profile={profile}
                  selectedCv={selectedCv}
                  generating={generatingFit}
                  error={fitError}
                  onGenerate={() => void generateFitEvaluation()}
                  onSelect={(evaluation) => setFitEvaluation(evaluation)}
                />
              </div>
            </section>

            <section className="rounded-lg border border-line bg-white p-5">
              <SectionTitle
                icon={<Clipboard size={18} />}
                title="Tailored CV / Cover Letter"
                description="基于长期用户画像、当前 JD 和岗位匹配结果，生成可编辑的投递材料。"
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
                  onLanguageChange={setMaterialLanguage}
                  onStyleChange={setMaterialStyle}
                  onGenerate={() => void generateApplicationMaterial()}
                  onSelect={(material) => setApplicationMaterial(material)}
                />
              </div>
            </section>
          </div>

          <aside className="space-y-6 xl:sticky xl:top-24">
            <section className="rounded-lg border border-line bg-white p-5">
              <SectionTitle
                icon={<BrainCircuit size={18} />}
                title="Candidate Profile"
                description="从 CV 维护长期画像，补齐岗位匹配和面试准备需要的信息。"
              />
              <div className="mt-5">
                <ProfilePanel
                  profile={profile}
                  selectedCv={selectedCv}
                  generating={generatingProfile}
                  savingCompletion={savingCompletion}
                  error={profileError}
                  completionDrafts={completionDrafts}
                  onGenerate={() => void generateProfile()}
                  onDraftChange={(questionId, value) =>
                    setCompletionDrafts((current) => ({ ...current, [questionId]: value }))
                  }
                  onSubmitCompletion={() => void submitCompletionAnswers()}
                />
              </div>
            </section>

            <section className="rounded-lg border border-line bg-white p-5">
              <SectionTitle
                icon={<UsersRound size={18} />}
                title="Mock Interview"
                description="选择面试阶段、时长，然后用当前 CV/JD 和匹配策略开始模拟面试。"
              />

              <div className="mt-5 space-y-5">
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
                        <span className="mt-1 block text-xs leading-4 text-muted">
                          {option.description}
                        </span>
                      </button>
                    ))}
                  </div>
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

                <div className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-muted">
                  {fitEvaluation
                    ? "将使用当前岗位匹配评估中的 interview focus areas 生成面试蓝图。"
                    : "未生成岗位匹配时，也可以直接使用 CV 和 JD 开始面试。"}
                </div>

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
                      min_duration_minutes: 30,
                      max_duration_minutes: 45,
                      max_questions: 7,
                      max_followups: 2
                    })
                  }
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <CirclePlay size={17} />
                  {loading
                    ? "Generating blueprint..."
                    : fitEvaluation
                      ? "Start Interview with Fit Strategy"
                      : "Start Interview"}
                </button>
              </div>
            </section>
          </aside>
        </div>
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
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-700">
        {icon}
      </div>
      <div>
        <h2 className="text-base font-semibold text-slate-950">{title}</h2>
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
  const pendingQuestions = profile?.completion_questions.filter((question) => !question.answered) || [];
  const hasDraftAnswers = pendingQuestions.some((question) => completionDrafts[question.id]?.trim());

  return (
    <div>
      {profile ? (
        <div className="mb-3 flex justify-end">
          <span className="shrink-0 rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">
            {Math.round(profile.completeness_score * 100)}% complete
          </span>
        </div>
      ) : null}

      <button
        type="button"
        disabled={!selectedCv || generating}
        onClick={onGenerate}
        className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-teal-700 px-3 text-sm font-semibold text-teal-800 disabled:border-slate-300 disabled:text-slate-400"
      >
        <Sparkles size={16} />
        {generating ? "Generating profile..." : profile ? "Refresh Profile from CV" : "Generate Profile from CV"}
      </button>

      {profile ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold">{profile.headline || "Candidate"}</p>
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
                补录问题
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
                      className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm leading-5 outline-none focus:border-teal-700"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={savingCompletion || !hasDraftAnswers}
                onClick={onSubmitCompletion}
                className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 text-sm font-semibold text-white disabled:bg-slate-300"
              >
                <Save size={15} />
                {savingCompletion ? "Saving answers..." : "Save Completion Answers"}
              </button>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-teal-700">
              <CheckCircle2 size={15} />
              当前没有待补录问题。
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
          className="mt-3 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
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
        className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-teal-700 px-3 text-sm font-semibold text-teal-800 disabled:border-slate-300 disabled:text-slate-400"
      >
        <Gauge size={16} />
        {generating ? "Evaluating fit..." : evaluation ? "Re-evaluate Current Job" : "Generate Job Fit"}
      </button>

      {evaluation ? (
        <div className="mt-3 space-y-3">
          <div className="rounded-lg bg-slate-50 p-3">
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
              <Metric label="Role" value={evaluation.technical_score} />
              <Metric label="Seniority" value={evaluation.experience_score} />
              <Metric label="Context" value={evaluation.domain_score} />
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
              <p className="text-xs font-semibold text-amber-700">Gaps to probe</p>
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
      <div className="grid gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
        <label className="block">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Languages size={15} />
            语言
          </span>
          <select
            value={language}
            onChange={(event) => onLanguageChange(event.target.value as ApplicationMaterialLanguage)}
            className="mt-2 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
          >
            <option value="en">English</option>
            <option value="zh">中文</option>
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium">风格</span>
          <select
            value={style}
            onChange={(event) => onStyleChange(event.target.value as ApplicationMaterialStyle)}
            className="mt-2 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
          >
            <option value="ats_friendly">ATS-friendly</option>
            <option value="impact_driven">Impact-driven</option>
            <option value="concise">Concise</option>
          </select>
        </label>

        <button
          type="button"
          disabled={!profile || !selectedCv || generating}
          onClick={onGenerate}
          className="flex h-10 items-center justify-center gap-2 rounded-lg border border-teal-700 px-4 text-sm font-semibold text-teal-800 disabled:border-slate-300 disabled:text-slate-400"
        >
          <Sparkles size={16} />
          {generating ? "Generating..." : material ? "Regenerate" : "Generate Materials"}
        </button>
      </div>

      <div className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-muted">
        {fitEvaluation
          ? "会使用当前 Job Fit 的匹配项、gap 和面试重点来调整 CV 与 Cover Letter。"
          : "未生成 Job Fit 时，会仅基于用户画像和 JD 生成，建议先做岗位匹配。"}
      </div>

      {history.length > 0 ? (
        <select
          value={material?.id || ""}
          onChange={(event) => {
            const next = history.find((item) => item.id === event.target.value);
            if (next) onSelect(next);
          }}
          className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal-700"
        >
          {history.map((item) => (
            <option key={item.id} value={item.id}>
              {item.role_title} · {item.language} · {formatDate(item.created_at)}
            </option>
          ))}
        </select>
      ) : null}

      {material ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-white p-3">
            <p className="text-xs font-semibold text-teal-700">Positioning</p>
            {material.application_headline ? (
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {material.application_headline}
              </p>
            ) : null}
            <p className="mt-1 text-sm leading-6 text-slate-700">{material.positioning_summary}</p>
          </div>

          {material.quality_check ? <QualityReview material={material} /> : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <MaterialPreview title="Tailored CV" content={material.tailored_cv} />
            <MaterialPreview title="Cover Letter" content={material.cover_letter} />
          </div>

          {material.missing_info_questions.length ? (
            <div>
              <p className="text-xs font-semibold text-amber-700">还可以补充的信息</p>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {material.missing_info_questions.slice(0, 4).map((question) => (
                  <div key={`${question.field}-${question.question}`} className="rounded-lg border border-line p-3">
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
    <div className="grid gap-3 rounded-lg border border-line bg-slate-50 p-3 lg:grid-cols-[240px_1fr]">
      <div>
        <p className="text-xs font-semibold text-teal-700">Quality review</p>
        <p className={`mt-2 inline-flex rounded-md px-2 py-1 text-xs font-semibold ${qualityTone(check.verdict)}`}>
          {check.verdict.replace(/_/g, " ")}
        </p>
        {check.missing_high_value_details.length ? (
          <ul className="mt-3 space-y-1 text-xs leading-5 text-muted">
            {check.missing_high_value_details.slice(0, 2).map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-slate-700">Keyword coverage</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {check.keyword_coverage.slice(0, 10).map((item) => (
              <span key={`${item.keyword}-${item.status}`} className={`rounded-md px-2 py-1 text-xs ${keywordTone(item.status)}`}>
                {item.keyword} · {item.status.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-700">Reviewer notes</p>
          <div className="mt-2 space-y-1.5">
            {findings.slice(0, 3).map((finding) => (
              <div key={`${finding.area}-${finding.finding}`} className="rounded-md bg-white px-2 py-1.5">
                <p className="text-xs font-semibold text-slate-800">
                  {finding.area} · {finding.severity}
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
  if (verdict === "ready") return "bg-teal-100 text-teal-800";
  if (verdict === "too_thin" || verdict === "risky") return "bg-red-100 text-red-800";
  return "bg-amber-100 text-amber-800";
}

function keywordTone(status: string) {
  if (status === "covered") return "bg-teal-100 text-teal-800";
  if (status === "synonym_only") return "bg-blue-100 text-blue-800";
  if (status === "missing_have_it") return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-800";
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
          Copy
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
    <div className="grid gap-3 lg:grid-cols-2">
      <ScoreBreakdownList title="Score gains" tone="positive" items={positives} />
      <ScoreBreakdownList title="Score deductions" tone="negative" items={negatives} />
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
  const titleClass = tone === "positive" ? "text-teal-700" : "text-amber-700";
  const deltaClass = tone === "positive" ? "bg-teal-100 text-teal-800" : "bg-amber-100 text-amber-800";
  return (
    <div>
      <p className={`text-xs font-semibold ${titleClass}`}>{title}</p>
      {items.length ? (
        <div className="mt-2 space-y-2">
          {items.map((item) => (
            <div key={`${item.impact}-${item.dimension}-${item.label}`} className="rounded-lg border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">{item.label}</p>
                  <p className="mt-0.5 text-[11px] uppercase text-muted">
                    {dimensionLabel(item.dimension)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${deltaClass}`}>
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
          No major {tone === "positive" ? "gains" : "deductions"} identified.
        </p>
      )}
    </div>
  );
}

function RequirementCoveragePanel({ items }: { items: RequirementCoverageItem[] }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-700">Requirement coverage</p>
      <div className="mt-2 space-y-2">
        {items.slice(0, 8).map((item) => (
          <div key={`${item.requirement}-${item.status}`} className="rounded-lg border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-800">{item.requirement}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{item.note}</p>
              </div>
              <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${coverageTone(item.status)}`}>
                {coverageLabel(item.status)}
              </span>
            </div>
            {item.action ? <p className="mt-1 text-xs leading-5 text-slate-600">{item.action}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function coverageLabel(status: RequirementCoverageItem["status"]) {
  const labels: Record<RequirementCoverageItem["status"], string> = {
    covered: "covered",
    synonym_only: "synonym",
    missing_have_it: "add wording",
    true_gap: "gap",
    covered_by_senior_evidence: "senior covers",
    not_applicable: "ignored"
  };
  return labels[status];
}

function coverageTone(status: RequirementCoverageItem["status"]) {
  if (status === "covered" || status === "covered_by_senior_evidence") {
    return "bg-teal-100 text-teal-800";
  }
  if (status === "synonym_only" || status === "missing_have_it") {
    return "bg-blue-100 text-blue-800";
  }
  if (status === "true_gap") return "bg-amber-100 text-amber-800";
  return "bg-slate-100 text-slate-700";
}

function dimensionLabel(dimension: string) {
  const labels: Record<string, string> = {
    role_capability: "Role capability",
    seniority: "Seniority",
    context: "Context",
    communication: "Communication",
    career_alignment: "Career alignment",
    calibration: "Calibration"
  };
  return labels[dimension] || dimension.replace(/_/g, " ");
}

function FocusList({ items }: { items: InterviewFocusArea[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-teal-700">Interview focus</p>
      <div className="mt-2 space-y-2">
        {items.slice(0, 3).map((item) => (
          <div key={item.name} className="rounded-lg border border-line p-3">
            <p className="text-xs font-semibold">
              {item.name} · {item.priority}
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
    strong_fit: "Strong Fit",
    good_fit: "Good Fit",
    moderate_fit: "Moderate Fit",
    weak_fit: "Weak Fit",
    poor_fit: "Poor Fit"
  };
  return labels[verdict];
}

function fitScoreTone(score: number) {
  if (score >= 80) return "text-2xl font-semibold text-teal-700";
  if (score >= 60) return "text-2xl font-semibold text-amber-700";
  return "text-2xl font-semibold text-red-700";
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
