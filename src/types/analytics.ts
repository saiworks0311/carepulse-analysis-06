export type SentimentLabel = 'Positive' | 'Neutral' | 'Negative';

export type TopicName =
  | 'Doctor Behaviour'
  | 'Nursing Services'
  | 'Waiting Time'
  | 'Hospital Cleanliness'
  | 'Billing and Costs'
  | 'Appointment Management'
  | 'Staff Responsiveness'
  | 'Treatment Experience'
  | 'Infrastructure';

export type DataSourceOrigin = 'Synthetic Benchmark' | 'Uploaded CSV' | 'Manual Entry';

export interface RawReview {
  Review_ID: string;
  Patient_Review: string;
  Hospital_Name: string;
  Department: string;
  Review_Date: string;
  Rating: string | number;
  Location: string;
  Data_Source?: DataSourceOrigin;
  isSynthetic?: boolean;
}

export interface RejectedRecord {
  reviewId: string;
  reason: string;
  stage: 'Ingestion Validation' | 'Deduplication' | 'Missing Text Filter';
  rawSnippet: string;
  hospital: string;
}

export interface CleanedReview {
  reviewId: string;
  contentHash: string;
  originalText: string;
  cleanedText: string;
  normalizedText: string;
  hospitalName: string;
  department: string;
  reviewDate: string; // ISO YYYY-MM-DD
  reviewMonth: string; // YYYY-MM
  rating: number | null;
  ratingWasAdjusted: boolean;
  location: string;
  tokens: string[];
  bigrams: string[];
  trigrams: string[];
  topics: TopicName[];
  sentimentLabel: SentimentLabel;
  sentimentScore: number; // -1.00 to +1.00
  confidenceScore: number | null; // Strictly null for non-calibrated lexicon scorers
  sentimentModel: 'Lexicon-VADER-Lite (JS)' | 'Gemini LLM (Structured JSON)';
  sentimentRationale: string;
  ratingSentimentAligned: boolean | null;
  dataSource: DataSourceOrigin;
  isSynthetic: boolean;
  dateStandardized: boolean;
}

export interface PipelineStageLog {
  stageNumber: number;
  stageName: string;
  status: 'completed' | 'warning' | 'error';
  recordsIn: number;
  recordsOut: number;
  droppedOrFlagged: number;
  durationMs: number;
  summary: string;
  details: string[];
}

export interface PipelineRunResult {
  runId: string;
  executedAt: string;
  totalRaw: number;
  totalCleaned: number;
  duplicatesRemoved: number;
  missingTextDropped: number;
  invalidDatesFixed: number;
  ratingsNormalized: number;
  reviews: CleanedReview[];
  rejected: RejectedRecord[];
  stageLogs: PipelineStageLog[];
  analytics: DashboardAnalytics;
  report: AutomatedReport;
  sampleSqlPreview: string;
}

export interface DashboardFilters {
  dateFrom: string;
  dateTo: string;
  hospital: string;
  department: string;
  sentiment: 'All' | SentimentLabel;
  searchQuery: string;
  topic: 'All' | TopicName;
}

export interface SentimentCounts {
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
}

export interface MonthlyTrendPoint {
  month: string;
  label: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  avgScore: number;
  avgRating: number;
  positivePct: number;
  negativePct: number;
}

export interface GroupSentimentRow {
  name: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  positivePct: number;
  negativePct: number;
  neutralPct: number;
  avgRating: number;
  avgScore: number;
}

export interface KeywordCount {
  term: string;
  count: number;
  negativeCount?: number;
  positiveCount?: number;
}

export interface TopicStat {
  topic: TopicName;
  count: number;
  sharePct: number;
  positive: number;
  neutral: number;
  negative: number;
  negativePct: number;
  avgScore: number;
}

export interface RatingSentimentRow {
  rating: string;
  ratingValue: number;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  avgScore: number;
}

export interface OperationalIssue {
  rank: number;
  topic: TopicName;
  negativeCount: number;
  totalMentions: number;
  negativeRatePct: number;
  severityIndex: number; // Weighted frequency × negative rate
  topComplaintTerms: string[];
  affectedDepartments: string[];
  sampleQuote: string;
}

export interface DashboardAnalytics {
  totalReviews: number;
  avgRating: number;
  satisfactionIndex: number; // Net Sentiment Score: Positive% - Negative%
  sentiment: SentimentCounts;
  ratingSentimentCorrelation: number | null;
  alignmentRatePct: number;
  monthlyTrends: MonthlyTrendPoint[];
  byHospital: GroupSentimentRow[];
  byDepartment: GroupSentimentRow[];
  topNegativeKeywords: KeywordCount[];
  topPositiveKeywords: KeywordCount[];
  topBigrams: KeywordCount[];
  topTrigrams: KeywordCount[];
  topicStats: TopicStat[];
  ratingVsSentiment: RatingSentimentRow[];
  topOperationalIssues: OperationalIssue[];
  mostPraisedServices: TopicStat[];
  availableHospitals: string[];
  availableDepartments: string[];
  minDate: string;
  maxDate: string;
}

export interface AutomatedReport {
  generatedAt: string;
  periodLabel: string;
  dataDisclosure: string;
  executiveSummary: string;
  overallMetricsLine: string;
  majorPositiveThemes: string[];
  majorNegativeThemes: string[];
  departmentObservations: string[];
  emergingComplaints: string[];
  recommendations: {
    priority: 'High' | 'Medium' | 'Ongoing';
    area: TopicName;
    action: string;
    expectedImpact: string;
  }[];
  markdown: string;
}

export interface N8nNodeSpec {
  id: string;
  stage: number;
  name: string;
  type: string;
  category: 'Trigger' | 'Ingestion' | 'ETL' | 'NLP' | 'Sentiment' | 'Analytics' | 'Database' | 'Reporting' | 'Error Handling';
  purpose: string;
  inputs: string[];
  outputs: string[];
  keyConfig: string[];
  retryPolicy: string;
  connectionsTo: string[];
  column: number;
  row: number;
}

export interface DeliverableFile {
  id: string;
  filename: string;
  title: string;
  category: 'Workflow' | 'Database' | 'Python NLP' | 'Dataset' | 'Documentation' | 'Report' | 'Dashboard';
  language: 'json' | 'sql' | 'python' | 'csv' | 'markdown' | 'html' | 'text';
  description: string;
  content: string;
}
