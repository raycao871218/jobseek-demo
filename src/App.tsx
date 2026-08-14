import { useEffect, useState } from "react";
import {
  AlertCircle,
  BriefcaseBusiness,
  CirclePlay,
  FileCheck2,
  KeyRound,
  Languages,
  PanelsTopLeft,
  UserRound,
  UsersRound
} from "lucide-react";
import { useInterviewStore, getStoredSessionId } from "./store";
import { PrepareScreen } from "./components/PrepareScreen";
import { InterviewScreen } from "./components/InterviewScreen";
import { InterviewPreparingScreen } from "./components/InterviewPreparingScreen";
import { FeedbackPreparingScreen } from "./components/FeedbackPreparingScreen";
import { ReportScreen } from "./components/ReportScreen";

const languageStorageKey = "gex-app-language";
const audienceStorageKey = "gex-app-audience";
const userStorageKey = "ai-interview-user-id";

function getStoredLanguage() {
  return window.localStorage.getItem(languageStorageKey) === "en" ? "en" : "zh";
}

function getStoredAudience() {
  return window.localStorage.getItem(audienceStorageKey) === "employer"
    ? "employer"
    : "candidate";
}

function getStoredUserId() {
  const storedUserId = window.localStorage.getItem(userStorageKey)?.trim();
  if (storedUserId) {
    return storedUserId;
  }

  const generatedUserId = `guest-${crypto.randomUUID()}`;
  window.localStorage.setItem(userStorageKey, generatedUserId);
  return generatedUserId;
}

export function App() {
  const { stage, error, loading, restore, revealReport } = useInterviewStore();
  const [previewLanguage, setPreviewLanguage] = useState<"zh" | "en">(getStoredLanguage);
  const [previewAudience, setPreviewAudience] = useState<"candidate" | "employer">(
    getStoredAudience
  );
  const [previewSection, setPreviewSection] = useState<"workspace" | "profile">("workspace");
  const [previewWorkspaceTab, setPreviewWorkspaceTab] = useState<
    "jobs" | "interview" | "resume"
  >("jobs");
  const [previewNavigationKey, setPreviewNavigationKey] = useState(0);
  const [previewUserId, setPreviewUserId] = useState(getStoredUserId);

  const openPreviewEntry = (
    section: "workspace" | "profile",
    workspaceTab?: "jobs" | "interview" | "resume"
  ) => {
    setPreviewSection(section);
    if (workspaceTab) setPreviewWorkspaceTab(workspaceTab);
    setPreviewNavigationKey((current) => current + 1);
  };

  useEffect(() => {
    const sessionId = getStoredSessionId();
    if (sessionId) {
      void restore(sessionId);
    }
  }, [restore]);

  useEffect(() => {
    window.localStorage.setItem(languageStorageKey, previewLanguage);
    document.documentElement.lang = previewLanguage === "en" ? "en" : "zh-CN";
  }, [previewLanguage]);

  useEffect(() => {
    window.localStorage.setItem(audienceStorageKey, previewAudience);
    if (previewAudience === "employer") {
      setPreviewSection("workspace");
    }
  }, [previewAudience]);

  useEffect(() => {
    const nextUserId = previewUserId.trim();
    if (nextUserId) {
      window.localStorage.setItem(userStorageKey, nextUserId);
    }
  }, [previewUserId]);

  return (
    <main className="app-stage text-ink">
      <aside className="preview-language-control" aria-label="页面语言">
        <div className="preview-language-heading">
          <Languages size={17} strokeWidth={1.9} />
          <span>{previewLanguage === "en" ? "Language" : "页面语言"}</span>
        </div>
        <div className="preview-language-options">
          <button
            type="button"
            aria-pressed={previewLanguage === "zh"}
            onClick={() => setPreviewLanguage("zh")}
            className={previewLanguage === "zh" ? "is-active" : ""}
          >
            中文
          </button>
          <button
            type="button"
            aria-pressed={previewLanguage === "en"}
            onClick={() => setPreviewLanguage("en")}
            className={previewLanguage === "en" ? "is-active" : ""}
          >
            EN
          </button>
        </div>
      </aside>

      <aside className="preview-role-control" aria-label="使用身份">
        <div className="preview-language-heading">
          <UsersRound size={17} strokeWidth={1.9} />
          <span>{previewLanguage === "en" ? "Workspace" : "使用身份"}</span>
        </div>
        <div className="preview-language-options preview-role-options">
          <button
            type="button"
            aria-pressed={previewAudience === "candidate"}
            onClick={() => setPreviewAudience("candidate")}
            className={previewAudience === "candidate" ? "is-active" : ""}
          >
            {previewLanguage === "en" ? "Candidate" : "求职者"}
          </button>
          <button
            type="button"
            aria-pressed={previewAudience === "employer"}
            onClick={() => setPreviewAudience("employer")}
            className={previewAudience === "employer" ? "is-active" : ""}
          >
            {previewLanguage === "en" ? "Employer" : "企业主"}
          </button>
        </div>
      </aside>

      <aside className="preview-section-control" aria-label={previewLanguage === "en" ? "App entry" : "APP 入口"}>
        <div className="preview-language-heading">
          <PanelsTopLeft size={17} strokeWidth={1.9} />
          <span>{previewLanguage === "en" ? "App entry" : "APP 入口"}</span>
        </div>
        <div
          className={`preview-language-options preview-section-options ${
            previewAudience === "employer" ? "is-single" : ""
          }`}
        >
          {previewAudience === "candidate" ? (
            <>
            <button
              type="button"
              aria-pressed={previewSection === "workspace" && previewWorkspaceTab === "jobs"}
              onClick={() => openPreviewEntry("workspace", "jobs")}
              className={
                previewSection === "workspace" && previewWorkspaceTab === "jobs"
                  ? "is-active"
                  : ""
              }
            >
              <BriefcaseBusiness size={14} />
              {previewLanguage === "en" ? "Role match" : "岗位匹配"}
            </button>
            <button
              type="button"
              aria-pressed={previewSection === "workspace" && previewWorkspaceTab === "interview"}
              onClick={() => openPreviewEntry("workspace", "interview")}
              className={
                previewSection === "workspace" && previewWorkspaceTab === "interview"
                  ? "is-active"
                  : ""
              }
            >
              <CirclePlay size={14} />
              {previewLanguage === "en" ? "Interview" : "模拟面试"}
            </button>
            <button
              type="button"
              aria-pressed={previewSection === "workspace" && previewWorkspaceTab === "resume"}
              onClick={() => openPreviewEntry("workspace", "resume")}
              className={
                previewSection === "workspace" && previewWorkspaceTab === "resume"
                  ? "is-active"
                  : ""
              }
            >
              <FileCheck2 size={14} />
              {previewLanguage === "en" ? "Resume check" : "简历检查"}
            </button>
            <button
              type="button"
              aria-pressed={previewSection === "profile"}
              onClick={() => openPreviewEntry("profile")}
              className={previewSection === "profile" ? "is-active" : ""}
            >
              <UserRound size={14} />
              {previewLanguage === "en" ? "Profile" : "个人档案"}
            </button>
            </>
          ) : (
            <button
              type="button"
              aria-pressed={previewSection === "workspace"}
              onClick={() => openPreviewEntry("workspace")}
              className={previewSection === "workspace" ? "is-active" : ""}
            >
              <PanelsTopLeft size={14} />
              {previewLanguage === "en" ? "AI tools" : "AI 功能"}
            </button>
          )}
        </div>
      </aside>

      <aside className="preview-user-control" aria-label="用户 ID">
        <label className="preview-user-heading" htmlFor="preview-user-id">
          <KeyRound size={17} strokeWidth={1.9} />
          <span>{previewLanguage === "en" ? "User ID" : "用户 ID"}</span>
        </label>
        <input
          id="preview-user-id"
          type="text"
          value={previewUserId}
          onChange={(event) => setPreviewUserId(event.target.value)}
          placeholder={previewLanguage === "en" ? "Enter a test user ID" : "输入测试用户 ID"}
          autoComplete="off"
          spellCheck={false}
        />
      </aside>

      <div className="app-canvas-preview">
        <div className="app-canvas">
          <div className="device-scroll-area relative h-full min-h-0 w-full overflow-x-hidden bg-transparent">
            {error ? (
              <div className="mx-4 mt-4 flex gap-3 rounded-2xl border border-red-200/70 bg-white/90 p-3 text-sm text-red-700 shadow-soft">
                <AlertCircle className="mt-0.5 shrink-0" size={16} />
                <p>
                  {error ||
                    (previewLanguage === "en"
                      ? "The action could not be completed. Check your connection and try again."
                      : "操作没有完成，请检查网络后重试。")}
                </p>
              </div>
            ) : null}

            <div
              className={stage === "prepare" && !loading ? "h-full" : "hidden h-full"}
              aria-hidden={stage !== "prepare" || loading}
            >
              <PrepareScreen
                language={previewLanguage}
                audience={previewAudience}
                externalSection={previewSection}
                externalWorkspaceTab={previewWorkspaceTab}
                externalNavigationKey={previewNavigationKey}
                externalUserId={previewUserId}
                onExternalSectionChange={setPreviewSection}
                onExternalWorkspaceTabChange={setPreviewWorkspaceTab}
                onExternalUserIdChange={setPreviewUserId}
              />
            </div>
            {stage === "prepare" && loading ? (
              <InterviewPreparingScreen language={previewLanguage} />
            ) : null}
            {stage === "interview" ? <InterviewScreen /> : null}
            {stage === "report-generating" ? (
              <FeedbackPreparingScreen
                language={previewLanguage}
                onComplete={revealReport}
              />
            ) : null}
            {stage === "report" ? <ReportScreen /> : null}
          </div>
        </div>
      </div>
    </main>
  );
}
