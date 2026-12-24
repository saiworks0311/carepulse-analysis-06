import Papa from 'papaparse';
import type { CleanedReview, DeliverableFile, PipelineRunResult, RawReview } from '../types/analytics';
import { buildImportableN8nJson } from './n8nWorkflow';

export const POSTGRES_SCHEMA_SQL = `-- ============================================================================
-- CarePulse Healthcare NLP & Patient Sentiment Analytics
-- PostgreSQL Database Schema (Normalized Star/Snowflake-ready Warehouse)
-- Scope: Operational service-experience feedback only (NOT clinical diagnosis)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Pipeline Audit & Execution Log Table
CREATE TABLE IF NOT EXISTS pipeline_run_logs (
    log_id          BIGSERIAL PRIMARY KEY,
    run_id          VARCHAR(64) NOT NULL,
    review_id       VARCHAR(64),
    stage           VARCHAR(64) NOT NULL,
    status          VARCHAR(32) NOT NULL CHECK (status IN ('STARTED','COMPLETED','WARNING','DROPPED','ERROR')),
    message         TEXT NOT NULL,
    records_in      INTEGER,
    records_out     INTEGER,
    duration_ms     INTEGER,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Raw Patient Reviews (Immutable Source-of-Truth Archive)
-- Never overwrite original raw rows; enforce uniqueness on review_id.
CREATE TABLE IF NOT EXISTS raw_patient_reviews (
    review_id       VARCHAR(64) PRIMARY KEY,
    raw_payload     JSONB NOT NULL,
    hospital_name   TEXT,
    department      TEXT,
    location        TEXT,
    review_date_raw TEXT,
    rating_raw      TEXT,
    data_source     VARCHAR(64) NOT NULL DEFAULT 'Synthetic Benchmark',
    is_synthetic    BOOLEAN NOT NULL DEFAULT TRUE,
    run_id          VARCHAR(64),
    ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Cleaned & Standardized Reviews (Original text preserved verbatim)
CREATE TABLE IF NOT EXISTS cleaned_reviews (
    review_id        VARCHAR(64) PRIMARY KEY REFERENCES raw_patient_reviews(review_id) ON DELETE RESTRICT,
    content_hash     CHAR(8) NOT NULL UNIQUE,
    hospital_name    VARCHAR(160) NOT NULL,
    department       VARCHAR(100) NOT NULL,
    location         VARCHAR(120) NOT NULL,
    review_date      DATE NOT NULL,
    review_month     CHAR(7) GENERATED ALWAYS AS (TO_CHAR(review_date, 'YYYY-MM')) STORED,
    rating           SMALLINT CHECK (rating BETWEEN 1 AND 5),
    rating_adjusted  BOOLEAN NOT NULL DEFAULT FALSE,
    original_text    TEXT NOT NULL,
    cleaned_text     TEXT NOT NULL,
    normalized_text  TEXT NOT NULL,
    data_source      VARCHAR(64) NOT NULL DEFAULT 'Synthetic Benchmark',
    is_synthetic     BOOLEAN NOT NULL DEFAULT TRUE,
    cleaned_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Sentiment Analysis Results (Model-transparent confidence storage)
-- confidence_score MUST remain NULL when using uncalibrated lexicon or LLM outputs.
CREATE TABLE IF NOT EXISTS sentiment_results (
    result_id         BIGSERIAL PRIMARY KEY,
    review_id         VARCHAR(64) NOT NULL UNIQUE REFERENCES cleaned_reviews(review_id) ON DELETE CASCADE,
    sentiment_label   VARCHAR(16) NOT NULL CHECK (sentiment_label IN ('Positive','Neutral','Negative')),
    sentiment_score   NUMERIC(4,2) NOT NULL CHECK (sentiment_score BETWEEN -1.00 AND 1.00),
    confidence_score  NUMERIC(4,3) CHECK (confidence_score IS NULL OR (confidence_score BETWEEN 0.000 AND 1.000)),
    model_name        VARCHAR(120) NOT NULL,
    rationale         TEXT,
    rating_aligned    BOOLEAN,
    analyzed_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Extracted Topics, Keywords & N-grams (Multi-label normalized table)
CREATE TABLE IF NOT EXISTS review_topics_keywords (
    entry_id         BIGSERIAL PRIMARY KEY,
    review_id        VARCHAR(64) NOT NULL REFERENCES cleaned_reviews(review_id) ON DELETE CASCADE,
    entry_type       VARCHAR(16) NOT NULL CHECK (entry_type IN ('TOPIC','UNIGRAM','BIGRAM','TRIGRAM')),
    value            VARCHAR(160) NOT NULL,
    frequency        INTEGER NOT NULL DEFAULT 1,
    UNIQUE (review_id, entry_type, value)
);

-- 6. Aggregated Daily / Period Analytical Metrics
CREATE TABLE IF NOT EXISTS aggregated_metrics (
    snapshot_date         DATE PRIMARY KEY,
    total_reviews         INTEGER NOT NULL,
    positive_count        INTEGER NOT NULL DEFAULT 0,
    neutral_count         INTEGER NOT NULL DEFAULT 0,
    negative_count        INTEGER NOT NULL DEFAULT 0,
    positive_pct          NUMERIC(5,2) NOT NULL,
    neutral_pct           NUMERIC(5,2) NOT NULL,
    negative_pct          NUMERIC(5,2) NOT NULL,
    avg_rating            NUMERIC(3,2) NOT NULL,
    satisfaction_index    NUMERIC(5,2) GENERATED ALWAYS AS (positive_pct - negative_pct) STORED,
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes for fast BI slicing ─────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_cleaned_date       ON cleaned_reviews (review_date);
CREATE INDEX IF NOT EXISTS idx_cleaned_hospital   ON cleaned_reviews (hospital_name);
CREATE INDEX IF NOT EXISTS idx_cleaned_department ON cleaned_reviews (department);
CREATE INDEX IF NOT EXISTS idx_sentiment_label    ON sentiment_results (sentiment_label);
CREATE INDEX IF NOT EXISTS idx_topics_type_value  ON review_topics_keywords (entry_type, value);

-- ── Analytical Views for Dashboard & SQL Portfolio Queries ──────────────────
CREATE OR REPLACE VIEW vw_department_sentiment AS
SELECT
    c.department,
    COUNT(*) AS total_reviews,
    ROUND(AVG(c.rating)::numeric, 2) AS avg_rating,
    ROUND(AVG(s.sentiment_score)::numeric, 2) AS avg_sentiment_score,
    ROUND(100.0 * SUM(CASE WHEN s.sentiment_label = 'Positive' THEN 1 ELSE 0 END) / COUNT(*), 1) AS positive_pct,
    ROUND(100.0 * SUM(CASE WHEN s.sentiment_label = 'Neutral'  THEN 1 ELSE 0 END) / COUNT(*), 1) AS neutral_pct,
    ROUND(100.0 * SUM(CASE WHEN s.sentiment_label = 'Negative' THEN 1 ELSE 0 END) / COUNT(*), 1) AS negative_pct
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id
GROUP BY c.department
ORDER BY negative_pct DESC;

CREATE OR REPLACE VIEW vw_top_operational_issues AS
SELECT
    t.value AS topic,
    COUNT(*) AS total_mentions,
    SUM(CASE WHEN s.sentiment_label = 'Negative' THEN 1 ELSE 0 END) AS negative_mentions,
    ROUND(100.0 * SUM(CASE WHEN s.sentiment_label = 'Negative' THEN 1 ELSE 0 END) / COUNT(*), 1) AS negative_rate_pct,
    ROUND(
        (SUM(CASE WHEN s.sentiment_label = 'Negative' THEN 1 ELSE 0 END))
        * (SUM(CASE WHEN s.sentiment_label = 'Negative' THEN 1 ELSE 0 END)::numeric / COUNT(*)),
        1
    ) AS severity_index
FROM review_topics_keywords t
JOIN sentiment_results s ON t.review_id = s.review_id
WHERE t.entry_type = 'TOPIC'
GROUP BY t.value
HAVING SUM(CASE WHEN s.sentiment_label = 'Negative' THEN 1 ELSE 0 END) > 0
ORDER BY severity_index DESC
LIMIT 5;

-- ── Monthly Trend Query Example ─────────────────────────────────────────────
-- SELECT
--     TO_CHAR(c.review_date, 'YYYY-MM') AS month,
--     COUNT(*) AS reviews,
--     ROUND(AVG(s.sentiment_score)::numeric, 2) AS avg_score,
--     ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / COUNT(*), 1) AS negative_pct
-- FROM cleaned_reviews c
-- JOIN sentiment_results s ON c.review_id = s.review_id
-- GROUP BY 1 ORDER BY 1;
`;

export const PYTHON_NLP_SCRIPT = `#!/usr/bin/env python3
"""
nlp_pipeline.py — Stage 3 NLP Processing & Topic Categorization
CarePulse Healthcare NLP & Patient Sentiment Analytics System

Implements:
- Regex tokenization & text normalization
- Healthcare-tuned stopword removal
- Optional WordNet lemmatization (with safe fallback)
- Unigram, Bigram, and Trigram extraction
- Multi-label healthcare topic categorization (9 operational domains)
"""

import argparse
import json
import re
from collections import Counter
from typing import Dict, List

try:
    import nltk
    from nltk.corpus import stopwords
    from nltk.stem import WordNetLemmatizer
    NLTK_AVAILABLE = True
except ImportError:
    NLTK_AVAILABLE = False

DEFAULT_STOPWORDS = {
    "the","and","for","that","this","with","was","were","are","but","not",
    "have","had","has","from","they","them","their","our","you","your","about",
    "into","over","after","before","when","where","which","while","what","been",
    "being","will","would","could","should","very","just","also","even","more",
    "most","some","such","than","then","there","here","only","all","any","both",
    "each","patient","hospital","clinic","department","room","floor","visit"
}

TOPIC_LEXICON: Dict[str, List[str]] = {
    "Doctor Behaviour": ["doctor","dr","physician","surgeon","bedside","listened","dismissed","rushed","empathy","communication"],
    "Nursing Services": ["nurse","nurses","nursing","shift","call button","compassionate","understaffed","overworked","triage"],
    "Waiting Time": ["wait","waited","waiting","delay","delayed","hold","behind schedule","hours"],
    "Hospital Cleanliness": ["clean","cleanliness","spotless","sanitized","dirty","stained","trash","housekeeping","hygiene","restroom"],
    "Billing and Costs": ["bill","billing","charge","charges","cost","insurance","invoice","fee","fees","copay","out-of-network","receipt"],
    "Appointment Management": ["appointment","scheduling","schedule","rescheduling","book","cancelled","slot","portal","check-in"],
    "Staff Responsiveness": ["responsive","unresponsive","reception","front desk","curt","polite","voicemail","updates","coordinated"],
    "Treatment Experience": ["treatment","recovery","surgery","therapy","medication","pain management","discharge instructions"],
    "Infrastructure": ["infrastructure","parking","garage","elevator","seating","signage","mri","wifi","air conditioning","crowded"],
}

def load_stopwords() -> set:
    if NLTK_AVAILABLE:
        try:
            return set(stopwords.words("english")).union(DEFAULT_STOPWORDS)
        except LookupError:
            pass
    return DEFAULT_STOPWORDS

def lemmatize(token: str, lemmatizer) -> str:
    if lemmatizer is None:
        return token
    return lemmatizer.lemmatize(token)

def process_review(text: str, sw: set, lemmatizer) -> dict:
    cleaned = re.sub(r"<[^>]*>", " ", text or "")
    normalized = re.sub(r"[^a-z0-9\\s-]", " ", cleaned.lower())
    normalized = re.sub(r"\\s+", " ", normalized).strip()

    raw_tokens = [t.strip("-") for t in normalized.split() if len(t) >= 3 and not t.isdigit()]
    tokens = [lemmatize(t, lemmatizer) for t in raw_tokens if t not in sw]

    bigrams = [" ".join(tokens[i:i+2]) for i in range(max(0, len(tokens) - 1))]
    trigrams = [" ".join(tokens[i:i+3]) for i in range(max(0, len(tokens) - 2))]

    topics = []
    for topic, cues in TOPIC_LEXICON.items():
        if any(cue in normalized if " " in cue else re.search(rf"\\b{re.escape(cue)}\\b", normalized) for cue in cues):
            topics.append(topic)
    if not topics:
        topics = ["Treatment Experience"]

    return {
        "normalized_text": normalized,
        "tokens": tokens,
        "bigrams": bigrams,
        "trigrams": trigrams,
        "topics": topics,
    }

def main():
    parser = argparse.ArgumentParser(description="Run CarePulse NLP preprocessing.")
    parser.add_argument("--input-json", required=True)
    parser.add_argument("--output-json", required=True)
    args = parser.parse_args()

    sw = load_stopwords()
    lemmatizer = WordNetLemmatizer() if NLTK_AVAILABLE else None

    with open(args.input_json, "r", encoding="utf-8") as f:
        records = json.load(f)

    bigram_counter = Counter()
    for rec in records:
        nlp_out = process_review(rec.get("cleaned_text", ""), sw, lemmatizer)
        rec.update(nlp_out)
        bigram_counter.update(nlp_out["bigrams"])

    with open(args.output_json, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)

    print(f"Processed {len(records)} reviews. Top 5 bigrams: {bigram_counter.most_common(5)}")

if __name__ == "__main__":
    main()
`;

export const PYTHON_SENTIMENT_SCRIPT = `#!/usr/bin/env python3
"""
sentiment_analyzer.py — Stage 4 Sentiment Analysis
Supports two open-source modes:
  1. --model vader   : VADER lexicon scorer (fast, CPU-only, confidence_score=None)
  2. --model roberta : HuggingFace cardiffnlp/twitter-roberta-base-sentiment-latest
                       (emits calibrated softmax probability as confidence_score)

Never fabricates confidence scores when the model does not provide them.
"""

import argparse
import json
from typing import Tuple, Optional

def analyze_vader(text: str) -> Tuple[str, float, Optional[float], str]:
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
    analyzer = SentimentIntensityAnalyzer()
    scores = analyzer.polarity_scores(text)
    compound = round(float(scores["compound"]), 2)
    if compound >= 0.05:
        label = "Positive"
    elif compound <= -0.05:
        label = "Negative"
    else:
        label = "Neutral"
    # VADER compound score is NOT a calibrated class probability -> return None
    return label, compound, None, "VADER Lexicon (compound polarity)"

def analyze_roberta(text: str) -> Tuple[str, float, Optional[float], str]:
    from transformers import pipeline
    clf = pipeline(
        "sentiment-analysis",
        model="cardiffnlp/twitter-roberta-base-sentiment-latest",
        top_k=None,
    )
    preds = clf(text[:512])[0]
    by_label = {p["label"].capitalize(): float(p["score"]) for p in preds}
    best_label = max(by_label, key=by_label.get)
    confidence = round(by_label[best_label], 3)
    signed_score = round(by_label.get("Positive", 0.0) - by_label.get("Negative", 0.0), 2)
    return best_label, signed_score, confidence, "RoBERTa-base-sentiment-latest"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-json", required=True)
    parser.add_argument("--output-json", required=True)
    parser.add_argument("--model", choices=["vader", "roberta"], default="vader")
    args = parser.parse_args()

    with open(args.input_json, "r", encoding="utf-8") as f:
        records = json.load(f)

    for rec in records:
        text = rec.get("cleaned_text", "")
        if args.model == "roberta":
            label, score, conf, model_name = analyze_roberta(text)
        else:
            label, score, conf, model_name = analyze_vader(text)

        rec["sentiment_label"] = label
        rec["sentiment_score"] = score
        rec["confidence_score"] = conf
        rec["model_name"] = model_name

    with open(args.output_json, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)

    print(f"Scored {len(records)} reviews using {args.model}.")

if __name__ == "__main__":
    main()
`;

export const PYTHON_REQUIREMENTS = `pandas>=2.2.0
nltk>=3.8.1
vaderSentiment>=3.3.2
scikit-learn>=1.4.2
psycopg2-binary>=2.9.9
# Optional transformer mode (install only if running --model roberta):
# transformers>=4.41.0
# torch>=2.3.0
`;

export const PROJECT_README_MD = `# CarePulse — Healthcare NLP & Patient Sentiment Analytics System

An end-to-end, portfolio-ready Data Analytics project demonstrating **ETL, NLP, Sentiment Analysis, PostgreSQL Data Modeling, Python Automation, n8n Workflow Orchestration, and Interactive BI Visualization**.

> **Scope & Ethics Notice:** This project analyzes operational *patient service-experience feedback* (waiting times, billing, cleanliness, scheduling, communication). It is **not** a medical diagnosis or clinical decision-making system.

---

## 1. Architecture Overview

\`\`\`
CSV / Future API Webhook
        │
        ▼
[Stage 1] Data Ingestion & Schema Validation  ──► raw_patient_reviews (PostgreSQL, immutable)
        │
        ▼
[Stage 2] Cleaning, Normalization & Deduplication ──► pipeline_run_logs (audit dropped/dupes)
        │
        ▼
[Stage 3] Python NLP (Tokens, Bigrams, Trigrams, 9 Topics)
        │
        ▼
[Stage 4] Sentiment Analysis (VADER Lexicon / Optional RoBERTa / LLM)
        │
        ▼
[Stage 5] Advanced Analytics (KPIs, Trends, Correlation, Top 5 Issues)
        │
        ▼
[Stage 6] PostgreSQL Storage (5 Normalized Tables + Views, Idempotent Upsert)
        │
        ▼
[Stage 7] Automated Executive Report & Interactive HTML Dashboard
\`\`\`

## 2. Dataset & Synthetic Transparency

- Schema matches public Kaggle healthcare review datasets: \`Review_ID\`, \`Patient_Review\`, \`Hospital_Name\`, \`Department\`, \`Review_Date\`, \`Rating\`, \`Location\`.
- Because live Kaggle downloads require user API credentials outside this sandbox, the bundled demo dataset (\`raw_patient_reviews.csv\`) is explicitly flagged **Synthetic Benchmark (\`is_synthetic = TRUE\`)**.
- Intentional data defects are included in the raw dataset (duplicate IDs, duplicate text hashes, empty reviews, HTML tags, mixed date formats, inconsistent casing, and out-of-range ratings) to prove Stage 1–2 ETL rigor.
- You can import any real public CSV directly through the web app or n8n \`Read Reviews CSV\` node.

## 3. Methodology

- **Duplicate Prevention:** Dual check on \`Review_ID\` primary key and FNV-1a normalized content hash (\`content_hash\`).
- **NLP Pipeline:** Lowercase normalization, regex cleaning (preserving \`original_text\`), healthcare stopword removal, unigram/bigram/trigram extraction, and multi-label topic tagging across 9 service domains.
- **Sentiment Scoring:** Negation- and intensifier-aware lexicon valence score in \`[-1.00, +1.00]\`. Because heuristic lexicon/LLM scorers do not emit calibrated probabilities, \`confidence_score\` is intentionally persisted as \`NULL\`. Swap in \`--model roberta\` in \`sentiment_analyzer.py\` for calibrated softmax probabilities.
- **Top 5 Operational Issues Formula:** \`severity_index = negative_mentions × (negative_mentions / total_mentions)\`.

## 4. Setup Instructions

### PostgreSQL
\`\`\`bash
createdb carepulse_analytics
psql -d carepulse_analytics -f schema.sql
\`\`\`

### Python NLP Environment
\`\`\`bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python3 -c "import nltk; nltk.download('stopwords'); nltk.download('wordnet')"
\`\`\`

### n8n Workflow Import
1. Open your n8n instance → **Workflows → Import from File**.
2. Upload \`carepulse_n8n_workflow.json\`.
3. Create credentials in n8n (never hardcode secrets in workflow JSON):
   - \`Postgres_CarePulse\` (PostgreSQL host/db/user/password via environment vars)
   - \`SMTP_Ops_Relay\` (optional email notifications)
   - Set environment variables: \`ALERT_FROM_EMAIL\`, \`OPS_REPORT_EMAIL\`.
4. Place your CSV at \`/data/incoming/raw_patient_reviews.csv\` and run **Manual Trigger**.

## 5. Limitations
- Lexicon models may miss subtle sarcasm or domain-specific idioms compared to fine-tuned transformers.
- Star ratings can occasionally diverge from written sentiment (flagged via \`rating_aligned\`).
- Multi-label topic tagging may assign overlapping categories on rich multi-sentence reviews.

## 6. Local Docker Quick Start
\`\`\`bash
cp .env.example .env   # Configure POSTGRES_PASSWORD, N8N_ADMIN_USER, N8N_ADMIN_PASSWORD
docker compose up -d
\`\`\`
Then import \`carepulse_n8n_workflow.json\` into n8n (\`http://localhost:5678\`) and explore \`analysis_queries.sql\`.
`;

export const ANALYSIS_QUERIES_SQL = `-- CarePulse Analytics — Business SQL Queries (PostgreSQL)

-- 1. Executive KPI Snapshot
SELECT
    COUNT(*) AS total_cleaned_reviews,
    ROUND(AVG(c.rating)::numeric, 2) AS avg_rating,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Positive') / NULLIF(COUNT(*), 0), 1) AS positive_pct,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0), 1) AS negative_pct
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id;

-- 2. Month-over-Month Negative Sentiment Shift (Window Function LAG)
WITH monthly AS (
    SELECT TO_CHAR(c.review_date, 'YYYY-MM') AS month,
           COUNT(*) AS total_reviews,
           ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0), 1) AS negative_pct
    FROM cleaned_reviews c
    JOIN sentiment_results s ON c.review_id = s.review_id
    GROUP BY 1
)
SELECT month, total_reviews, negative_pct,
       LAG(negative_pct) OVER (ORDER BY month) AS prev_month_negative_pct,
       ROUND(negative_pct - COALESCE(LAG(negative_pct) OVER (ORDER BY month), negative_pct), 1) AS mom_delta_pp
FROM monthly ORDER BY month;

-- 3. Hospital-Wise Benchmarking
SELECT c.hospital_name, c.location, COUNT(*) AS total_reviews,
       ROUND(AVG(c.rating)::numeric, 2) AS avg_rating,
       ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Positive') / NULLIF(COUNT(*), 0), 1) AS positive_pct,
       ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0), 1) AS negative_pct
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id
GROUP BY c.hospital_name, c.location
ORDER BY positive_pct DESC;

-- 4. Rating vs. Sentiment Discrepancy Audit
SELECT c.review_id, c.hospital_name, c.department, c.rating, s.sentiment_label, s.sentiment_score
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id
WHERE (c.rating >= 4 AND s.sentiment_label = 'Negative')
   OR (c.rating <= 2 AND s.sentiment_label = 'Positive')
ORDER BY ABS(s.sentiment_score) DESC;

-- 5. Top 5 Operational Issues
SELECT * FROM vw_top_operational_issues;
`;

export const DOCKER_COMPOSE_YML = `services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: \${POSTGRES_DB:-carepulse_analytics}
      POSTGRES_USER: \${POSTGRES_USER:-carepulse}
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./schema.sql:/docker-entrypoint-initdb.d/01_schema.sql:ro

  n8n:
    image: n8nio/n8n:latest
    depends_on:
      - postgres
    environment:
      GENERIC_TIMEZONE: UTC
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_PORT: 5432
      DB_POSTGRESDB_DATABASE: \${POSTGRES_DB:-carepulse_analytics}
      DB_POSTGRESDB_USER: \${POSTGRES_USER:-carepulse}
      DB_POSTGRESDB_PASSWORD: \${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
    ports:
      - "5678:5678"
    volumes:
      - n8n_data:/home/node/.n8n
      - ./:/data/incoming:ro

volumes:
  pgdata:
  n8n_data:
`;

export function buildRawCsv(raw: RawReview[]): string {
  return Papa.unparse(
    raw.map((r) => ({
      Review_ID: r.Review_ID,
      Patient_Review: r.Patient_Review,
      Hospital_Name: r.Hospital_Name,
      Department: r.Department,
      Review_Date: r.Review_Date,
      Rating: r.Rating,
      Location: r.Location,
      Data_Source: r.Data_Source ?? (r.isSynthetic ? 'Synthetic Benchmark' : 'Uploaded CSV'),
    }))
  );
}

export function buildCleanedCsv(reviews: CleanedReview[]): string {
  return Papa.unparse(
    reviews.map((r) => ({
      Review_ID: r.reviewId,
      Content_Hash: r.contentHash,
      Hospital_Name: r.hospitalName,
      Department: r.department,
      Location: r.location,
      Review_Date: r.reviewDate,
      Review_Month: r.reviewMonth,
      Rating: r.rating ?? '',
      Sentiment_Label: r.sentimentLabel,
      Sentiment_Score: r.sentimentScore.toFixed(2),
      Confidence_Score: r.confidenceScore ?? '',
      Sentiment_Model: r.sentimentModel,
      Topics: r.topics.join('; '),
      Top_Bigrams: r.bigrams.slice(0, 4).join('; '),
      Original_Review: r.originalText,
      Cleaned_Review: r.cleanedText,
      Is_Synthetic: r.isSynthetic,
      Data_Source: r.dataSource,
    }))
  );
}

export function buildStandaloneDashboardHtml(run: PipelineRunResult): string {
  const safeJson = JSON.stringify({
    analytics: run.analytics,
    reviews: run.reviews.map((r) => ({
      id: r.reviewId,
      hospital: r.hospitalName,
      department: r.department,
      date: r.reviewDate,
      rating: r.rating,
      sentiment: r.sentimentLabel,
      score: r.sentimentScore,
      topics: r.topics,
      text: r.cleanedText,
      isSynthetic: r.isSynthetic,
    })),
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>CarePulse Analytics — Standalone Patient Sentiment Dashboard</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #F6F8FA; color: #0F172A; line-height: 1.5; }
  .wrap { max-width: 1200px; margin: 0 auto; padding: 28px 20px; }
  h1 { font-size: 24px; margin: 0 0 6px; }
  .sub { color: #64748B; font-size: 13px; margin-bottom: 22px; }
  .filters { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 20px; }
  select, input { padding: 8px 10px; border: 1px solid #CBD5E1; border-radius: 6px; background: #fff; font-size: 13px; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 20px; }
  .card { background: #fff; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; }
  .kpi-label { font-size: 12px; color: #64748B; }
  .kpi-val { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 4px; }
  .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; margin-bottom: 20px; }
  .bar-row { margin-bottom: 8px; font-size: 13px; }
  .bar-track { height: 8px; background: #F1F5F9; border-radius: 4px; overflow: hidden; display: flex; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
  th { font-weight: 600; color: #475569; background: #F8FAFC; }
  .pos { color: #15803D; font-weight: 600; }
  .neg { color: #B91C1C; font-weight: 600; }
  .neu { color: #475569; font-weight: 600; }
</style>
</head>
<body>
<div class="wrap">
  <h1>CarePulse Patient Sentiment Dashboard</h1>
  <div class="sub">Standalone export generated ${run.executedAt.slice(0, 10)} · Service-experience analytics only (not medical diagnosis) · Synthetic benchmark records explicitly labeled.</div>
  <div class="filters">
    <select id="fHosp"><option value="All">All Hospitals</option></select>
    <select id="fDept"><option value="All">All Departments</option></select>
    <select id="fSent"><option value="All">All Sentiments</option><option>Positive</option><option>Neutral</option><option>Negative</option></select>
    <input id="fSearch" type="search" placeholder="Search review text or topic..." style="min-width:240px;" />
  </div>
  <div class="kpis" id="kpis"></div>
  <div class="grid2">
    <div class="card"><h3 style="margin:0 0 12px;font-size:15px;">Sentiment by Department</h3><div id="deptChart"></div></div>
    <div class="card"><h3 style="margin:0 0 12px;font-size:15px;">Sentiment by Hospital</h3><div id="hospChart"></div></div>
  </div>
  <div class="card">
    <h3 style="margin:0 0 12px;font-size:15px;">Patient Review Explorer (<span id="rowCount">0</span>)</h3>
    <div style="overflow-x:auto;"><table><thead><tr><th>ID</th><th>Date</th><th>Hospital / Dept</th><th>Rating</th><th>Sentiment</th><th>Review</th></tr></thead><tbody id="tbody"></tbody></table></div>
  </div>
</div>
<script>
const DATA = ${safeJson};
const fHosp = document.getElementById('fHosp');
const fDept = document.getElementById('fDept');
const fSent = document.getElementById('fSent');
const fSearch = document.getElementById('fSearch');
[...new Set(DATA.reviews.map(r => r.hospital))].sort().forEach(h => fHosp.add(new Option(h, h)));
[...new Set(DATA.reviews.map(r => r.department))].sort().forEach(d => fDept.add(new Option(d, d)));
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(){
  const q = fSearch.value.trim().toLowerCase();
  const rows = DATA.reviews.filter(r =>
    (fHosp.value==='All' || r.hospital===fHosp.value) &&
    (fDept.value==='All' || r.department===fDept.value) &&
    (fSent.value==='All' || r.sentiment===fSent.value) &&
    (!q || (r.text+' '+r.hospital+' '+r.department+' '+r.topics.join(' ')).toLowerCase().includes(q))
  );
  const t = rows.length || 1;
  const pos = rows.filter(r=>r.sentiment==='Positive').length;
  const neg = rows.filter(r=>r.sentiment==='Negative').length;
  const neu = rows.filter(r=>r.sentiment==='Neutral').length;
  const rated = rows.filter(r=>r.rating!=null);
  const avgR = rated.length ? (rated.reduce((a,r)=>a+r.rating,0)/rated.length).toFixed(2) : '—';
  document.getElementById('kpis').innerHTML = [
    ['Total Reviews', rows.length],
    ['Average Rating', avgR],
    ['Positive %', (pos*100/t).toFixed(1)+'%'],
    ['Negative %', (neg*100/t).toFixed(1)+'%'],
    ['Neutral %', (neu*100/t).toFixed(1)+'%']
  ].map(([l,v]) => '<div class="card"><div class="kpi-label">'+l+'</div><div class="kpi-val">'+v+'</div></div>').join('');
  const renderBars = (id, key) => {
    const groups = {};
    rows.forEach(r => { groups[r[key]] = groups[r[key]] || {p:0,u:0,n:0,t:0}; groups[r[key]].t++; if(r.sentiment==='Positive')groups[r[key]].p++; else if(r.sentiment==='Negative')groups[r[key]].n++; else groups[r[key]].u++; });
    document.getElementById(id).innerHTML = Object.entries(groups).sort((a,b)=>b[1].t-a[1].t).map(([k,g]) =>
      '<div class="bar-row"><div style="display:flex;justify-content:space-between;"><span>'+esc(k)+'</span><span style="color:#64748B;">'+g.t+'</span></div>' +
      '<div class="bar-track"><div style="width:'+(g.p*100/g.t)+'%;background:#16A34A;"></div><div style="width:'+(g.u*100/g.t)+'%;background:#94A3B8;"></div><div style="width:'+(g.n*100/g.t)+'%;background:#DC2626;"></div></div></div>'
    ).join('');
  };
  renderBars('deptChart','department');
  renderBars('hospChart','hospital');
  document.getElementById('rowCount').textContent = rows.length;
  document.getElementById('tbody').innerHTML = rows.slice(0,100).map(r =>
    '<tr><td style="font-family:monospace;">'+esc(r.id)+'</td><td>'+esc(r.date)+'</td><td>'+esc(r.hospital)+'<br><span style="color:#64748B;font-size:12px;">'+esc(r.department)+'</span></td><td>'+(r.rating ?? '—')+'</td><td class="'+(r.sentiment==='Positive'?'pos':r.sentiment==='Negative'?'neg':'neu')+'">'+r.sentiment+' ('+r.score.toFixed(2)+')</td><td>'+esc(r.text)+'</td></tr>'
  ).join('');
}
[fHosp,fDept,fSent,fSearch].forEach(el => el.addEventListener('input', render));
render();
</script>
</body>
</html>`;
}

export function buildAllDeliverables(rawReviews: RawReview[], run: PipelineRunResult): DeliverableFile[] {
  return [
    {
      id: 'n8n-json',
      filename: 'carepulse_n8n_workflow.json',
      title: 'Importable n8n Workflow JSON',
      category: 'Workflow',
      language: 'json',
      description: 'Complete 16-node n8n workflow with schedule/manual/webhook triggers, ETL validation, dedup, Python NLP execution, sentiment analysis, Postgres archival & upsert, error handling, retries, and report delivery.',
      content: buildImportableN8nJson(),
    },
    {
      id: 'schema-sql',
      filename: 'schema.sql',
      title: 'PostgreSQL Warehouse Schema',
      category: 'Database',
      language: 'sql',
      description: 'Normalized DDL for raw_patient_reviews (immutable), cleaned_reviews, sentiment_results, review_topics_keywords, aggregated_metrics, pipeline_run_logs, indexes, and analytical BI views.',
      content: POSTGRES_SCHEMA_SQL,
    },
    {
      id: 'analysis-sql',
      filename: 'analysis_queries.sql',
      title: 'Business SQL Queries',
      category: 'Database',
      language: 'sql',
      description: 'Portfolio-ready PostgreSQL queries using CTEs, FILTER aggregations, window functions (LAG), hospital benchmarks, and discrepancy audits.',
      content: ANALYSIS_QUERIES_SQL,
    },
    {
      id: 'docker-compose',
      filename: 'docker-compose.yml',
      title: 'Docker Compose (Postgres + n8n)',
      category: 'Workflow',
      language: 'text',
      description: 'One-command local stack spinning up PostgreSQL 16 and n8n using .env variables with no hardcoded secrets.',
      content: DOCKER_COMPOSE_YML,
    },
    {
      id: 'nlp-py',
      filename: 'nlp_pipeline.py',
      title: 'Python NLP Preprocessing Script',
      category: 'Python NLP',
      language: 'python',
      description: 'Tokenization, stopword removal, lemmatization, unigram/bigram/trigram extraction, and 9-category topic tagging script invoked by n8n.',
      content: PYTHON_NLP_SCRIPT,
    },
    {
      id: 'sent-py',
      filename: 'sentiment_analyzer.py',
      title: 'Python Sentiment Analysis Script',
      category: 'Python NLP',
      language: 'python',
      description: 'Dual-mode sentiment scorer supporting VADER (CPU-only, confidence=NULL) and optional HuggingFace RoBERTa (calibrated softmax probability).',
      content: PYTHON_SENTIMENT_SCRIPT,
    },
    {
      id: 'requirements',
      filename: 'requirements.txt',
      title: 'Python Dependencies',
      category: 'Python NLP',
      language: 'text',
      description: 'Open-source Python packages required for local or Dockerized n8n Execute Command NLP steps.',
      content: PYTHON_REQUIREMENTS,
    },
    {
      id: 'cleaned-csv',
      filename: 'cleaned_patient_reviews.csv',
      title: 'Cleaned & Scored Dataset (CSV)',
      category: 'Dataset',
      language: 'csv',
      description: `${run.totalCleaned} deduplicated, standardized, topic-tagged, and sentiment-scored reviews with original text preserved.`,
      content: buildCleanedCsv(run.reviews),
    },
    {
      id: 'raw-csv',
      filename: 'raw_patient_reviews.csv',
      title: 'Raw Input Dataset (CSV)',
      category: 'Dataset',
      language: 'csv',
      description: `${rawReviews.length} raw reviews including intentional ETL test anomalies (duplicates, missing text, mixed dates, out-of-range ratings).`,
      content: buildRawCsv(rawReviews),
    },
    {
      id: 'report-md',
      filename: 'analytical_report.md',
      title: 'Automated Analytical Report',
      category: 'Report',
      language: 'markdown',
      description: 'Executive summary, positive/negative themes, department observations, emerging complaints, top 5 operational issues, and recommendations.',
      content: run.report.markdown,
    },
    {
      id: 'standalone-html',
      filename: 'standalone_dashboard.html',
      title: 'Standalone Interactive HTML Dashboard',
      category: 'Dashboard',
      language: 'html',
      description: 'Zero-dependency self-contained HTML/CSS/JS interactive dashboard with live hospital, department, sentiment, and search filters.',
      content: buildStandaloneDashboardHtml(run),
    },
    {
      id: 'readme-md',
      filename: 'README.md',
      title: 'Project README & Setup Guide',
      category: 'Documentation',
      language: 'markdown',
      description: 'Architecture, methodology, synthetic dataset disclosure, limitations, credentials setup, and step-by-step runbook.',
      content: PROJECT_README_MD,
    },
  ];
}
