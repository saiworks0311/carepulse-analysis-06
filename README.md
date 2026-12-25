# CarePulse — Healthcare Patient Feedback Analytics & NLP Pipeline

![React](https://img.shields.io/badge/React%2019-TypeScript%20%7C%20Vite-61DAFB?style=flat-square&logoColor=black)
![Python](https://img.shields.io/badge/Python-NLTK%20%7C%20VADER-3776AB?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square)
![n8n](https://img.shields.io/badge/n8n-17--Node%20Workflow-EA4B71?style=flat-square)

> **Scope Notice:** This project analyzes **operational service-experience feedback only** (wait times, appointment management, billing, staff responsiveness, infrastructure). It does **not** perform clinical diagnosis or medical decision-making. All bundled patient reviews are **synthetically generated** (`is_synthetic = TRUE`) to match a Kaggle-compatible healthcare review schema.

## 2. Project Overview

CarePulse is a full-stack healthcare service-experience analytics platform and automation suite. It combines:
1. An interactive React 19 + TypeScript web dashboard with a deterministic 7-stage in-browser ETL/NLP engine, review explorer, workflow canvas viewer, and deliverables hub.
2. An optional Express backend (`server.ts`) providing server-side structured LLM cross-checks (`/api/analyze-review`, `/api/generate-report`) when `GEMINI_API_KEY` is configured.
3. Production-style standalone deliverables under `deliverables/`: Python NLP/sentiment scripts, PostgreSQL 16 schema and analytical SQL queries, a Docker Compose stack, a 17-node importable n8n workflow, CSV datasets, and a standalone HTML dashboard.

Hospital operations teams, patient-experience managers, and analytics recruiters can inspect how raw multi-source feedback is cleaned, hashed, scored for sentiment, tagged across operational topics, loaded idempotently into PostgreSQL, and summarized into an executive report.

## 3. Business Problem

Patient feedback arrives continuously across surveys, web forms, and public review sites. Manual reading delays detection of recurring operational issues—such as Emergency wait times, appointment cancellations, or billing friction—until service complaints escalate. Teams need an automated, auditable pipeline that separates data quality defects from real operational trends and prioritizes issues by both frequency and negativity.

## 4. Project Objectives

- Validate, normalize, deduplicate (via FNV-1a text hash), and audit incoming patient reviews without overwriting raw text.
- Classify reviews into operational service topics using NLTK tokenization, bigrams, trigrams, and healthcare keyword matching.
- Score sentiment honestly using VADER lexicon scoring (with `confidence_score = NULL` because lexicon scores are uncalibrated) and support optional RoBERTa transformer scoring.
- Persist structured records idempotently in PostgreSQL 16 across 6 normalized tables and 2 BI views.
- Orchestrate automated ingestion, analysis, database loading, error handling, and email alerting via n8n.
- Expose an interactive dashboard for exploring reviews, testing custom CSV uploads, and inspecting generated reports.

## 5. Dataset Information

| File | Location | Verified Dimensions | Description |
| --- | --- | --- | --- |
| `raw_patient_reviews.csv` | `deliverables/` | 167 rows, 8 cols | Synthetic benchmark input (`Review_ID`, `Patient_Review`, `Hospital_Name`, `Department`, `Review_Date`, `Rating`, `Location`, `Data_Source`), intentionally seeded with 10 duplicates, 4 empty/`N/A` rows, HTML tags, mixed date formats, and out-of-range ratings |
| `cleaned_patient_reviews.csv` | `deliverables/` | 153 rows, 18 cols | Deduplicated, standardized, sentiment-scored output (`Content_Hash`, `Review_Month`, `Sentiment_Label`, `Sentiment_Score`, `Confidence_Score`, `Sentiment_Model`, `Topics`, `Top_Bigrams`, `Original_Review`, `Cleaned_Review`, `Is_Synthetic`, `Data_Source`) |

- **Date Coverage (Verified):** `2026-01-02` to `2026-12-27` (`152` rated rows + `1` blank rating stored as `NULL`).
- **Source & Transparency:** Synthetic benchmark dataset created for pipeline demonstration because live Kaggle downloads require external credentials; users can replace it with anonymized CSVs in the UI or n8n workflow.
- **Limitations:** Synthetic text does not reflect the full nuance, sarcasm, or domain complexity of real patient narratives.

## 6. Technology Stack

| Category | Tools | Purpose |
| --- | --- | --- |
| Programming | TypeScript, Python 3 | React UI/Express server, in-browser pipeline engine, standalone NLP scripts |
| Database | PostgreSQL 16 (`psycopg2-binary`) | 6 normalized tables (`pipeline_run_logs`, `raw_patient_reviews`, `cleaned_reviews`, `sentiment_results`, `review_topics_keywords`, `aggregated_metrics`) + 2 BI views |
| Data Processing | `pandas`, `PapaParse`, custom TS engine | Validation, FNV-1a content hashing, deduplication, date/rating standardization |
| Analytics | `NLTK`, `vaderSentiment`, `scikit-learn`, SQL CTEs (`LAG`, `FILTER`) | Tokenization, n-grams, 9-topic tagging, sentiment scoring, severity ranking |
| Visualization | React 19, Tailwind CSS, Recharts, `standalone_dashboard.html` | Interactive overview, review explorer, pipeline runner, report & deliverables UI |
| Automation / AI | n8n (17 nodes), Docker Compose, optional `@google/genai` | Automated workflow orchestration, error branching, email alerts, optional Gemini cross-checks |

## 7. Project Workflow / Methodology

1. **Ingestion & Validation**: Read CSV/webhook payload and archive verbatim records into `raw_patient_reviews`.
2. **Cleaning & Deduplication**: Strip HTML/noise, standardize department names and ISO dates, clamp ratings to `1–5` (blanks -> `NULL`), quarantine empty/`N/A` rows, compute FNV-1a `content_hash`, and log runs to `pipeline_run_logs`.
3. **NLP Topic Extraction (`deliverables/nlp_pipeline.py`)**: Tokenize cleaned reviews, extract bigrams/trigrams, and apply multi-label tagging across 9 operational healthcare topics.
4. **Sentiment Scoring (`deliverables/sentiment_analyzer.py`)**: Score polarity (`-1.00` to `+1.00`) via VADER by default (`confidence_score = NULL`), or optional `--model roberta` mode for calibrated probabilities.
5. **Analytics & Ranking (`deliverables/analysis_queries.sql`)**: Compute department sentiment, trend deltas, and top 5 operational issues using `severity_index = negative_mentions * (negative_mentions / total_mentions)`.
6. **PostgreSQL Warehouse (`deliverables/schema.sql`)**: Upsert into 6 normalized tables with `ON CONFLICT` idempotency and expose `vw_department_sentiment` and `vw_top_operational_issues`.
7. **Reporting & Orchestration (`carepulse_n8n_workflow.json`, React UI)**: Generate `deliverables/analytical_report.md`, display interactive charts, and execute automated schedule/manual/webhook triggers in n8n (with `errorTrigger` and `emailSend` nodes).

```mermaid
flowchart LR
    A[CSV / Webhook<br/>167 Raw Rows] --> B[Clean & Dedup<br/>153 Valid Rows]
    B --> C[Python NLP<br/>9 Topics & N-Grams]
    C --> D[Sentiment Scoring<br/>VADER / Opt. RoBERTa]
    D --> E[PostgreSQL 16<br/>6 Tables + 2 Views]
    E --> F[n8n 17-Node Flow<br/>Alerts & Report]
    E --> G[React Dashboard<br/>& Express API]
```

## 8. Data Analysis and Technical Implementation

- **Express Backend (`server.ts`):** Exposes `POST /api/analyze-review` and `POST /api/generate-report` (plus SPA fallback `GET *`) for optional Gemini structured JSON cross-checks when `GEMINI_API_KEY` is provided.
- **PostgreSQL Schema (`deliverables/schema.sql`):** Six normalized tables (`pipeline_run_logs`, `raw_patient_reviews`, `cleaned_reviews`, `sentiment_results`, `review_topics_keywords`, `aggregated_metrics`) plus two reporting views (`vw_department_sentiment`, `vw_top_operational_issues`).
- **n8n Workflow (`deliverables/carepulse_n8n_workflow.json`):** Contains **17 verified nodes** spanning `manualTrigger`, `scheduleTrigger`, `webhook`, `readWriteFile`, `extractFromFile`, `executeCommand`, `code`, `if`, `postgres`, `emailSend`, and `errorTrigger`.
- **Frontend Modules (`src/components/`):** `OverviewDashboard.tsx`, `ReviewExplorer.tsx`, `PipelineRunnerView.tsx`, `WorkflowView.tsx`, `ReportView.tsx`, and `DeliverablesHub.tsx` (with ZIP export via `JSZip`).

## 9. Key Findings and Insights

Metrics below are verified from `deliverables/cleaned_patient_reviews.csv` and `deliverables/analytical_report.md` (**synthetic benchmark data only**):

| Metric | Verified Value |
| --- | ---: |
| Raw / Cleaned Reviews | 167 / 153 (14 duplicates or invalid rows removed) |
| Sentiment Split | 84 Positive (54.9%) · 16 Neutral (10.5%) · 53 Negative (34.6%) |
| Average Rating (152 rated) | 3.38 / 5 (1 blank stored as `NULL`) |
| Net Satisfaction Index | +20.3 points |

### Department Breakdown (Verified)

| Department | Reviews | Positive % | Negative % | Avg Rating |
| --- | ---: | ---: | ---: | ---: |
| Orthopedics | 31 | 54.8% | 32.3% | 3.52 / 5 |
| Cardiology | 29 | 48.3% | 41.4% | 3.07 / 5 |
| Outpatient Clinic | 29 | 58.6% | 27.6% | 3.21 / 5 |
| Emergency | 22 | 50.0% | 50.0% | 2.82 / 5 |
| Oncology | 19 | 52.6% | 21.1% | 3.95 / 5 |
| Pediatrics | 15 | 73.3% | 26.7% | — |
| Maternity | 8 | 50.0% | 50.0% | — |

- Top operational issues flagged by `analytical_report.md`: **Appointment Management** (`27` negative / `73` mentions, `37%` negative, Severity Index `10.0`), **Waiting Time** (`21` / `45`, `46.7%` negative, Severity Index `9.8`), and **Infrastructure** (`19` / `48`, `39.6%` negative, Severity Index `7.5`).

## 10. Dashboard / Application Preview

No static dashboard screenshots (`.png` / `.jpg`) are committed in this repository. To preview the application:
- Run the React dashboard locally (`npm run dev` -> `http://localhost:3000`).
- Or open `deliverables/standalone_dashboard.html` directly in a web browser.

### Data-Grounded Visual Summary

> *Visual summary generated directly from this repository's verified source files.*

![CarePulse Synthetic Sentiment Overview](docs/images/carepulse_sentiment_overview.svg)

### Key Deliverables & Quick Links

| Deliverable | File |
| --- | --- |
| Standalone HTML Dashboard | [`deliverables/standalone_dashboard.html`](deliverables/standalone_dashboard.html) |
| Automated Analytical Report | [`deliverables/analytical_report.md`](deliverables/analytical_report.md) |
| 17-Node n8n Workflow | [`deliverables/carepulse_n8n_workflow.json`](deliverables/carepulse_n8n_workflow.json) |
| PostgreSQL 16 Schema & Queries | [`deliverables/schema.sql`](deliverables/schema.sql) · [`deliverables/analysis_queries.sql`](deliverables/analysis_queries.sql) |
| Python NLP & Sentiment Scripts | [`deliverables/nlp_pipeline.py`](deliverables/nlp_pipeline.py) · [`deliverables/sentiment_analyzer.py`](deliverables/sentiment_analyzer.py) |
| Docker Stack | [`deliverables/docker-compose.yml`](deliverables/docker-compose.yml) |

## 11. Business Recommendations / Practical Applications

Because the bundled dataset is synthetic, findings demonstrate pipeline capabilities rather than real hospital performance. Applied to anonymized real-world feedback, this workflow supports:
1. Prioritizing service-recovery reviews in departments showing high negative rates (e.g., scheduling and Emergency wait-time bottlenecks).
2. Automating recurring complaint digests to operations managers via n8n email alerts.
3. Validating lexicon sentiment against a manually labeled 50–100 review sample (Macro F1 and confusion matrix) before adopting automated alerting in production.

## 12. Project Structure

```text
carepulse-analysis-06/
├── deliverables/
│   ├── analysis_queries.sql
│   ├── analytical_report.md
│   ├── carepulse_n8n_workflow.json
│   ├── cleaned_patient_reviews.csv
│   ├── docker-compose.yml
│   ├── nlp_pipeline.py
│   ├── raw_patient_reviews.csv
│   ├── requirements.txt
│   ├── schema.sql
│   ├── sentiment_analyzer.py
│   └── standalone_dashboard.html
├── public/
│   └── favicon.ico
├── src/
│   ├── components/                 # 6 interactive UI views
│   ├── data/rawDataset.ts
│   ├── deliverables/               # Artifact & n8n JSON generators
│   ├── engine/pipeline.ts          # 7-stage deterministic ETL/NLP engine
│   ├── types/analytics.ts
│   ├── utils/download.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── index.html
├── metadata.json
├── package.json
├── server.ts
├── tsconfig.json
└── vite.config.ts
```

## 13. How to Run the Project

### Prerequisites
- Node.js (for React/Vite/Express dashboard)
- Docker & Docker Compose (optional, for PostgreSQL 16 + n8n)
- Python 3.x (optional, for standalone NLP scripts)

### A. Interactive Web Dashboard
```bash
npm install
npm run dev
# Opens http://localhost:3000
```
Copy `.env.example` to `.env` if you want to enable optional server-side Gemini cross-checks (`GEMINI_API_KEY`).

### B. PostgreSQL + n8n Stack (Docker)
```bash
cd deliverables
cp ../.env.example .env    # Set POSTGRES_PASSWORD, N8N_ADMIN_PASSWORD, email vars
docker compose up -d
```

### C. Database Schema & Queries
```bash
psql -h localhost -U postgres -d carepulse_analytics -f deliverables/schema.sql
psql -h localhost -U postgres -d carepulse_analytics -f deliverables/analysis_queries.sql
```

### D. Python NLP Environment
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r deliverables/requirements.txt
python3 -c "import nltk; nltk.download('stopwords'); nltk.download('wordnet')"
```
To run optional RoBERTa mode, install the commented `transformers` and `torch` lines in `deliverables/requirements.txt`.

### E. Import n8n Workflow
1. Open n8n (`http://localhost:5678`) -> **Workflows -> Import from File**.
2. Select `deliverables/carepulse_n8n_workflow.json`.
3. Configure credentials in the n8n vault (`Postgres_CarePulse`, optional `SMTP_Ops_Relay`) and execute **Manual Trigger**.

## 14. Challenges and Key Design Decisions

- **Honest confidence scoring:** Because VADER lexicon scores are not calibrated class probabilities, `confidence_score` is explicitly stored as `NULL` rather than fabricating confidence percentages.
- **Immutable raw archive + content hashing:** Keeping `original_text` untouched and deduplicating via FNV-1a `content_hash` prevents duplicate text inserted under new IDs while keeping audits reversible.
- **Graceful offline mode:** The React dashboard runs deterministically without requiring `GEMINI_API_KEY`, PostgreSQL, or Docker.

## 15. Limitations and Future Improvements

### Current Limitations
- No static UI screenshots are committed for GitHub preview.
- Bundled dataset is synthetic; real-world performance requires validation on labeled anonymized reviews.
- `package.json` still uses generic `"name": "react-example"`, and the existing README tree referenced folder name `carepulse-healthcare-nlp/` rather than `carepulse-analysis-06/`.
- Lexicon scoring can miss sarcasm or subtle service-quality context; multi-label keyword tagging can overlap on long reviews.
- Running `npm start` (`node server.ts`) requires Node.js native TypeScript execution support (or running via `tsx`).

### Future Improvements
- Add screenshots of the Overview, Review Explorer, and n8n workflow views to `docs/images/`.
- Rename `package.json` package name to `carepulse-analytics` and update start script or build step for broader Node.js compatibility.
- Benchmark VADER against RoBERTa on a manually labeled evaluation set (Accuracy, Macro F1, Confusion Matrix).

## 16. Skills Demonstrated

- Full-stack analytics app engineering (React 19, TypeScript, Express, Recharts, Vite)
- End-to-end ETL validation, content hashing, and PostgreSQL 16 schema/view design
- Healthcare service-experience NLP (NLTK, n-grams, topic tagging, VADER / optional RoBERTa)
- Workflow orchestration and error-handling automation with n8n and Docker Compose
- Analytical rigor, scope disclaimers, and optional LLM API integration

## 17. Author

**Sai Divyashree.B**  
GitHub: [https://github.com/saiworks0311](https://github.com/saiworks0311)
