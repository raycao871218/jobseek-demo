import type { Decision } from "./types";

export function formatSeconds(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

export function percentage(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function decisionLabel(decision: Decision) {
  const labels: Record<Decision, string> = {
    strong_pass: "Strong Pass",
    pass: "Pass",
    borderline: "Borderline",
    no_pass: "No Pass"
  };
  return labels[decision];
}

export function scoreTone(score: number) {
  if (score >= 8) return "text-sm font-semibold text-teal-700";
  if (score >= 6) return "text-sm font-semibold text-amber-700";
  return "text-sm font-semibold text-red-700";
}

