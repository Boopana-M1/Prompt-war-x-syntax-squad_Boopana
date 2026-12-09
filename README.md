# Agent Trio – AI Event Planner

**Live Demo:** [https://agent-trio-f2vtg3ntuq-el.a.run.app/](https://agent-trio-f2vtg3ntuq-el.a.run.app/)

**Agent Trio** is a free-tier-friendly Next.js (App Router) web application deployed on Google Cloud Run where three specialized Gemini AI agents collaborate under a deterministic, plain-code orchestrator to turn an event request into a checked, ready-to-use schedule, INR budget breakdown, and preparation checklist.

## Architecture

All Gemini calls run **exclusively on the server** inside `POST /api/plan`. The frontend only renders streamed Server-Sent Events (SSE) and contains zero agent logic.

```
User Form ──▶ POST /api/plan (SSE) ──▶ Plain-Code Orchestrator
                                          │
          ┌───────────────────────────────┴───────────────────────────────┐
          ▼                               ▼                               ▼
     Mastermind                       Workhorse                   Devil's Advocate
 (Breaks request into          (Completes schedule,           (Audits budget, timing,
  3 structured tasks)           budget & checklist)            & event-type risks)
                                          ▲                               │
                                          └──── Selective fixes (max 2) ──┘
```

1. **Mastermind** ([lib/agents/mastermind.ts](lib/agents/mastermind.ts)) decomposes `{ eventType, date, budget, guests }` into exactly three structured tasks (`schedule`, `budget`, `checklist`).
2. **Workhorse** ([lib/agents/workhorse.ts](lib/agents/workhorse.ts)) executes each task sequentially with strict Zod validation (24h `HH:MM` schedule, INR budget categories summing exactly to total, and grouped prioritized checklist).
3. **Devil's Advocate** ([lib/agents/devilsAdvocate.ts](lib/agents/devilsAdvocate.ts)) audits the combined draft for overspending, unrealistic per-guest food/logistics shares, overlapping or unbuffered timings, and missing event-type essentials.
4. **Orchestrator** ([lib/orchestrator.ts](lib/orchestrator.ts)) routes **only flagged tasks** back to Workhorse on rejection and caps revisions at **2 rounds** (marking remaining advisories as `approvedWithWarnings: true` if still unapproved after round 2).
5. **Rate-limit resilience** ([lib/gemini.ts](lib/gemini.ts)) retries 429/5xx responses up to 4 attempts with exponential backoff + jitter, emits real `agent_retry` SSE events, and nudges once on malformed JSON.

## Getting a Free Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/apikey).
2. Sign in with your Google account and click **Create API key**.
3. Copy the generated key (never commit it to git or expose it in client code).

## Running Locally

1. Install dependencies:

```bash
npm install
```

2. Create `.env.local` from `.env.example` and add your key:

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_google_ai_studio_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

3. Start the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000).

### Useful Scripts

- `npm run typecheck` — Run TypeScript compiler checks (`tsc --noEmit`).
- `npm test` — Run unit tests for schemas, Gemini retry/nudge logic, orchestrator loop, and UI state reducer.
- `npm run build` — Build the production Next.js bundle.
- `npx tsx scripts/verify-pipeline.ts` — Stream raw SSE events from a running local `/api/plan` server.

## Deployment (Google Cloud Run)

This app is deployed on **Google Cloud Run** at [https://agent-trio-f2vtg3ntuq-el.a.run.app/](https://agent-trio-f2vtg3ntuq-el.a.run.app/) with zero database or paid services:
- `app/api/plan/route.ts` runs on the Node.js runtime (`maxDuration = 60`) and streams SSE responses (`text/event-stream`).

To deploy your own instance to Google Cloud Run:
1. Push this repository to GitHub (or build from source with `gcloud run deploy`).
2. Configure the service environment variables in Cloud Run:
   - `GEMINI_API_KEY` — your Google AI Studio key
   - `GEMINI_MODEL` — e.g. `gemini-3.5-flash-lite`
3. Deploy the Next.js app (`npm run build` && `npm run start` on the container `PORT`).
