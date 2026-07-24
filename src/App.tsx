import { useEffect } from "react";
import { AlertCircle } from "lucide-react";
import { useInterviewStore, getStoredSessionId } from "./store";
import { PrepareScreen } from "./components/PrepareScreen";
import { InterviewScreen } from "./components/InterviewScreen";
import { ReportScreen } from "./components/ReportScreen";

export function App() {
  const { stage, error, loading, restore } = useInterviewStore();

  useEffect(() => {
    const sessionId = getStoredSessionId();
    if (sessionId) {
      void restore(sessionId);
    }
  }, [restore]);

  return (
    <main className="app-stage text-ink">
      <div className="device-preview">
        <div className="device-frame">
          <div className="device-speaker" aria-hidden="true">
            <span className="device-camera" />
          </div>
          <div className="device-screen">
            <div className="device-scroll-area relative min-h-[100dvh] w-full overflow-x-hidden bg-transparent">
              {error ? (
                <div className="mx-4 mt-4 flex gap-3 rounded-2xl border border-red-200/70 bg-white/90 p-3 text-sm text-red-700 shadow-soft">
                  <AlertCircle className="mt-0.5 shrink-0" size={16} />
                  <p>操作没有完成，请检查网络后重试。</p>
                </div>
              ) : null}

              {loading && stage === "prepare" ? (
                <div className="px-4 py-8 text-sm text-muted">
                  正在准备本次模拟面试...
                </div>
              ) : null}

              {stage === "prepare" ? <PrepareScreen /> : null}
              {stage === "interview" ? <InterviewScreen /> : null}
              {stage === "report" ? <ReportScreen /> : null}
            </div>
          </div>
          <div className="device-home-indicator" aria-hidden="true" />
        </div>
      </div>
    </main>
  );
}
