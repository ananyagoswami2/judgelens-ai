# JudgeLens AI

**Better Problems. Fairer Contests.**

An integrated competitive programming problem quality-assurance platform that combines a **deterministic TypeScript validation engine** with **Google Gemini semantic analysis** to audit problem statements, constraints, samples, complexity, editorials, difficulty calibration, and adversarial test coverage prior to contest publication.

## Key Features

- **Hybrid Validation Architecture**: Strictly separates `programmatically_verified` deterministic checks from `ai_inferred` semantic findings.
- **Deterministic Validation Engine**:
  - **Complexity Analyzer**: Evaluates `O(1)` through `O(n!)` growth against a configurable heuristic operation budget, accounting for multiple test cases and aggregate constraints.
  - **BigInt Numeric Safety Analyzer**: Detects 32-bit and 64-bit integer overflow risks from constraint bounds and inspects C++/Java code for 32-bit accumulator patterns.
  - **Reference Sample Verification**: Built-in deterministic evaluators for 7 problem families (`array_sum`, `array_min_max`, `max_subarray_sum`, `two_sum_existence`, `binary_search`, `gcd`, `koko_eating_bananas`) without ever executing arbitrary user code.
  - **Quality Scoring & Publication Gate**: Two deterministic scoring categories, coverage across eight categories and a separate publication verdict.
- **AI Semantic Auditing (Gemini + Zod)**: Statement clarity, difficulty calibration, editorial proof-gap detection, edge-case identification, unintended solution-path detection, and adversarial test recommendations.
- **Fix & Re-Audit Workspace**: Approve individual corrections into a revised draft (never silently overwriting the original), re-run the audit, and compare before-and-after scores.
- **Demo Mode & Local History**: 3 preloaded demo problems work even without a `GEMINI_API_KEY`; recent audits and drafts are persisted in browser `localStorage` with JSON, Markdown, and Print/PDF export.

## Tech Stack

- **Framework**: Next.js (App Router), TypeScript, Tailwind CSS
- **Charts & UI**: Recharts, Lucide React
- **Validation & AI**: Zod, Gemini REST API (server-side fetch)
- **Testing**: Vitest

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables (optional for Demo/Deterministic Mode, required for Live AI semantic analysis):
   ```bash
   cp .env.example .env.local
   ```
   Set `GEMINI_API_KEY` and `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`) in `.env.local`.

3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Testing & Verification

Run unit tests:
```bash
npm run test
```

Run linting and production build:
```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Deployment (Vercel)

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com).
3. Add environment variables in Vercel Project Settings:
   - `GEMINI_API_KEY` (Server-side secret)
   - `GEMINI_MODEL` (e.g., `gemini-3.5-flash-lite`)
4. Deploy. `GET /api/health` will confirm `aiConfigured: true` once configured.

## Known Limitations

- Complexity operation counts are heuristic asymptotic estimates, not measured judge execution times.
- Arbitrary user-submitted reference solutions are never executed on the server; deterministic sample verification is limited to the 7 supported problem families.
- Audit history and drafts are stored locally in the user's browser `localStorage`.

## Release checks

Use Node 24 and npm. From the project root, after tests and build succeed, run

```sh
npx vercel login
npx vercel link
npx vercel env add GEMINI_API_KEY production
npx vercel env add GEMINI_MODEL production
npx vercel deploy --prod
```

Skip both env commands for deterministic-only deployment. Enter secrets at the prompt. Select a model available to your account. Health indicates configuration only. Smoke-test the deployed demo, inspect a mismatch and export JSON. With demo unchecked, verify a real audit reports live AI before advertising AI availability.

Demo presets enable deterministic-only mode. Uncheck the box to send the submission including code to Gemini when configured. Browser storage persists drafts and reports on shared machines. The 512 KiB route limit is enforced while reading. Rate limits are per process and depend on trusted proxy headers. Configure platform rate limits and provider quotas before public traffic.

Only fully computed sample sets and assessed complexity contribute to the numeric score (weights 15 and 20). For each category subtract 45, 25, 12 or 5 points from 100 per critical, high, medium or low deterministic issue, flooring at zero. Round the weighted mean over assessed numeric categories. Zero coverage yields zero. AI assessments can affect coverage and trigger review. They cannot change numeric points or independently block publication. Missing evidence is unassessed. Sum bounds apply to array sum, maximum subarray and unspecified families. Static code patterns are heuristic. Evaluators use decimal integers up to 128 characters per token.

## Coding and audit workspace

Use /audit to edit the problem, solution and sample cases together. The /playground shortcut opens the same workspace with an array-sum example when there is no saved draft. The Limits tab holds constraints and numeric bounds. Analysis holds complexity, editorial and test information. Run Audit reviews the selected language and all samples. It never executes code. Use Demo mode to skip Gemini. Drafts are saved locally. Choose the correct language before running. Run Code uses the selected case. Submit Code requires expected outputs for all visible cases. Accepted only refers to those examples. Comparisons normalize line endings and ignore trailing whitespace. Java uses Main.

Execution sends source and standard input to the public Judge0 CE sandbox. Treat submissions as public, never submit confidential data. Expected outputs are compared on our server. No source is executed by Next.js. Each case uses a fresh external submission with networking disabled, 3 CPU seconds, 8 wall seconds, 256 MiB memory and a 64 KiB file limit. Timing and memory come from Judge0. Network failures or queue delays produce an inconclusive result. The shared endpoint may be rate limited. For sustained traffic arrange a dedicated Judge0 service and apply platform rate limits. The built-in per-IP and concurrency guards are process-local.

Run npm run test for offline tests. To run the optional eight real sandbox tests in PowerShell use
```powershell
$env:RUN_LIVE_JUDGE='1'
npm run test -- tests/runner-live.test.ts
Remove-Item Env:RUN_LIVE_JUDGE
```

## Publication verdicts

Completed audits have a separate publication verdict, independent of score and coverage thresholds.

- **Blocked** indicates a verified critical sample mismatch or contradictory bounds.
- **Needs Improvement** flags failed assessments, serious risks or unresolved findings on a fully assessed report. AI concerns and heuristic time estimates can require review.
- **Partially Verified** means checks are missing, including when only deterministic checks ran. Minor advice can still appear alongside this verdict.
- **Passed** requires all eight category checks and no outstanding findings.

Only Passed sets the legacy publicationReady field to true. The dashboard, history and exports use publicationStatus. Saved reports are reclassified from their stored evidence when opened.
