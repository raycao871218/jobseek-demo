# Design QA

## Target

The candidate workspace provides separate mobile flows for Job Match, Mock Interview, Resume Check, and Candidate Profile without changing backend APIs.

## Verification

- The interface remains within the mobile app canvas without horizontal overflow.
- App-entry controls and primary bottom actions remain stable while page content scrolls.
- Mock Interview separates role selection, automatic profile preparation, interview settings, interview, feedback generation, and results.
- Selecting a role automatically uses the latest career profile and starts the existing background match analysis.
- Changing the career profile automatically refreshes the background preparation without a manual evaluation step.
- Interview settings expose only interview round and duration.
- Interview depth varies by duration through the existing API fields without changing the API schema.
- The preparation workspace remains mounted while interviewing and viewing results so the selected role, profile, and settings are preserved.
- Result actions provide repeat interview, change interview round, and view interview history paths.
- Resume Check uses the same step count, percentage, and continuous progress-bar pattern as Job Match.
- Resume Check limits the priority section to three actionable issues and keeps detailed evidence collapsed by default.
- Resume Check includes content-completeness checks for limited work-history coverage, broken statements, and conflicting experience duration.
- Career Profile management now separates the existing profile list from a full-screen creation flow for choosing or uploading a resume.
- Chinese and English UI labels render completely; actual role, resume, and interview content may remain in its source language.
- TypeScript compilation and the production build pass.
- ESLint completes with no errors; one pre-existing React Hook dependency warning remains in `ReportScreen.tsx`.
- Browser verification confirmed the separate role-selection page and automatic profile-preparation page.

## Result

final result: passed
