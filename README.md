# CarePulse Analytics — Healthcare NLP & Patient Sentiment System

An end-to-end Data Analytics portfolio project demonstrating **ETL, NLP, Sentiment Analysis, PostgreSQL Data Modeling, Python Automation, n8n Workflow Orchestration, and Interactive BI Visualization**.

> **Scope & Ethics Notice:** CarePulse Analytics evaluates *operational patient service-experience feedback* (waiting times, billing clarity, cleanliness, scheduling, staff responsiveness). It is **not** a medical diagnosis or clinical decision-making system.

---

## 1. Problem Statement
Hospitals and outpatient clinics collect large volumes of unstructured patient reviews across portals, surveys, and public listings. Reading every comment manually is slow, causing recurring service bottlenecks—long Emergency waits, surprise billing charges, cancelled appointments, and hygiene issues—to accumulate before leadership notices.

This project automates the entire workflow from raw CSV/API ingestion to PostgreSQL storage, topic/sentiment analytics, executive reporting, and an interactive web dashboard.

---

## 2. Pipeline Architecture

```text
CSV / Future API Webhook
        │
        ▼
[Stage 1] Data Ingestion & Schema Validation ──► raw_patient_reviews (immutable archive)
        │
        ▼
[Stage 2] Cleaning, Normalization & Dedup   ──► pipeline_run_logs (audit dropped/dupes)
        │
        ▼
[Stage 3] Python NLP (Tokens, Bigrams, Trigrams, 9 Healthcare Topics)
        │
        ▼
[Stage 4] Sentiment Scoring (VADER Lexicon / Optional RoBERTa)
        │
        ▼
[Stage 5] Advanced Analytics (KPIs, Trends, Correlation, Top 5 Issues)
        │
        ▼
[Stage 6] PostgreSQL Warehouse (6 Normalized Tables + 2 BI Views, Idempotent Upsert)
        │
        ▼
[Stage 7] Automated Executive Report & Interactive Web Dashboard
```

---

## 3. Repository Structure

```text
carepulse-healthcare-nlp/
├── src/
│   ├── components/          # Dashboard, Review Explorer, n8n Canvas, Pipeline Runner, Report & Deliverables UI
│   ├── data/                # Clearly labeled synthetic benchmark dataset (Kaggle-schema compatible)
│   ├── deliverables/        # Generators for n8n JSON, SQL, Python, CSVs, standalone HTML, README
│   ├── engine/              # Deterministic 7-stage ETL, NLP, sentiment & analytics engine
│   └── types/               # Shared TypeScript interfaces
├── deliverables/
│   ├── carepulse_n8n_workflow.json   # Importable 17-node n8n workflow
│   ├── schema.sql                    # Normalized PostgreSQL DDL + BI views + indexes
│   ├── analysis_queries.sql          # Business SQL queries (CTEs, LAG(), FILTER)
│   ├── docker-compose.yml            # Local PostgreSQL 16 + n8n setup
│   ├── nlp_pipeline.py               # NLTK tokenization, n-grams & 9-topic tagging
│   ├── sentiment_analyzer.py         # Dual-mode VADER (uncalibrated) / RoBERTa (calibrated)
│   ├── requirements.txt              # Open-source Python dependencies
│   ├── raw_patient_reviews.csv       # Raw input benchmark CSV (with test anomalies)
│   └── cleaned_patient_reviews.csv   # Deduplicated, standardized, scored output CSV
├── server.ts                # Express server + optional Gemini structured JSON cross-check API
├── .env.example             # Environment variable template (no secrets committed)
└── package.json
```

---

## 4. Tech Stack
- **Workflow Orchestration:** n8n (17 nodes, schedule/manual/webhook triggers, retry policies, Error Trigger branch)
- **Database:** PostgreSQL 16 (normalized schema, generated columns, indexes, idempotent `ON CONFLICT` upserts, BI views)
- **Python NLP & Data:** `pandas`, `NLTK`, `vaderSentiment`, `scikit-learn`, `psycopg2` (optional `transformers` RoBERTa mode)
- **Interactive Dashboard:** React 19, TypeScript, Vite, Tailwind CSS, Recharts, PapaParse, JSZip
- **Optional Server API:** Express (`server.ts`) supporting optional server-side LLM cross-checks when `GEMINI_API_KEY` is supplied

---

## 5. Data Dictionary (`cleaned_reviews` & `sentiment_results`)

| Column | Type | Description | Null / Defect Handling |
| :--- | :--- | :--- | :--- |
| `review_id` | `VARCHAR(64)` PK | Unique source identifier | Required; missing IDs quarantined |
| `content_hash` | `CHAR(8)` UNIQUE | FNV-1a hash of normalized review text | Prevents duplicate text under new IDs |
| `hospital_name` | `VARCHAR(160)` | Canonical facility name | Trimmed & title-cased |
| `department` | `VARCHAR(100)` | Canonical hospital department | Mapped & standardized |
| `review_date` | `DATE` | ISO-8601 date (`YYYY-MM-DD`) | Parses ISO, `MM/DD/YYYY`, `YYYY/MM/DD`, `Mon D, YYYY` |
| `rating` | `SMALLINT` | Star rating (`1–5`) | Rounded & clamped; blanks stored as `NULL` |
| `original_text` | `TEXT` | Verbatim raw patient review | Never overwritten |
| `cleaned_text` | `TEXT` | HTML/noise-stripped readable review | Empty / `N/A` rows quarantined |
| `sentiment_label` | `VARCHAR(16)` | `Positive`, `Neutral`, or `Negative` | Derived from continuous polarity score |
| `sentiment_score` | `NUMERIC(4,2)` | Polarity score (`-1.00` to `+1.00`) | Negation- & intensifier-adjusted |
| `confidence_score` | `NUMERIC(4,3)` | Calibrated probability (when supported) | Strictly `NULL` for uncalibrated lexicon/LLM |

> **Dataset Transparency:** Because live Kaggle downloads require external credentials, the bundled benchmark dataset (`raw_patient_reviews.csv`) is **synthetically generated** (`is_synthetic = TRUE`) and intentionally includes 10 duplicate rows, 4 empty/`N/A` rows, HTML tags, mixed date formats, and out-of-range ratings to prove ETL cleaning. Replace it with any anonymized public Kaggle healthcare review CSV via the **Pipeline Runner** UI or the n8n `Read Reviews CSV` node.

---

## 6. Quick Start

### A. Run the Interactive Web Dashboard Locally
```bash
npm install
npm run dev
# Opens http://localhost:3000
```

### B. Spin Up PostgreSQL + n8n with Docker
```bash
cd deliverables
cp ../.env.example .env   # Set POSTGRES_PASSWORD and n8n env vars
docker compose up -d
```

### C. Initialize Database Schema & Analytical Queries
```bash
psql -h localhost -U postgres -d carepulse_analytics -f deliverables/schema.sql
psql -h localhost -U postgres -d carepulse_analytics -f deliverables/analysis_queries.sql
```

### D. Install Python NLP Environment
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r deliverables/requirements.txt
python3 -c "import nltk; nltk.download('stopwords'); nltk.download('wordnet')"
```

### E. Import Workflow into n8n
1. Open n8n (`http://localhost:5678`) → **Workflows → Import from File**.
2. Select `deliverables/carepulse_n8n_workflow.json`.
3. Configure credentials in the n8n Credential Vault (`Postgres_CarePulse`, optional `SMTP_Ops_Relay`).
4. Run **Manual Trigger** to execute end to end.

---

## 7. Methodology & Evaluation Notes
- **Top 5 Operational Issues Ranking:** `severity_index = negative_mentions × (negative_mentions / total_mentions)`.
- **Confidence Score Honesty:** Lexicon models (VADER) and raw LLM outputs do **not** emit calibrated class probabilities, so `confidence_score` is stored as `NULL`. Run `sentiment_analyzer.py --model roberta` for calibrated softmax probabilities.
- **Recommended Validation Step (for Real Datasets):** Manually label 50–100 anonymized reviews and record Accuracy, Macro F1-score, and a Confusion Matrix comparing VADER vs. RoBERTa before deploying to production.

---

## 8. Limitations
- Rule/lexicon sentiment models may miss sarcasm or subtle clinical-service phrasing compared to fine-tuned transformers.
- Multi-label topic matching can assign overlapping categories on detailed multi-sentence feedback.
- Star ratings occasionally diverge from written sentiment (audited automatically via `rating_aligned`).

---

## 9. License
Apache-2.0
