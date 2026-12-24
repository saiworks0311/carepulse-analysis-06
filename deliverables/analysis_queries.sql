-- ============================================================================
-- CarePulse Analytics — Portfolio Business SQL Queries (PostgreSQL)
-- Demonstrates CTEs, FILTER aggregations, Window Functions (LAG), and Audits
-- ============================================================================

-- 1. Executive KPI Snapshot
SELECT
    COUNT(*) AS total_cleaned_reviews,
    ROUND(AVG(c.rating)::numeric, 2) AS avg_rating,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Positive') / NULLIF(COUNT(*), 0), 1) AS positive_pct,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Neutral')  / NULLIF(COUNT(*), 0), 1) AS neutral_pct,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0), 1) AS negative_pct,
    ROUND(AVG(s.sentiment_score)::numeric, 2) AS avg_sentiment_score
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id;

-- 2. Month-over-Month (MoM) Negative Sentiment Shift Using Window Function LAG()
WITH monthly AS (
    SELECT
        TO_CHAR(c.review_date, 'YYYY-MM') AS month,
        COUNT(*) AS total_reviews,
        ROUND(
            100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0),
            1
        ) AS negative_pct
    FROM cleaned_reviews c
    JOIN sentiment_results s ON c.review_id = s.review_id
    GROUP BY 1
)
SELECT
    month,
    total_reviews,
    negative_pct,
    LAG(negative_pct) OVER (ORDER BY month) AS prev_month_negative_pct,
    ROUND(negative_pct - COALESCE(LAG(negative_pct) OVER (ORDER BY month), negative_pct), 1) AS mom_delta_pp
FROM monthly
ORDER BY month;

-- 3. Hospital-Wise Benchmarking Ranked by Net Satisfaction Index
SELECT
    c.hospital_name,
    c.location,
    COUNT(*) AS total_reviews,
    ROUND(AVG(c.rating)::numeric, 2) AS avg_rating,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Positive') / NULLIF(COUNT(*), 0), 1) AS positive_pct,
    ROUND(100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0), 1) AS negative_pct,
    ROUND(
        (100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Positive') / NULLIF(COUNT(*), 0)) -
        (100.0 * COUNT(*) FILTER (WHERE s.sentiment_label = 'Negative') / NULLIF(COUNT(*), 0)),
        1
    ) AS net_satisfaction_index
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id
GROUP BY c.hospital_name, c.location
ORDER BY net_satisfaction_index DESC;

-- 4. Rating vs. Sentiment Discrepancy Audit (Finds High Stars w/ Negative Text or Vice Versa)
SELECT
    c.review_id,
    c.hospital_name,
    c.department,
    c.rating,
    s.sentiment_label,
    s.sentiment_score,
    LEFT(c.cleaned_text, 120) AS review_excerpt
FROM cleaned_reviews c
JOIN sentiment_results s ON c.review_id = s.review_id
WHERE (c.rating >= 4 AND s.sentiment_label = 'Negative')
   OR (c.rating <= 2 AND s.sentiment_label = 'Positive')
ORDER BY ABS(s.sentiment_score) DESC;

-- 5. Top 5 Operational Issues (Frequency × Negative Rate)
SELECT * FROM vw_top_operational_issues;

-- 6. Most Frequent Bigrams in Negative Patient Reviews
SELECT
    t.value AS negative_bigram,
    COUNT(*) AS mentions
FROM review_topics_keywords t
JOIN sentiment_results s ON t.review_id = s.review_id
WHERE t.entry_type = 'BIGRAM'
  AND s.sentiment_label = 'Negative'
GROUP BY t.value
ORDER BY mentions DESC
LIMIT 15;
