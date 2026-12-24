-- ============================================================================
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
