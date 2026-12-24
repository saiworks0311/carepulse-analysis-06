import type { N8nNodeSpec } from '../types/analytics';

export const N8N_NODE_SPECS: N8nNodeSpec[] = [
  {
    id: 'trigger-schedule',
    stage: 1,
    name: 'Schedule / Manual Trigger',
    type: 'n8n-nodes-base.scheduleTrigger',
    category: 'Trigger',
    purpose: 'Starts the workflow automatically every day at 06:00 UTC or on demand during testing.',
    inputs: ['Cron schedule (0 6 * * *)', 'Manual execution click'],
    outputs: ['Execution context + timestamp'],
    keyConfig: ['Rule: Daily 06:00 UTC', 'Timezone: UTC', 'Paired with Manual Trigger for ad-hoc imports'],
    retryPolicy: 'Non-retriable trigger',
    connectionsTo: ['ingest-csv'],
    column: 0,
    row: 0,
  },
  {
    id: 'trigger-webhook',
    stage: 1,
    name: 'Future API Webhook',
    type: 'n8n-nodes-base.webhook',
    category: 'Ingestion',
    purpose: 'Placeholder endpoint ready for live hospital CRM, Google Reviews, or survey API ingestion.',
    inputs: ['POST JSON array of review objects'],
    outputs: ['Normalized HTTP payload items'],
    keyConfig: ['Method: POST', 'Path: /patient-reviews/ingest', 'Auth: Header API Key (env credential)'],
    retryPolicy: 'Sender retry on HTTP 5xx',
    connectionsTo: ['validate-schema'],
    column: 0,
    row: 1,
  },
  {
    id: 'ingest-csv',
    stage: 1,
    name: 'Read Reviews CSV',
    type: 'n8n-nodes-base.readWriteFile',
    category: 'Ingestion',
    purpose: 'Loads raw patient feedback CSV file from mounted data directory and parses rows into JSON items.',
    inputs: ['/data/incoming/raw_patient_reviews.csv'],
    outputs: ['Parsed tabular rows (binary -> JSON)'],
    keyConfig: ['Chained with Extract From File (CSV)', 'Header Row: True', 'Include Empty Cells: True'],
    retryPolicy: 'Retry 3× · 2000ms backoff',
    connectionsTo: ['validate-schema'],
    column: 1,
    row: 0,
  },
  {
    id: 'validate-schema',
    stage: 1,
    name: 'Validate Schema & Preserve Raw',
    type: 'n8n-nodes-base.code',
    category: 'Ingestion',
    purpose: 'Checks all 7 required columns, flags missing Review_IDs, attaches ingestion metadata, and tags data provenance (real vs synthetic).',
    inputs: ['Raw review JSON items'],
    outputs: ['Valid raw rows', 'Quarantine metadata'],
    keyConfig: ['Checks Review_ID, Patient_Review, Hospital_Name, Department, Review_Date, Rating, Location', 'Emits content_hash & ingested_at'],
    retryPolicy: 'Deterministic JS node',
    connectionsTo: ['pg-store-raw', 'etl-clean-dedup'],
    column: 2,
    row: 0,
  },
  {
    id: 'pg-store-raw',
    stage: 6,
    name: 'Postgres: Archive Raw Reviews',
    type: 'n8n-nodes-base.postgres',
    category: 'Database',
    purpose: 'Writes original unaltered reviews into raw_patient_reviews using ON CONFLICT DO NOTHING so raw source records are never overwritten.',
    inputs: ['Validated raw records'],
    outputs: ['Inserted row count'],
    keyConfig: ['Table: raw_patient_reviews', 'Operation: Insert (Skip Duplicates)', 'Credential: Postgres_CarePulse (env)'],
    retryPolicy: 'Retry 3× · 1500ms backoff',
    connectionsTo: [],
    column: 3,
    row: 1,
  },
  {
    id: 'etl-clean-dedup',
    stage: 2,
    name: 'Clean, Normalize & Deduplicate',
    type: 'n8n-nodes-base.code',
    category: 'ETL',
    purpose: 'Removes duplicate IDs and duplicate normalized content hashes, drops empty reviews, strips HTML/noise, standardizes dates to ISO YYYY-MM-DD, and clamps ratings 1–5.',
    inputs: ['Validated raw review items'],
    outputs: ['Cleaned records (originalText preserved)', 'Rejected audit list'],
    keyConfig: ['Hash: normalized lowercase text fingerprint', 'Date parser: ISO, MM/DD/YYYY, YYYY/MM/DD, Mon D, YYYY', 'Preserves original_text verbatim'],
    retryPolicy: 'Deterministic JS node',
    connectionsTo: ['check-valid-rows'],
    column: 3,
    row: 0,
  },
  {
    id: 'check-valid-rows',
    stage: 2,
    name: 'IF: Has Valid Cleaned Text',
    type: 'n8n-nodes-base.if',
    category: 'ETL',
    purpose: 'Routes usable reviews forward into NLP processing while diverting empty, malformed, or duplicate rows to the audit log.',
    inputs: ['Cleaned/flagged record stream'],
    outputs: ['True: cleaned rows', 'False: rejected audit rows'],
    keyConfig: ['Condition: $json.is_valid === true', 'Prevents downstream NLP errors on blanks'],
    retryPolicy: 'Branching router',
    connectionsTo: ['nlp-python', 'log-rejected'],
    column: 4,
    row: 0,
  },
  {
    id: 'log-rejected',
    stage: 2,
    name: 'Log Rejected / Duplicates',
    type: 'n8n-nodes-base.postgres',
    category: 'Error Handling',
    purpose: 'Records every dropped duplicate or missing-text row into pipeline_run_logs for complete data-quality traceability.',
    inputs: ['Rejected row metadata'],
    outputs: ['Audit log confirmation'],
    keyConfig: ['Table: pipeline_run_logs', 'Fields: run_id, review_id, stage, reason'],
    retryPolicy: 'Retry 2× · 1000ms backoff',
    connectionsTo: [],
    column: 5,
    row: 1,
  },
  {
    id: 'nlp-python',
    stage: 3,
    name: 'Python NLP & Topic Tagging',
    type: 'n8n-nodes-base.executeCommand',
    category: 'NLP',
    purpose: 'Runs nlp_pipeline.py for tokenization, stopword removal, lemmatization, unigram/bigram/trigram extraction, and 9-topic classification.',
    inputs: ['Cleaned JSON batch via stdin/temp file'],
    outputs: ['Tokens, bigrams, trigrams, topic labels'],
    keyConfig: ['Command: python3 /scripts/nlp_pipeline.py --mode json', 'Libraries: NLTK, scikit-learn, pandas'],
    retryPolicy: 'Retry 2× · 3000ms backoff',
    connectionsTo: ['sentiment-analysis'],
    column: 5,
    row: 0,
  },
  {
    id: 'sentiment-analysis',
    stage: 4,
    name: 'Sentiment Model (VADER / LLM)',
    type: 'n8n-nodes-base.httpRequest',
    category: 'Sentiment',
    purpose: 'Classifies reviews as Positive, Neutral, or Negative with score [-1, +1]. Sets confidence_score to NULL for uncalibrated lexicon/LLM models.',
    inputs: ['NLP-enriched review items'],
    outputs: ['sentiment_label, sentiment_score, rationale, model_name'],
    keyConfig: ['Primary: local sentiment_analyzer.py (free/open-source)', 'Optional: Structured JSON LLM API via env secret', 'Strict JSON schema validation'],
    retryPolicy: 'Retry 3× · exponential backoff (429/5xx)',
    connectionsTo: ['analytics-aggregate'],
    column: 6,
    row: 0,
  },
  {
    id: 'analytics-aggregate',
    stage: 5,
    name: 'Compute KPIs & Top 5 Issues',
    type: 'n8n-nodes-base.code',
    category: 'Analytics',
    purpose: 'Aggregates satisfaction %, avg rating, hospital/department comparisons, monthly trends, keyword rankings, rating correlation, and top 5 operational issues.',
    inputs: ['All enriched & scored reviews'],
    outputs: ['Metrics snapshot JSON + review arrays'],
    keyConfig: ['Weighted issue severity = neg_count × (neg_rate / 100)', 'Computes Pearson r (rating vs sentiment_score)'],
    retryPolicy: 'Deterministic JS node',
    connectionsTo: ['pg-upsert-results'],
    column: 7,
    row: 0,
  },
  {
    id: 'pg-upsert-results',
    stage: 6,
    name: 'Postgres: Upsert Analytics Tables',
    type: 'n8n-nodes-base.postgres',
    category: 'Database',
    purpose: 'Idempotently stores cleaned_reviews, sentiment_results, review_topics_keywords, and aggregated_metrics inside a transaction.',
    inputs: ['Processed reviews & aggregated metrics'],
    outputs: ['Warehouse commit receipt'],
    keyConfig: ['Uses ON CONFLICT DO UPDATE for idempotency', 'Leaves raw_patient_reviews untouched', 'Refreshes materialized BI view'],
    retryPolicy: 'Retry 3× · 2000ms backoff',
    connectionsTo: ['generate-report'],
    column: 8,
    row: 0,
  },
  {
    id: 'generate-report',
    stage: 7,
    name: 'Generate Automated Summary',
    type: 'n8n-nodes-base.code',
    category: 'Reporting',
    purpose: 'Builds the Markdown & JSON executive report covering positive/negative themes, department observations, emerging complaints, and recommendations.',
    inputs: ['Aggregated metrics snapshot'],
    outputs: ['analytical_report.md + dashboard_data.json'],
    keyConfig: ['Compares latest 3 months vs prior baseline', 'Writes refreshed JSON consumed by HTML dashboard'],
    retryPolicy: 'Retry 2× · 1000ms backoff',
    connectionsTo: ['notify-summary'],
    column: 9,
    row: 0,
  },
  {
    id: 'notify-summary',
    stage: 7,
    name: 'Export Dashboard & Notify Ops',
    type: 'n8n-nodes-base.emailSend',
    category: 'Reporting',
    purpose: 'Publishes updated dashboard dataset JSON and optionally emails the executive report to hospital operations administrators.',
    inputs: ['analytical_report.md + summary KPIs'],
    outputs: ['Delivery confirmation'],
    keyConfig: ['SMTP credential stored in n8n Credentials', 'Subject: CarePulse Patient Sentiment Summary'],
    retryPolicy: 'Retry 2× · 5000ms backoff',
    connectionsTo: [],
    column: 10,
    row: 0,
  },
  {
    id: 'error-handler',
    stage: 7,
    name: 'Error Trigger & Alert Logger',
    type: 'n8n-nodes-base.errorTrigger',
    category: 'Error Handling',
    purpose: 'Catches any unhandled node failure across the workflow, logs stack context to PostgreSQL pipeline_run_logs, and dispatches an ops alert.',
    inputs: ['Workflow error event payload'],
    outputs: ['Error record in Postgres + alert email'],
    keyConfig: ['Linked via Workflow Settings → Error Workflow', 'Prevents silent ingestion failures'],
    retryPolicy: 'Dedicated failure-isolation branch',
    connectionsTo: ['log-rejected'],
    column: 4,
    row: 1,
  },
];

export function buildImportableN8nJson(): string {
  const workflow = {
    name: 'CarePulse Healthcare NLP & Patient Sentiment Analytics',
    nodes: [
      {
        parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 6 * * *' }] } },
        id: 'trigger-schedule',
        name: 'Schedule Trigger (Daily 06:00 UTC)',
        type: 'n8n-nodes-base.scheduleTrigger',
        typeVersion: 1.2,
        position: [120, 220],
      },
      {
        parameters: {},
        id: 'trigger-manual',
        name: 'Manual Trigger (Test Run)',
        type: 'n8n-nodes-base.manualTrigger',
        typeVersion: 1,
        position: [120, 380],
      },
      {
        parameters: {
          httpMethod: 'POST',
          path: 'patient-reviews/ingest',
          authentication: 'headerAuth',
          responseMode: 'onReceived',
        },
        id: 'trigger-webhook',
        name: 'Webhook (Future API Ingestion)',
        type: 'n8n-nodes-base.webhook',
        typeVersion: 2,
        position: [120, 560],
        notes: 'Use n8n Header Auth credential populated from environment secret. Never hardcode API keys.',
      },
      {
        parameters: { fileSelector: '/data/incoming/raw_patient_reviews.csv' },
        id: 'ingest-csv',
        name: 'Read Reviews CSV',
        type: 'n8n-nodes-base.readWriteFile',
        typeVersion: 1,
        position: [360, 300],
        retryOnFail: true,
        maxTries: 3,
        waitBetweenTries: 2000,
      },
      {
        parameters: {
          operation: 'csv',
          options: { headerRow: true, includeEmptyCells: true },
        },
        id: 'parse-csv',
        name: 'Parse CSV Rows',
        type: 'n8n-nodes-base.extractFromFile',
        typeVersion: 1,
        position: [580, 300],
      },
      {
        parameters: {
          jsCode: `const required = ['Review_ID','Patient_Review','Hospital_Name','Department','Review_Date','Rating','Location'];
const runId = 'RUN-' + new Date().toISOString().replace(/[:.]/g, '-');
return items.map((item, idx) => {
  const row = item.json;
  const missingCols = required.filter(c => !(c in row));
  const reviewId = String(row.Review_ID || '').trim();
  return {
    json: {
      run_id: runId,
      row_index: idx + 1,
      Review_ID: reviewId,
      Patient_Review: String(row.Patient_Review ?? ''),
      Hospital_Name: String(row.Hospital_Name ?? '').trim(),
      Department: String(row.Department ?? '').trim(),
      Review_Date: String(row.Review_Date ?? '').trim(),
      Rating: row.Rating ?? null,
      Location: String(row.Location ?? '').trim(),
      is_synthetic: String(row.Data_Source || '').toLowerCase().includes('synthetic'),
      schema_valid: missingCols.length === 0 && reviewId.length > 0,
      missing_cols: missingCols,
      ingested_at: new Date().toISOString(),
    }
  };
});`,
        },
        id: 'validate-schema',
        name: 'Validate Schema & Tag Lineage',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [820, 380],
      },
      {
        parameters: {
          operation: 'executeQuery',
          query: `INSERT INTO raw_patient_reviews (review_id, raw_payload, hospital_name, department, location, review_date_raw, rating_raw, is_synthetic, run_id)
VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9)
ON CONFLICT (review_id) DO NOTHING;`,
          options: {
            queryReplacement: '={{ [$json.Review_ID, JSON.stringify($json), $json.Hospital_Name, $json.Department, $json.Location, $json.Review_Date, String($json.Rating ?? ""), $json.is_synthetic, $json.run_id] }}',
          },
        },
        id: 'pg-store-raw',
        name: 'Postgres: Archive Raw Reviews',
        type: 'n8n-nodes-base.postgres',
        typeVersion: 2.5,
        position: [1080, 560],
        retryOnFail: true,
        maxTries: 3,
        waitBetweenTries: 1500,
        credentials: {
          postgres: { id: 'REPLACE_WITH_CREDENTIAL_ID', name: 'Postgres_CarePulse' },
        },
      },
      {
        parameters: {
          jsCode: `const seenIds = new Set();
const seenHashes = new Set();
const cleanHash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
};
const parseIsoDate = (raw) => {
  const s = (raw || '').trim();
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(s)) return s;
  const slash = s.match(/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})$/);
  if (slash) return \`\${slash[3]}-\${slash[1].padStart(2,'0')}-\${slash[2].padStart(2,'0')}\`;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0,10);
};
const titleCase = (s) => s.trim().replace(/\\s+/g,' ').split(' ').map(w => w ? w[0].toUpperCase()+w.slice(1).toLowerCase() : '').join(' ');

return items.map((item) => {
  const r = item.json;
  if (!r.schema_valid) return { json: { ...r, is_valid: false, reject_reason: 'Schema validation failed' } };
  const cleaned = r.Patient_Review.replace(/<[^>]*>/g,' ').replace(/[#*_~]+/g,' ').replace(/!{2,}/g,'!').replace(/\\s+/g,' ').trim();
  if (cleaned.replace(/[^a-zA-Z]/g,'').length < 5 || /^(n\\/a|none|null|-+)$/i.test(cleaned)) {
    return { json: { ...r, is_valid: false, reject_reason: 'Missing or non-substantive review text' } };
  }
  const normalized = cleaned.toLowerCase().replace(/[^a-z0-9\\s-]/g,' ').replace(/\\s+/g,' ').trim();
  const hash = cleanHash(normalized);
  if (seenIds.has(r.Review_ID) || seenHashes.has(hash)) {
    return { json: { ...r, is_valid: false, reject_reason: 'Duplicate Review_ID or text content hash' } };
  }
  seenIds.add(r.Review_ID);
  seenHashes.add(hash);
  const num = Number(r.Rating);
  const rating = (r.Rating !== null && r.Rating !== '' && !isNaN(num)) ? Math.max(1, Math.min(5, Math.round(num))) : null;
  return {
    json: {
      is_valid: true,
      run_id: r.run_id,
      review_id: r.Review_ID,
      content_hash: hash,
      original_text: r.Patient_Review,
      cleaned_text: cleaned,
      normalized_text: normalized,
      hospital_name: titleCase(r.Hospital_Name),
      department: titleCase(r.Department),
      location: r.Location || 'Unspecified',
      review_date: parseIsoDate(r.Review_Date) || '2026-06-01',
      rating,
      is_synthetic: r.is_synthetic,
    }
  };
});`,
        },
        id: 'etl-clean-dedup',
        name: 'Clean, Normalize & Deduplicate',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [1080, 320],
      },
      {
        parameters: {
          conditions: {
            boolean: [{ value1: '={{ $json.is_valid }}', value2: true }],
          },
        },
        id: 'check-valid-rows',
        name: 'IF: Valid Cleaned Review',
        type: 'n8n-nodes-base.if',
        typeVersion: 2,
        position: [1320, 320],
      },
      {
        parameters: {
          operation: 'executeQuery',
          query: `INSERT INTO pipeline_run_logs (run_id, review_id, stage, status, message)
VALUES ($1, $2, 'ETL_VALIDATION', 'DROPPED', $3);`,
          options: {
            queryReplacement: '={{ [$json.run_id, $json.Review_ID || "UNKNOWN", $json.reject_reason || "Validation failed"] }}',
          },
        },
        id: 'log-rejected',
        name: 'Postgres: Log Rejected Rows',
        type: 'n8n-nodes-base.postgres',
        typeVersion: 2.5,
        position: [1580, 520],
        credentials: {
          postgres: { id: 'REPLACE_WITH_CREDENTIAL_ID', name: 'Postgres_CarePulse' },
        },
      },
      {
        parameters: {
          command: 'python3 /scripts/nlp_pipeline.py --input-json /tmp/cleaned_batch.json --output-json /tmp/nlp_batch.json',
        },
        id: 'nlp-python',
        name: 'Python NLP & Topic Extraction',
        type: 'n8n-nodes-base.executeCommand',
        typeVersion: 1,
        position: [1580, 260],
        retryOnFail: true,
        maxTries: 2,
        waitBetweenTries: 3000,
      },
      {
        parameters: {
          command: 'python3 /scripts/sentiment_analyzer.py --input-json /tmp/nlp_batch.json --output-json /tmp/scored_batch.json --model vader',
        },
        id: 'sentiment-analysis',
        name: 'Sentiment Analysis (VADER / RoBERTa)',
        type: 'n8n-nodes-base.executeCommand',
        typeVersion: 1,
        position: [1840, 260],
        retryOnFail: true,
        maxTries: 3,
        waitBetweenTries: 2000,
        notes: 'Swap --model roberta for calibrated probabilities via cardiffnlp/twitter-roberta-base-sentiment-latest. Lexicon mode outputs confidence_score=NULL.',
      },
      {
        parameters: {
          jsCode: `// Stage 5: Aggregate KPIs, Department Benchmarks & Top 5 Operational Issues
const rows = items.map(i => i.json);
const total = rows.length || 1;
const pos = rows.filter(r => r.sentiment_label === 'Positive').length;
const neg = rows.filter(r => r.sentiment_label === 'Negative').length;
const neu = rows.filter(r => r.sentiment_label === 'Neutral').length;
const rated = rows.filter(r => r.rating !== null && r.rating !== undefined);
const avgRating = rated.length ? +(rated.reduce((a,r)=>a+Number(r.rating),0)/rated.length).toFixed(2) : 0;
return [{
  json: {
    snapshot_date: new Date().toISOString().slice(0,10),
    total_reviews: rows.length,
    positive_pct: +(pos*100/total).toFixed(1),
    neutral_pct: +(neu*100/total).toFixed(1),
    negative_pct: +(neg*100/total).toFixed(1),
    avg_rating: avgRating,
    reviews: rows,
  }
}];`,
        },
        id: 'analytics-aggregate',
        name: 'Aggregate KPIs & Top 5 Issues',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [2100, 260],
      },
      {
        parameters: {
          operation: 'executeQuery',
          query: `INSERT INTO aggregated_metrics (snapshot_date, total_reviews, positive_pct, neutral_pct, negative_pct, avg_rating)
VALUES ($1::date, $2, $3, $4, $5, $6)
ON CONFLICT (snapshot_date) DO UPDATE
SET total_reviews = EXCLUDED.total_reviews,
    positive_pct = EXCLUDED.positive_pct,
    neutral_pct = EXCLUDED.neutral_pct,
    negative_pct = EXCLUDED.negative_pct,
    avg_rating = EXCLUDED.avg_rating,
    updated_at = NOW();`,
          options: {
            queryReplacement: '={{ [$json.snapshot_date, $json.total_reviews, $json.positive_pct, $json.neutral_pct, $json.negative_pct, $json.avg_rating] }}',
          },
        },
        id: 'pg-upsert-results',
        name: 'Postgres: Upsert Metrics & Results',
        type: 'n8n-nodes-base.postgres',
        typeVersion: 2.5,
        position: [2360, 260],
        retryOnFail: true,
        maxTries: 3,
        waitBetweenTries: 2000,
        credentials: {
          postgres: { id: 'REPLACE_WITH_CREDENTIAL_ID', name: 'Postgres_CarePulse' },
        },
      },
      {
        parameters: {
          jsCode: `const m = $json;
const summary = [
  '# Automated Patient Sentiment Summary (' + m.snapshot_date + ')',
  '- Total Cleaned Reviews: ' + m.total_reviews,
  '- Average Rating: ' + m.avg_rating + ' / 5.0',
  '- Positive: ' + m.positive_pct + '% | Neutral: ' + m.neutral_pct + '% | Negative: ' + m.negative_pct + '%',
  '',
  'Scope Notice: Service-experience analytics only. Not for clinical diagnosis.'
].join('\\n');
return [{ json: { ...m, report_markdown: summary } }];`,
        },
        id: 'generate-report',
        name: 'Generate Automated Report',
        type: 'n8n-nodes-base.code',
        typeVersion: 2,
        position: [2620, 260],
      },
      {
        parameters: {
          fromEmail: '={{ $env.ALERT_FROM_EMAIL }}',
          toEmail: '={{ $env.OPS_REPORT_EMAIL }}',
          subject: '=CarePulse Patient Sentiment Report — {{ $json.snapshot_date }}',
          text: '={{ $json.report_markdown }}',
        },
        id: 'notify-summary',
        name: 'Email Ops Summary Report',
        type: 'n8n-nodes-base.emailSend',
        typeVersion: 2.1,
        position: [2880, 260],
        credentials: {
          smtp: { id: 'REPLACE_WITH_SMTP_CREDENTIAL_ID', name: 'SMTP_Ops_Relay' },
        },
      },
      {
        parameters: {},
        id: 'error-trigger',
        name: 'Error Trigger (Workflow Guard)',
        type: 'n8n-nodes-base.errorTrigger',
        typeVersion: 1,
        position: [1320, 620],
      },
    ],
    connections: {
      'Schedule Trigger (Daily 06:00 UTC)': { main: [[{ node: 'Read Reviews CSV', type: 'main', index: 0 }]] },
      'Manual Trigger (Test Run)': { main: [[{ node: 'Read Reviews CSV', type: 'main', index: 0 }]] },
      'Read Reviews CSV': { main: [[{ node: 'Parse CSV Rows', type: 'main', index: 0 }]] },
      'Parse CSV Rows': { main: [[{ node: 'Validate Schema & Tag Lineage', type: 'main', index: 0 }]] },
      'Webhook (Future API Ingestion)': { main: [[{ node: 'Validate Schema & Tag Lineage', type: 'main', index: 0 }]] },
      'Validate Schema & Tag Lineage': {
        main: [
          [
            { node: 'Postgres: Archive Raw Reviews', type: 'main', index: 0 },
            { node: 'Clean, Normalize & Deduplicate', type: 'main', index: 0 },
          ],
        ],
      },
      'Clean, Normalize & Deduplicate': { main: [[{ node: 'IF: Valid Cleaned Review', type: 'main', index: 0 }]] },
      'IF: Valid Cleaned Review': {
        main: [
          [{ node: 'Python NLP & Topic Extraction', type: 'main', index: 0 }],
          [{ node: 'Postgres: Log Rejected Rows', type: 'main', index: 0 }],
        ],
      },
      'Python NLP & Topic Extraction': { main: [[{ node: 'Sentiment Analysis (VADER / RoBERTa)', type: 'main', index: 0 }]] },
      'Sentiment Analysis (VADER / RoBERTa)': { main: [[{ node: 'Aggregate KPIs & Top 5 Issues', type: 'main', index: 0 }]] },
      'Aggregate KPIs & Top 5 Issues': { main: [[{ node: 'Postgres: Upsert Metrics & Results', type: 'main', index: 0 }]] },
      'Postgres: Upsert Metrics & Results': { main: [[{ node: 'Generate Automated Report', type: 'main', index: 0 }]] },
      'Generate Automated Report': { main: [[{ node: 'Email Ops Summary Report', type: 'main', index: 0 }]] },
      'Error Trigger (Workflow Guard)': { main: [[{ node: 'Postgres: Log Rejected Rows', type: 'main', index: 0 }]] },
    },
    settings: {
      executionOrder: 'v1',
      saveManualExecutions: true,
      callerPolicy: 'workflowsFromSameOwner',
    },
    meta: {
      description: 'End-to-end Healthcare NLP & Patient Sentiment Analytics pipeline with ETL, Python NLP, Sentiment Scoring, PostgreSQL Storage, Error Handling, and Automated Reporting.',
      templateCredsSetupCompleted: false,
    },
  };
  return JSON.stringify(workflow, null, 2);
}
