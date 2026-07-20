# AI Frontend Editing Guide

This document is written for non-technical teammates who use AI to adjust the
interface and interactions of this frontend project.

The goal is to help AI understand what can be changed safely, what needs extra
care, and what should not be changed without an engineer.

## Project Summary

This is a React + Vite + TypeScript H5 frontend for an AI interview workflow.

Main user flow:

1. Prepare the interview in `PrepareScreen`.
2. Upload or select a CV and job description.
3. Generate a candidate profile.
4. Generate job fit analysis.
5. Generate tailored CV / cover letter materials.
6. Start a mock interview.
7. Answer interview questions in `InterviewScreen`.
8. Review the final report in `ReportScreen`.

Core files:

- `src/App.tsx`: app shell, top header, global error display, screen routing.
- `src/components/PrepareScreen.tsx`: preparation workspace, CV/JD/profile/job fit/materials/interview start.
- `src/components/InterviewScreen.tsx`: interview transcript and answer submission.
- `src/components/ReportScreen.tsx`: final report, score summaries, feedback form.
- `src/store.ts`: global interview state, session restore/reset, start/answer logic.
- `src/api.ts`: backend API calls.
- `src/types.ts`: TypeScript data contracts shared by UI, store, and API.
- `src/styles.css`: global CSS.
- `tailwind.config.js`: Tailwind design tokens.

## What AI Can Safely Change

AI can usually modify these things safely:

- Text labels, helper copy, placeholders, empty states, and button text.
- Layout spacing, responsive grids, panel ordering, and section grouping.
- Visual polish using existing Tailwind classes.
- Icons from `lucide-react`.
- Form field arrangement when the submitted data stays the same.
- Showing, hiding, or reordering existing data already returned by the backend.
- Adding simple UI-only state such as tabs, expand/collapse, local filters, or local sorting.
- Adding defensive empty states for missing or partial data.
- Improving loading, disabled, and error states.

Good example requests:

```text
In the preparation page, move Candidate Profile above Job Fit on mobile only.
Keep the desktop layout similar.
```

```text
In the final report page, make Risks more visually prominent, but do not change
the scoring logic or API response shape.
```

```text
Add a collapsible section for tailored cover letter preview. Use the existing
ApplicationMaterial data and do not create a new backend endpoint.
```

## What AI Should Treat Carefully

These changes are possible, but AI should inspect related files before editing:

- Adding a new API call in `src/api.ts`.
- Adding or changing fields in `src/types.ts`.
- Changing the payload passed to `start()` in `PrepareScreen`.
- Changing session restore/reset behavior in `src/store.ts`.
- Changing localStorage keys:
  - `ai-interview-user-id`
  - `ai-interview-session-id`
- Changing interview stages:
  - `general`
  - `hr`
  - `team_leader`
  - `cxo`
  - `boss`
- Changing application material options:
  - language: `en`, `zh`
  - style: `ats_friendly`, `impact_driven`, `concise`

For these requests, ask AI to explain the affected files before applying changes.

## What AI Should Not Change Without an Engineer

Do not ask AI to change these unless an engineer is involved:

- Backend endpoint paths or response formats.
- Authentication, permissions, user identity rules, or data ownership.
- The meaning of scores, pass probability, or interview decisions.
- Stored session format.
- Type names or API field names that mirror the backend.
- Build tooling such as Vite, TypeScript, ESLint, PostCSS, and Tailwind config,
  unless the task is specifically about tooling.
- Package dependencies, unless the task cannot be done with existing dependencies.
- Docker or deployment files without a deployment-specific request.

Risky example requests:

```text
Change the pass probability calculation in the frontend.
```

```text
Rename job_fit_evaluation_id to fitId everywhere.
```

```text
Replace Zustand with another state library.
```

## Current Screens And Capabilities

### App Shell

File: `src/App.tsx`

Responsibilities:

- Shows the sticky header.
- Restores an existing interview session from localStorage.
- Displays global error messages.
- Routes between `prepare`, `interview`, and `report` screens.
- Allows resetting the current interview outside the preparation screen.

Safe changes:

- Header text.
- Header icon.
- Error banner style.
- Background and spacing.
- Reset button placement.

Avoid changing:

- The `restore()` effect unless session behavior needs to change.
- The stage routing logic unless adding a new screen.

### Prepare Screen

File: `src/components/PrepareScreen.tsx`

Responsibilities:

- User ID input and local persistence.
- Saved CV list.
- CV upload, paste, and save.
- Job list, JD editing, JD upload, and new job creation.
- Candidate profile generation and completion questions.
- Job fit generation and history selection.
- Tailored CV / cover letter generation.
- Interview stage and target duration selection.
- Starting the mock interview.

Safe changes:

- Section order and visual grouping.
- Labels, placeholders, and helper copy.
- Card styling and spacing.
- Showing more or fewer history items.
- Adding local expand/collapse behavior.
- Adding local filters for histories.

Avoid changing:

- Required checks before generating profile, job fit, materials, or interview.
- Payload fields sent to backend APIs.
- The default interview constraints unless product requirements change:
  - target duration range: 30 to 45 minutes
  - `max_questions`: 7
  - `max_followups`: 2

### Interview Screen

File: `src/components/InterviewScreen.tsx`

Responsibilities:

- Shows interview progress.
- Shows the current question and objective.
- Shows the transcript.
- Accepts candidate answers.
- Submits answers to the backend.
- Moves to final report when the backend marks the session completed.

Safe changes:

- Transcript bubble styling.
- Question card layout.
- Progress indicator style.
- Placeholder and button text.
- Loading message.

Avoid changing:

- `answer(value)` call behavior.
- How candidate turns are added.
- How completion is detected.

### Report Screen

File: `src/components/ReportScreen.tsx`

Responsibilities:

- Shows final decision.
- Shows overall score and pass probability.
- Shows competency summaries.
- Shows strengths and risks.
- Shows per-question evaluations.
- Submits optional report feedback.
- Starts another interview by resetting state.

Safe changes:

- Report layout.
- Expand/collapse presentation.
- Score visual treatment.
- Feedback form wording.
- Empty states.

Avoid changing:

- Score thresholds without product approval.
- Meaning of decision labels.
- Feedback payload shape.

## Existing API Functions

File: `src/api.ts`

All frontend API calls go through `request<T>()`. The base URL comes from:

```text
VITE_API_BASE_URL
```

If it is empty, requests are relative to the current host.

Available functions:

- `createInterview(payload)`
- `listRecruitmentJobs()`
- `createRecruitmentJob(payload)`
- `listUserCvs(userId)`
- `createUserCv(userId, payload)`
- `getCandidateProfile(userId)`
- `generateCandidateProfileFromCv(userId, cvId)`
- `recordCandidateProfileCompletionAnswers(userId, answers)`
- `createJobFitEvaluation(userId, payload)`
- `listJobFitEvaluations(userId)`
- `createApplicationMaterial(userId, payload)`
- `listApplicationMaterials(userId)`
- `listUserInterviews(userId)`
- `submitAnswer(sessionId, answer)`
- `getInterview(sessionId)`
- `submitReportFeedback(sessionId, payload)`

When asking AI to add a feature, first check whether one of these functions
already returns the needed data. Prefer using existing functions over creating a
new backend contract.

## Data Boundaries

Important data contracts live in `src/types.ts`.

AI may read these types to understand what fields exist, but should not rename
or remove fields without backend changes.

Commonly used UI data:

- `RecruitmentJob`: selected job and job description content.
- `CandidateCV`: saved CVs.
- `CandidateProfile`: long-lived candidate profile.
- `JobFitEvaluation`: score, verdict, gaps, coverage, and interview focus areas.
- `ApplicationMaterial`: tailored CV, cover letter, quality review, and missing info.
- `InterviewBlueprint`: generated interview plan.
- `InterviewQuestion`: current interview question.
- `FinalReport`: final scoring and feedback.

## Design Rules

Use the existing visual language:

- Framework: Tailwind CSS.
- Icons: `lucide-react`.
- Border radius: mostly `rounded-lg`.
- Primary color: teal, usually `teal-700`.
- Neutral surfaces: white cards on `slate-50`.
- Border color token: `border-line`.
- Muted text token: `text-muted`.
- Body text: slate/ink colors.

Preferred UI patterns:

- Buttons with icons for clear actions.
- Selects for fixed choices.
- Sliders for numeric values such as duration or rating.
- Textareas for CV, JD, answers, and comments.
- `details` / `summary` for simple expandable report sections.
- Disabled states when required input is missing.

Avoid introducing a completely new color theme or a new component library.

## AI Request Template

Use this template when asking AI to modify the frontend:

```text
Project: interview-h5 React/Vite frontend.

Goal:
[Describe the UI or interaction change in plain language.]

Where:
[Name the screen: PrepareScreen, InterviewScreen, ReportScreen, or App shell.]

Constraints:
- Use existing Tailwind/lucide style.
- Do not change backend API paths or response field names.
- Do not change scoring logic.
- Keep mobile and desktop usable.

Expected behavior:
[Describe what the user clicks, types, sees, and what should happen.]

Verification:
Run npm run build.
```

## Good Requests For Non-Technical Editing

```text
Make the Candidate Profile panel easier to scan. Show headline, summary, and
skills first. Put completion questions behind an expandable area.
```

```text
On InterviewScreen, make the current question stand out more and keep the answer
box visible near the bottom.
```

```text
On ReportScreen, add a compact summary at the top with decision, score,
strength count, and risk count. Use existing finalReport fields only.
```

```text
On PrepareScreen, add tabs for CV/JD, Job Fit, Materials, and Mock Interview.
Do not change API calls. Keep the same data and actions.
```

## Bad Requests To Avoid

```text
Make it more professional.
```

This is too vague. Say which screen and what should feel better.

```text
Change the backend data format to be simpler.
```

This is not a frontend-only change.

```text
Use any package you think is good.
```

This may add unnecessary dependencies. Ask AI to use the current stack first.

```text
Change the score if the UI looks too negative.
```

Scores must come from product/backend logic, not visual preference.

## Before AI Edits Code

Ask AI to do these checks:

1. Read the affected screen file.
2. Read `src/types.ts` if using backend data.
3. Read `src/api.ts` if changing data loading or submission.
4. Read `src/store.ts` if changing interview start, answer, restore, or reset.
5. Explain whether the change is UI-only or API-affecting.

## After AI Edits Code

Run:

```bash
npm run build
```

Optional:

```bash
npm run lint
```

If a local preview is needed:

```bash
npm run dev
```

Then open the printed local URL.

## Quick Safety Checklist

Before accepting an AI-generated change, confirm:

- The app still builds.
- No backend endpoint path was changed accidentally.
- TypeScript types still match backend data.
- Buttons are disabled when required inputs are missing.
- Loading and error states still appear.
- Mobile layout is usable at narrow widths.
- Existing user data in localStorage is not renamed unless intentional.
- The interview can still start, submit an answer, and reach the report.

