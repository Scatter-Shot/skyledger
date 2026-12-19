# CloudWise — ABES Cloud Service-Model & Cost Advisor

## 1. Project Overview

- **Project Name:** CloudWise
- **Student Name:** `[YOUR FULL NAME]`
- **University Roll Number:** `[YOUR ROLL NUMBER]`
- **Problem Chosen:** Problem 2 — CloudWise (`25VA302` Fundamental Cloud Computing)
- **Summary:** Cloud advisor recommending service/deployment models, monthly costs, and elastic scaling for startups. *(13 words)*

---

## 2. System Parameters

All mandatory Page 1 parameters and fictional ABES Cloud rates live in one central file: **`src/config/cloudConfig.ts`**.

| Parameter | Value | Where Set |
| --- | --- | --- |
| Target utilisation | `70%` (`0.7`) per instance | `src/config/cloudConfig.ts` → `SYSTEM_PARAMETERS.targetUtilisation` |
| Minimum instances | `1`, at every hour | `src/config/cloudConfig.ts` → `SYSTEM_PARAMETERS.minInstances` |
| Scale-up delay | `1 hour` (serves from next hour) | `src/config/cloudConfig.ts` → `SYSTEM_PARAMETERS.scaleUpDelayHours` |
| Billing window | `30 days` (`720 hours`) | `src/config/cloudConfig.ts` → `SYSTEM_PARAMETERS.daysPerMonth` / `hoursPerMonth` |
| Core scaling formula | `max(minInstances, ceil(rps / (capacity × 0.70)))` | `src/lib/engine.ts` → `calculateInstancesNeeded()` |

Changing any parameter in `src/config/cloudConfig.ts` and redeploying updates every chart, recommendation, API response, and PDF export automatically.

---

## 3. Technical Architecture

![CloudWise Architecture Diagram](./docs/architecture.png)

*(Vector source also included at [`docs/architecture.svg`](./docs/architecture.svg).)*

| Layer | Technology / Where It Runs | Service Model | Why Chosen |
| --- | --- | --- | --- |
| **Frontend (UI)** | Next.js App Router + React + Tailwind + Recharts on **Vercel Hobby** | **PaaS** | Zero server patching, automatic HTTPS/CDN, instant git deploys, free tier with zero card. |
| **Backend (API)** | Next.js API Route Handlers (`/api/*`, `/health`) as **Vercel Serverless Functions** | **PaaS (FaaS)** | Scales automatically to zero when idle and bursts concurrently on traffic spikes; stateless design. |
| **Database** | **Neon Free** (or **Supabase Free**) Serverless **PostgreSQL** (`scenarios` table) | **PaaS (DBaaS)** | Managed persistent storage for shareable `/scenario/{id}` links; survives redeploys and restarts. |
| **Object Storage** | Not needed (PDF reports are generated client-side via `jsPDF`) | — | Keeps deployment zero-cost and removes unnecessary cloud storage dependencies. |
| **Optional AI Parser** | **Hugging Face Inference API** (card-free token) with deterministic local NLP fallback | **SaaS / API** | Converts plain-English workload descriptions into structured form values cleanly. |
| **Source Control & CI/CD** | **GitHub** (public repository connected to Vercel) | **SaaS** | Steady commit history, automatic preview/production builds, commit SHA injected into `/health`. |

---

## 4. Proof of Zero Cost

Every service used in CloudWise runs strictly on a **free plan**:

- **Vercel Hobby Plan:** Free tier (100 GB bandwidth, 100 GB-hrs serverless functions, 100,000 invocations/mo; pauses at limit, never billed).
- **Neon Free (or Supabase Free) Postgres:** Free tier (Neon: 1 GB storage, 100 compute-hours, scales to zero after 5 min idle).
- **GitHub Free:** Public repository, zero cost.
- **Hugging Face Free Inference API (optional):** Card-free token only; local rule-based NLP fallback runs at zero cost if no token is set.

**Zero-cost confirmation:** No credit or debit card was entered, and no paid or pay-as-you-go plan was started on any platform.

---

## 5. Scaling to 800 Users

If all 800 students open CloudWise simultaneously:

1. **What stays fast:** Static UI assets (HTML/CSS/JS bundles) are cached and served globally from Vercel's CDN edge network. Calculations for the estimator run directly inside the browser (zero backend load while tweaking sliders or traffic curves).
2. **What fails first:** Simultaneous `POST /api/scenarios` or `GET /scenario/{id}` bursts hit the **PostgreSQL connection pool limit** on Neon/Supabase Free tier (`max_connections` / cold-start latency when waking from scale-to-zero after 5 minutes idle). Secondary risk: `POST /api/parse-workload` hitting Hugging Face free-tier rate limits (gracefully mitigated by our automatic local NLP fallback).
3. **How elasticity handles it:**
   - **Frontend & API tier:** Vercel Serverless Functions auto-scale horizontally per incoming request with no fixed VM bottleneck.
   - **Database tier:** Connection pooling (e.g. Neon PgBouncer pooled connection string) + small serverless `pg.Pool({ max: 5 })` caps open connections cleanly, while adding a short read-cache header on immutable scenario views further cuts DB load.
   - **Zero idle cost:** Both Vercel Functions and Neon compute scale down to zero between bursts.

---

## 6. Setup and API

### Run Locally

```bash
git clone <YOUR_PUBLIC_GITHUB_REPO_URL>
cd cloudwise
npm install
cp .env.example .env.local
# Fill in DATABASE_URL and ROLL_NO in .env.local
npm run dev
```

Open `http://localhost:3000`.

### Environment Variables (from `.env.example`)

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes (for saving/comparing scenarios) | Neon or Supabase Postgres connection string |
| `ROLL_NO` | Yes (for `/health`) | Student university roll number returned by `GET /health` |
| `GIT_COMMIT_SHA` | No | Optional local override (Vercel injects `VERCEL_GIT_COMMIT_SHA` automatically) |
| `HF_API_TOKEN` | No | Optional free Hugging Face token for AI plain-English workload parsing |
| `HF_MODEL_ID` | No | Optional HF model ID (defaults to `mistralai/Mistral-7B-Instruct-v0.3`) |

### Database Schema

`src/lib/db.ts` auto-creates the table on first request. You can also run `db/schema.sql` manually in Neon/Supabase SQL Editor.

### REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Mandatory health check returning `{ "roll_no", "problem": 2, "commit" }` |
| `POST` | `/api/estimate` | Computes recommendation, 30-day costs, elasticity simulation, mixed plan, and break-even data |
| `GET` | `/api/scenarios` | Lists saved scenarios from Postgres (newest first) |
| `POST` | `/api/scenarios` | Validates and saves a scenario to Postgres; returns shareable `/scenario/{id}` |
| `GET` | `/api/scenarios/{id}` | Retrieves a single saved scenario by ID |
| `DELETE` | `/api/scenarios/{id}` | Deletes a saved scenario by ID |
| `POST` | `/api/parse-workload` | Optional AI bonus: parses plain-English text into a structured workload JSON |

#### Example: `POST /api/estimate`

```bash
curl -X POST https://<YOUR-LIVE-URL>/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "CampusBites",
    "users": 1200,
    "trafficCurve": [45,25,15,10,10,14,24,52,85,95,115,220,340,310,160,95,110,150,240,380,360,290,180,90],
    "storageGb": 180,
    "dataOutGb": 400,
    "needsOsControl": false,
    "dataOnCampus": false,
    "preferredVmSize": "auto"
  }'
```

Returns JSON containing `recommendation`, `costComparison` (on-demand IaaS, reserved IaaS, mixed IaaS, PaaS, SaaS, on-premise with `compute`, `storage`, `transfer`, `total`), `vmComparisons`, `elasticity` (24-hour `hourly` schedule, `overProvisioningWastePct`, `moneySavedPerMonth`, `slaBreachHours`), `mixedPlan`, and `breakEven`.

---

## 7. Important Links

- **Live Demo:** `[PENDING DEPLOYMENT URL]`
- **Health Endpoint:** `[PENDING DEPLOYMENT URL]/health`
- **Public GitHub Repository:** `[PENDING GITHUB REPO URL]`
- **Demo Video (2–3 min):** `[PENDING UNLISTED YOUTUBE OR DRIVE URL]`

---

## 8. Declaration

This project is my own individual work created during the 48-hour Cloud Hackathon 2026, and I can explain every file and make a live change during the viva.

- **AI Tools Used & Purpose:** Antigravity AI coding assistant used to accelerate scaffolding, TypeScript calculation engine structure, chart UI components, documentation drafting, and deployment verification. All logic, ABES Cloud rate-card formulas, and decision rules were verified against the problem specification.
