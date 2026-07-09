import { useEffect } from "react";
import { AlertCircle, ClipboardList, MessageSquareText, RotateCcw } from "lucide-react";
import { useInterviewStore, getStoredSessionId } from "./store";
import { PrepareScreen } from "./components/PrepareScreen";
import { InterviewScreen } from "./components/InterviewScreen";
import { ReportScreen } from "./components/ReportScreen";

export function App() {
  const { stage, error, loading, restore, reset } = useInterviewStore();

  useEffect(() => {
    const sessionId = getStoredSessionId();
    if (sessionId) {
      void restore(sessionId);
    }
  }, [restore]);

  return (
    <main className="min-h-screen bg-slate-100 text-ink">
      <div className="mx-auto min-h-screen w-full max-w-[430px] bg-white shadow-soft">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 px-5 py-4 backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-teal-700 text-white">
                {stage === "prepare" ? <ClipboardList size={19} /> : <MessageSquareText size={19} />}
              </div>
              <div>
                <p className="text-sm font-semibold leading-5">AI Interview</p>
                <p className="text-xs text-muted">English interview assistant</p>
              </div>
            </div>
            {stage !== "prepare" ? (
              <button
                type="button"
                onClick={reset}
                className="grid h-9 w-9 place-items-center rounded-lg border border-line text-slate-600"
                aria-label="Reset interview"
              >
                <RotateCcw size={17} />
              </button>
            ) : null}
          </div>
        </header>

        {error ? (
          <div className="mx-5 mt-4 flex gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 shrink-0" size={16} />
            <p>{error}</p>
          </div>
        ) : null}

        {loading && stage === "prepare" ? (
          <div className="px-5 py-10 text-sm text-muted">Preparing your interview...</div>
        ) : null}

        {stage === "prepare" ? <PrepareScreen /> : null}
        {stage === "interview" ? <InterviewScreen /> : null}
        {stage === "report" ? <ReportScreen /> : null}
      </div>
    </main>
  );
}

