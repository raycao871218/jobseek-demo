import { useEffect, useState } from "react";
import { AlertCircle, Languages } from "lucide-react";
import { useInterviewStore, getStoredSessionId } from "./store";
import { PrepareScreen } from "./components/PrepareScreen";
import { InterviewScreen } from "./components/InterviewScreen";
import { InterviewPreparingScreen } from "./components/InterviewPreparingScreen";
import { ReportScreen } from "./components/ReportScreen";

const languageStorageKey = "gex-app-language";

function getStoredLanguage() {
  return window.localStorage.getItem(languageStorageKey) === "en" ? "en" : "zh";
}

export function App() {
  const { stage, error, loading, restore } = useInterviewStore();
  const [previewLanguage, setPreviewLanguage] = useState<"zh" | "en">(getStoredLanguage);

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

            {stage === "prepare" || stage === "interview" ? (
              <div
                className={stage === "prepare" && !loading ? "h-full" : "hidden h-full"}
                aria-hidden={stage !== "prepare" || loading}
              >
                <PrepareScreen language={previewLanguage} />
              </div>
            ) : null}
            {stage === "prepare" && loading ? (
              <InterviewPreparingScreen language={previewLanguage} />
            ) : null}
            {stage === "interview" ? <InterviewScreen /> : null}
            {stage === "report" ? <ReportScreen /> : null}
          </div>
        </div>
      </div>
    </main>
  );
}
