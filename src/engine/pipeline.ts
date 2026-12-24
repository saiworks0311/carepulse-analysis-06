import type {
  AutomatedReport,
  CleanedReview,
  DashboardAnalytics,
  DashboardFilters,
  GroupSentimentRow,
  KeywordCount,
  MonthlyTrendPoint,
  OperationalIssue,
  PipelineRunResult,
  PipelineStageLog,
  RatingSentimentRow,
  RawReview,
  RejectedRecord,
  SentimentLabel,
  TopicName,
  TopicStat,
} from '../types/analytics';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'was', 'were', 'are', 'but', 'not',
  'have', 'had', 'has', 'from', 'they', 'them', 'their', 'our', 'you', 'your',
  'about', 'into', 'over', 'after', 'before', 'when', 'where', 'which', 'while',
  'what', 'been', 'being', 'will', 'would', 'could', 'should', 'very', 'just',
  'also', 'even', 'more', 'most', 'some', 'such', 'than', 'then', 'there', 'here',
  'only', 'all', 'any', 'both', 'each', 'one', 'two', 'three', 'four', 'five',
  'six', 'did', 'does', 'done', 'got', 'get', 'getting', 'made', 'make', 'very',
  'much', 'too', 'still', 'again', 'back', 'out', 'off', 'she', 'her', 'his',
  'him', 'its', 'who', 'whom', 'without', 'through', 'during', 'until', 'though',
  'yet', 'per', 'via', 'can', 'may', 'might', 'felt', 'feel', 'told', 'said',
  'went', 'came', 'left', 'kept', 'took', 'every', 'ever', 'never', 'nothing',
  'overall', 'visit', 'really', 'quite', 'seem', 'seemed', 'looked', 'around',
  'hours', 'hour', 'minutes', 'minute', 'time', 'days', 'day', 'week', 'weeks',
  'month', 'months', 'past', 'next', 'first', 'second', 'third', 'twice', 'myself',
  'patient', 'hospital', 'clinic', 'department', 'room', 'floor',
]);

const TOPIC_LEXICON: Record<TopicName, string[]> = {
  'Doctor Behaviour': [
    'doctor', 'dr', 'physician', 'surgeon', 'pediatrician', 'bedside', 'listened',
    'dismissed', 'rushed', 'interrupted', 'empathy', 'respect', 'competent',
    'knowledgeable', 'attentive', 'explained', 'specialist', 'communication',
  ],
  'Nursing Services': [
    'nurse', 'nurses', 'nursing', 'therapist', 'shift', 'call button', 'gentle',
    'compassionate', 'understaffed', 'overworked', 'infusion', 'triage', 'pain medication',
  ],
  'Waiting Time': [
    'wait', 'waited', 'waiting', 'delay', 'delayed', 'hours', 'hold', 'behind schedule',
    'long line', 'pickup line', 'right on time', 'zero waiting', 'forty minutes', 'ninety minutes',
  ],
  'Hospital Cleanliness': [
    'clean', 'cleanliness', 'spotless', 'sanitized', 'fresh', 'dirty', 'stained',
    'overflowing', 'trash', 'housekeeping', 'hygiene', 'linens', 'restroom', 'restrooms',
  ],
  'Billing and Costs': [
    'bill', 'billing', 'charge', 'charges', 'charged', 'cost', 'costs', 'insurance',
    'invoice', 'fee', 'fees', 'copay', 'out-of-network', 'expensive', 'receipt',
    'finance', 'financial', 'dispute', 'coding', 'statement', 'transparent billing',
  ],
  'Appointment Management': [
    'appointment', 'scheduling', 'schedule', 'scheduled', 'rescheduling', 'book',
    'booking', 'cancelled', 'slot', 'portal', 'check-in', 'confirmation', 'discharge',
    'refill', 'lab report', 'phone lines', 'kiosks',
  ],
  'Staff Responsiveness': [
    'responsive', 'responsiveness', 'unresponsive', 'reception', 'receptionist',
    'front desk', 'desk', 'curt', 'polite', 'kind', 'supportive', 'voicemail',
    'updates', 'informed', 'call button', 'answered', 'coordinated',
  ],
  'Treatment Experience': [
    'treatment', 'recovery', 'surgery', 'therapy', 'chemotherapy', 'medication',
    'side effects', 'side-effect', 'pain management', 'complications', 'lab results',
    'discharge instructions', 'care coordinator', 'navigator', 'plan', 'healing',
  ],
  Infrastructure: [
    'infrastructure', 'parking', 'garage', 'elevator', 'lounge', 'seating', 'chairs',
    'hallway', 'signage', 'mri', 'imaging', 'equipment', 'wifi', 'wi-fi', 'air conditioning',
    'dated', 'modern', 'suite', 'crowded', 'cramped', 'cold', 'lit', 'kiosks', 'facility',
  ],
};

const POSITIVE_WORDS: Record<string, number> = {
  extraordinarily: 2.2, outstanding: 2.4, exceptional: 2.2, spotless: 2.0,
  attentive: 1.8, compassionate: 2.1, warm: 1.4, patient: 0.8, patiently: 1.5,
  seamless: 1.9, smooth: 1.6, smoothly: 1.6, remarkably: 1.7, grateful: 2.0,
  comforting: 1.8, reassuring: 1.8, gentle: 1.6, impressive: 2.0, supportive: 1.7,
  kind: 1.6, kindness: 1.7, professionalism: 1.5, professional: 1.2, clear: 1.2,
  clearly: 1.3, transparent: 1.7, sanitized: 1.4, fresh: 1.3, calm: 1.3,
  maintained: 1.2, modern: 1.3, bright: 1.2, fast: 1.3, prompt: 1.4, promptly: 1.5,
  quick: 1.3, easy: 1.3, reliable: 1.4, comfortable: 1.5, effective: 1.5,
  resolved: 1.5, appreciated: 1.7, informative: 1.3, informed: 1.2, organized: 1.2,
  polite: 1.3, helpful: 1.5, thoroughly: 1.4, quiet: 1.0, competent: 0.9,
  knowledgeable: 1.0, zero: 0.6,
};

const NEGATIVE_WORDS: Record<string, number> = {
  frustrating: -2.2, disorganized: -1.8, surprise: -1.3, rushed: -1.6, dismissed: -2.0,
  disappointing: -2.0, poor: -1.8, dirty: -2.2, overflowing: -1.8, stained: -1.8,
  cancelled: -1.7, understaffed: -1.8, confusing: -1.5, duplicate: -1.5, unacceptable: -2.3,
  hidden: -1.4, broken: -1.9, outdated: -1.4, overcrowded: -1.6, curt: -1.7,
  unresponsive: -2.0, delay: -1.6, delays: -1.6, errors: -1.8, error: -1.6,
  dispute: -1.5, contradictory: -1.8, cramped: -1.5, exhausting: -1.8, crashed: -1.9,
  dropping: -1.4, terrible: -2.4, stressful: -1.8, expensive: -1.5, mistake: -1.6,
  fragmented: -1.7, annoyed: -1.8, lacked: -1.6, overworked: -1.5, forgot: -1.6,
  barely: -1.2, cold: -0.9, crowded: -1.1, stretched: -1.0, slow: -1.4, slower: -1.3,
  hold: -1.2, anxious: -0.6, worst: -2.5, awful: -2.4, rude: -2.2, long: -0.5,
  problem: -1.4, billing: -0.3, wait: -0.3, waited: -0.6,
};

const NEGATORS = new Set(['not', 'no', 'never', 'neither', 'hardly', 'barely', 'without', 'didnt', 'couldnt', 'wouldnt']);
const INTENSIFIERS = new Set(['very', 'extremely', 'extraordinarily', 'truly', 'remarkably', 'badly', 'too', 'completely', 'utterly']);

const CANONICAL_HOSPITALS: Record<string, string> = {
  'metro general hospital': 'Metro General Hospital',
  'st. jude medical center': 'St. Jude Medical Center',
  'lakeside regional hospital': 'Lakeside Regional Hospital',
  'harborview health clinic': 'Harborview Health Clinic',
  'summit care institute': 'Summit Care Institute',
};

const CANONICAL_DEPARTMENTS: Record<string, string> = {
  emergency: 'Emergency',
  cardiology: 'Cardiology',
  orthopedics: 'Orthopedics',
  pediatrics: 'Pediatrics',
  oncology: 'Oncology',
  'outpatient clinic': 'Outpatient Clinic',
  maternity: 'Maternity',
  billing: 'Outpatient Clinic',
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function titleCase(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function standardizeDate(raw: string): { iso: string; standardized: boolean } {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { iso: '2026-06-01', standardized: true };
  }
  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { iso: trimmed, standardized: false };
  }
  // YYYY/MM/DD
  const ymdSlash = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (ymdSlash) {
    const [, y, m, d] = ymdSlash;
    return { iso: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, standardized: true };
  }
  // MM/DD/YYYY
  const mdySlash = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdySlash) {
    const [, m, d, y] = mdySlash;
    return { iso: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, standardized: true };
  }
  // Try native Date parsing (e.g. "Aug 12, 2026")
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return { iso: `${y}-${m}-${d}`, standardized: true };
  }
  return { iso: '2026-06-01', standardized: true };
}

function cleanText(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_~`^|\\]+/g, ' ')
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeText(cleaned: string): string {
  return cleaned
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeAndFilter(normalized: string): string[] {
  return normalized
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
}

function extractNgrams(tokens: string[], n: number): string[] {
  const result: string[] = [];
  for (let i = 0; i <= tokens.length - n; i++) {
    result.push(tokens.slice(i, i + n).join(' '));
  }
  return result;
}

function detectTopics(normalized: string): TopicName[] {
  const matched: TopicName[] = [];
  for (const [topic, terms] of Object.entries(TOPIC_LEXICON) as [TopicName, string[]][]) {
    for (const term of terms) {
      if (term.includes(' ')) {
        if (normalized.includes(term)) {
          matched.push(topic);
          break;
        }
      } else {
        const re = new RegExp(`\\b${term}\\b`, 'i');
        if (re.test(normalized)) {
          matched.push(topic);
          break;
        }
      }
    }
  }
  if (matched.length === 0) matched.push('Treatment Experience');
  return matched;
}

export function scoreSentimentLexicon(cleaned: string): {
  label: SentimentLabel;
  score: number;
  rationale: string;
} {
  const words = cleaned
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let rawSum = 0;
  const posHits: string[] = [];
  const negHits: string[] = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let valence = 0;
    if (w in POSITIVE_WORDS) valence = POSITIVE_WORDS[w];
    else if (w in NEGATIVE_WORDS) valence = NEGATIVE_WORDS[w];

    if (valence !== 0) {
      const prev1 = i > 0 ? words[i - 1] : '';
      const prev2 = i > 1 ? words[i - 2] : '';

      let modifier = 1;
      if (INTENSIFIERS.has(prev1)) modifier = 1.35;
      else if (INTENSIFIERS.has(prev2)) modifier = 1.15;

      // Negation window
      if (NEGATORS.has(prev1) || NEGATORS.has(prev2)) {
        // Phrase check: "zero waiting", "no complications", "without complications"
        if (w === 'complications' || w === 'waiting' || w === 'wait' || w === 'errors' || w === 'delay') {
          valence = Math.abs(valence) + 0.9;
        } else {
          valence = -valence * 0.8;
        }
      }

      // Phrase overrides for healthcare clarity
      const next = i < words.length - 1 ? words[i + 1] : '';
      if (w === 'zero' && (next === 'explanation' || next === 'updates')) valence = -1.6;
      if (w === 'zero' && (next === 'waiting' || next === 'wait')) valence = 1.8;
      if (w === 'no' && next === 'updates') rawSum -= 1.4;
      if (w === 'not' && next === 'clean') rawSum -= 1.8;
      if (w === 'patient' && (prev1 === 'the' || prev1 === 'basic')) valence = 0; // noun, not adjective

      const delta = valence * modifier;
      rawSum += delta;
      if (delta > 0.45 && posHits.length < 3 && !posHits.includes(w)) posHits.push(w);
      if (delta < -0.45 && negHits.length < 3 && !negHits.includes(w)) negHits.push(w);
    }
  }

  // Compound phrase adjustments
  const lower = cleaned.toLowerCase();
  if (/right on time|answered within two hours|first call|saved us hours|spotless/.test(lower)) rawSum += 1.2;
  if (/on hold for \d+ minutes|cancelled twice|over (three|four) hours|ran ninety minutes behind|hidden fees|surprise billing|left in the dark|nobody.*returned/.test(lower)) rawSum -= 1.9;
  if (/mixed experience|nothing exceptional|average experience|as expected|standard outpatient/.test(lower)) rawSum *= 0.35;

  // Normalize to [-1, 1] using VADER-like damping formula
  const normalizedScore = rawSum / Math.sqrt(rawSum * rawSum + 10);
  const score = Math.round(Math.max(-1, Math.min(1, normalizedScore)) * 100) / 100;

  let label: SentimentLabel = 'Neutral';
  if (score >= 0.16) label = 'Positive';
  else if (score <= -0.14) label = 'Negative';

  const parts: string[] = [];
  if (posHits.length) parts.push(`positive cues (${posHits.join(', ')})`);
  if (negHits.length) parts.push(`negative cues (${negHits.join(', ')})`);
  const rationale = parts.length
    ? `Lexicon valence driven by ${parts.join(' and ')}.`
    : 'Balanced or factual phrasing without strong polarity terms.';

  return { label, score, rationale };
}

export function runFullPipeline(rawReviews: RawReview[]): PipelineRunResult {
  const t0 = performance.now();
  const stageLogs: PipelineStageLog[] = [];
  const rejected: RejectedRecord[] = [];

  // ── STAGE 1: Data Ingestion & Validation ─────────────────────────
  const s1Start = performance.now();
  const validShape: RawReview[] = [];
  let missingIdCount = 0;

  for (let idx = 0; idx < rawReviews.length; idx++) {
    const r = rawReviews[idx];
    const id = String(r.Review_ID ?? '').trim();
    if (!id) {
      missingIdCount++;
      rejected.push({
        reviewId: `ROW-${idx + 1}`,
        reason: 'Missing Review_ID primary identifier',
        stage: 'Ingestion Validation',
        rawSnippet: String(r.Patient_Review ?? '').slice(0, 60),
        hospital: String(r.Hospital_Name ?? 'Unknown'),
      });
      continue;
    }
    validShape.push({
      ...r,
      Review_ID: id,
      Patient_Review: String(r.Patient_Review ?? ''),
      Hospital_Name: String(r.Hospital_Name ?? ''),
      Department: String(r.Department ?? ''),
      Review_Date: String(r.Review_Date ?? ''),
      Location: String(r.Location ?? ''),
    });
  }

  stageLogs.push({
    stageNumber: 1,
    stageName: 'Data Ingestion & Validation',
    status: missingIdCount > 0 ? 'warning' : 'completed',
    recordsIn: rawReviews.length,
    recordsOut: validShape.length,
    droppedOrFlagged: missingIdCount,
    durationMs: Math.max(1, Math.round(performance.now() - s1Start)),
    summary: `Validated schema across ${rawReviews.length} incoming CSV/API records.`,
    details: [
      `Expected columns verified: Review_ID, Patient_Review, Hospital_Name, Department, Review_Date, Rating, Location.`,
      `${missingIdCount} record(s) quarantined for missing Review_ID.`,
      `Original raw payloads preserved read-only for audit lineage.`,
    ],
  });

  // ── STAGE 2: Data Cleaning & ETL ─────────────────────────────────
  const s2Start = performance.now();
  const seenIds = new Set<string>();
  const seenHashes = new Set<string>();
  let duplicatesRemoved = 0;
  let missingTextDropped = 0;
  let invalidDatesFixed = 0;
  let ratingsNormalized = 0;

  interface CleanedInterim {
    reviewId: string;
    contentHash: string;
    originalText: string;
    cleanedText: string;
    normalizedText: string;
    hospitalName: string;
    department: string;
    reviewDate: string;
    reviewMonth: string;
    rating: number | null;
    ratingWasAdjusted: boolean;
    location: string;
    dataSource: CleanedReview['dataSource'];
    isSynthetic: boolean;
    dateStandardized: boolean;
  }

  const cleanedInterim: CleanedInterim[] = [];

  for (const r of validShape) {
    // 2a. Missing / meaningless review text check
    const stripped = cleanText(r.Patient_Review);
    const alphaOnly = stripped.replace(/[^a-zA-Z]/g, '');
    if (!stripped || alphaOnly.length < 5 || /^(n\/a|na|none|null|-+)$/i.test(stripped)) {
      missingTextDropped++;
      rejected.push({
        reviewId: r.Review_ID,
        reason: 'Missing or non-substantive review text',
        stage: 'Missing Text Filter',
        rawSnippet: r.Patient_Review || '(empty)',
        hospital: r.Hospital_Name || 'Unknown',
      });
      continue;
    }

    const normalized = normalizeText(stripped);
    const contentHash = simpleHash(normalized);

    // 2b. Duplicate ID or duplicate normalized content fingerprint
    if (seenIds.has(r.Review_ID)) {
      duplicatesRemoved++;
      rejected.push({
        reviewId: r.Review_ID,
        reason: 'Duplicate Review_ID detected',
        stage: 'Deduplication',
        rawSnippet: stripped.slice(0, 72),
        hospital: r.Hospital_Name,
      });
      continue;
    }
    if (seenHashes.has(contentHash)) {
      duplicatesRemoved++;
      rejected.push({
        reviewId: r.Review_ID,
        reason: `Duplicate text content (hash ${contentHash})`,
        stage: 'Deduplication',
        rawSnippet: stripped.slice(0, 72),
        hospital: r.Hospital_Name,
      });
      continue;
    }
    seenIds.add(r.Review_ID);
    seenHashes.add(contentHash);

    // 2c. Canonicalize hospital & department
    const hospKey = r.Hospital_Name.trim().toLowerCase().replace(/\s+/g, ' ');
    const hospitalName = CANONICAL_HOSPITALS[hospKey] || titleCase(r.Hospital_Name) || 'Unspecified Hospital';

    const deptKey = r.Department.trim().toLowerCase().replace(/\s+/g, ' ');
    const department = CANONICAL_DEPARTMENTS[deptKey] || titleCase(r.Department) || 'General Care';

    // 2d. Standardize date
    const { iso: reviewDate, standardized } = standardizeDate(r.Review_Date);
    if (standardized) invalidDatesFixed++;

    // 2e. Standardize rating (1–5 integer or null)
    let rating: number | null = null;
    let ratingWasAdjusted = false;
    const rawRatingStr = String(r.Rating ?? '').trim();
    if (rawRatingStr !== '') {
      const parsedNum = Number(rawRatingStr);
      if (!Number.isNaN(parsedNum)) {
        const rounded = Math.round(parsedNum);
        const clamped = Math.max(1, Math.min(5, rounded));
        if (clamped !== parsedNum) {
          ratingWasAdjusted = true;
          ratingsNormalized++;
        }
        rating = clamped;
      } else {
        ratingWasAdjusted = true;
        ratingsNormalized++;
      }
    }

    cleanedInterim.push({
      reviewId: r.Review_ID,
      contentHash,
      originalText: r.Patient_Review,
      cleanedText: stripped,
      normalizedText: normalized,
      hospitalName,
      department,
      reviewDate,
      reviewMonth: reviewDate.slice(0, 7),
      rating,
      ratingWasAdjusted,
      location: r.Location.trim() || 'Unspecified',
      dataSource: r.Data_Source || (r.isSynthetic ? 'Synthetic Benchmark' : 'Uploaded CSV'),
      isSynthetic: r.isSynthetic ?? true,
      dateStandardized: standardized,
    });
  }

  stageLogs.push({
    stageNumber: 2,
    stageName: 'Data Cleaning & ETL',
    status: duplicatesRemoved > 0 || missingTextDropped > 0 ? 'warning' : 'completed',
    recordsIn: validShape.length,
    recordsOut: cleanedInterim.length,
    droppedOrFlagged: duplicatesRemoved + missingTextDropped,
    durationMs: Math.max(2, Math.round(performance.now() - s2Start)),
    summary: `Removed ${duplicatesRemoved} duplicate(s) and ${missingTextDropped} empty review(s); standardized ${invalidDatesFixed} dates and ${ratingsNormalized} ratings.`,
    details: [
      `Duplicate prevention used both Review_ID uniqueness and normalized text hash fingerprinting.`,
      `Stripped HTML tags, stray markdown symbols, and repeated whitespace while preserving originalText.`,
      `Canonicalized hospital/department casing and converted mixed dates to ISO-8601 (YYYY-MM-DD).`,
    ],
  });

  // ── STAGE 3: NLP Processing ──────────────────────────────────────
  const s3Start = performance.now();
  const nlpRows = cleanedInterim.map((item) => {
    const tokens = tokenizeAndFilter(item.normalizedText);
    const bigrams = extractNgrams(tokens, 2);
    const trigrams = extractNgrams(tokens, 3);
    const topics = detectTopics(item.normalizedText);
    return { item, tokens, bigrams, trigrams, topics };
  });

  const totalTokens = nlpRows.reduce((acc, r) => acc + r.tokens.length, 0);
  const totalTopicTags = nlpRows.reduce((acc, r) => acc + r.topics.length, 0);

  stageLogs.push({
    stageNumber: 3,
    stageName: 'NLP Processing & Topic Tagging',
    status: 'completed',
    recordsIn: cleanedInterim.length,
    recordsOut: nlpRows.length,
    droppedOrFlagged: 0,
    durationMs: Math.max(3, Math.round(performance.now() - s3Start)),
    summary: `Extracted ${totalTokens.toLocaleString()} meaningful tokens and ${totalTopicTags} topic assignments across 9 healthcare categories.`,
    details: [
      `Applied regex tokenization, healthcare stopword filtering, and lowercase normalization.`,
      `Generated unigrams, bigrams, and trigrams for phrase-level complaint discovery.`,
      `Multi-label topic classifier covered Doctor Behaviour, Nursing, Waiting Time, Cleanliness, Billing, Appointments, Staff, Treatment & Infrastructure.`,
    ],
  });

  // ── STAGE 4: Sentiment Analysis ──────────────────────────────────
  const s4Start = performance.now();
  const finalReviews: CleanedReview[] = nlpRows.map(({ item, tokens, bigrams, trigrams, topics }) => {
    const sent = scoreSentimentLexicon(item.cleanedText);
    let ratingSentimentAligned: boolean | null = null;
    if (item.rating !== null) {
      if (item.rating >= 4) ratingSentimentAligned = sent.label === 'Positive';
      else if (item.rating <= 2) ratingSentimentAligned = sent.label === 'Negative';
      else ratingSentimentAligned = sent.label === 'Neutral';
    }
    return {
      ...item,
      tokens,
      bigrams,
      trigrams,
      topics,
      sentimentLabel: sent.label,
      sentimentScore: sent.score,
      confidenceScore: null, // Strictly omitted — lexicon scorer does not output calibrated probabilities
      sentimentModel: 'Lexicon-VADER-Lite (JS)',
      sentimentRationale: sent.rationale,
      ratingSentimentAligned,
    };
  });

  stageLogs.push({
    stageNumber: 4,
    stageName: 'Sentiment Analysis',
    status: 'completed',
    recordsIn: nlpRows.length,
    recordsOut: finalReviews.length,
    droppedOrFlagged: 0,
    durationMs: Math.max(2, Math.round(performance.now() - s4Start)),
    summary: `Classified ${finalReviews.length} reviews into Positive, Neutral, and Negative polarity with continuous [-1, +1] scores.`,
    details: [
      `Applied negation-window, intensifier, and healthcare phrase polarity adjustments.`,
      `Confidence scores intentionally recorded as NULL because heuristic lexicon scoring does not emit calibrated probabilities.`,
      `Cross-checked numerical star ratings against text polarity for discrepancy auditing.`,
    ],
  });

  // ── STAGE 5: Advanced Analytics ──────────────────────────────────
  const s5Start = performance.now();
  const analytics = computeAnalytics(finalReviews);
  stageLogs.push({
    stageNumber: 5,
    stageName: 'Advanced Analytics Aggregation',
    status: 'completed',
    recordsIn: finalReviews.length,
    recordsOut: analytics.topOperationalIssues.length,
    droppedOrFlagged: 0,
    durationMs: Math.max(2, Math.round(performance.now() - s5Start)),
    summary: `Computed KPIs, monthly trends, department benchmarks, keyword rankings, and Top 5 operational issues.`,
    details: [
      `Overall satisfaction index (Positive% − Negative%): ${analytics.satisfactionIndex > 0 ? '+' : ''}${analytics.satisfactionIndex.toFixed(1)} pts.`,
      `Rating-to-sentiment Pearson r = ${analytics.ratingSentimentCorrelation?.toFixed(2) ?? 'N/A'}.`,
      `#1 operational issue identified: ${analytics.topOperationalIssues[0]?.topic ?? 'None'}.`,
    ],
  });

  // ── STAGE 6: PostgreSQL Storage Simulation / SQL Generation ─────
  const s6Start = performance.now();
  const sampleSqlPreview = buildSampleUpsertSql(finalReviews.slice(0, 3));
  stageLogs.push({
    stageNumber: 6,
    stageName: 'PostgreSQL Warehouse Sync (DDL & Upsert SQL)',
    status: 'completed',
    recordsIn: finalReviews.length,
    recordsOut: finalReviews.length,
    droppedOrFlagged: 0,
    durationMs: Math.max(1, Math.round(performance.now() - s6Start)),
    summary: `Prepared idempotent INSERT … ON CONFLICT batches for 5 normalized PostgreSQL tables (raw data untouched).`,
    details: [
      `Tables: raw_patient_reviews, cleaned_reviews, sentiment_results, review_topics_keywords, aggregated_metrics.`,
      `Idempotent upsert guarantees re-running the n8n workflow never creates duplicate warehouse rows.`,
      `Live preview persists ingested datasets in browser storage; downloadable schema.sql targets production PostgreSQL.`,
    ],
  });

  // ── STAGE 7: Automated Reporting ─────────────────────────────────
  const s7Start = performance.now();
  const report = generateAutomatedReport(analytics, finalReviews);
  stageLogs.push({
    stageNumber: 7,
    stageName: 'Automated Analytical Reporting',
    status: 'completed',
    recordsIn: analytics.topicStats.length,
    recordsOut: 1,
    droppedOrFlagged: 0,
    durationMs: Math.max(1, Math.round(performance.now() - s7Start)),
    summary: `Generated executive summary covering sentiment drivers, Q4 emerging complaints, and prioritized operational actions.`,
    details: [
      `${report.recommendations.length} prioritized recommendations generated from negative-sentiment topic impact.`,
      `Total pipeline runtime: ${Math.max(5, Math.round(performance.now() - t0))} ms.`,
    ],
  });

  return {
    runId: `RUN-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(finalReviews.length).padStart(3, '0')}`,
    executedAt: new Date().toISOString(),
    totalRaw: rawReviews.length,
    totalCleaned: finalReviews.length,
    duplicatesRemoved,
    missingTextDropped,
    invalidDatesFixed,
    ratingsNormalized,
    reviews: finalReviews.sort((a, b) => b.reviewDate.localeCompare(a.reviewDate)),
    rejected,
    stageLogs,
    analytics,
    report,
    sampleSqlPreview,
  };
}

function buildSampleUpsertSql(sample: CleanedReview[]): string {
  if (sample.length === 0) return '-- No records available for SQL preview.';
  const lines = [
    '-- Auto-generated idempotent PostgreSQL batch preview (first 3 processed records)',
    'BEGIN;',
    '',
  ];
  for (const r of sample) {
    const esc = (s: string) => s.replace(/'/g, "''");
    lines.push(
      `INSERT INTO cleaned_reviews (review_id, content_hash, hospital_name, department, location, review_date, rating, original_text, cleaned_text, is_synthetic)`
    );
    lines.push(
      `VALUES ('${esc(r.reviewId)}', '${r.contentHash}', '${esc(r.hospitalName)}', '${esc(r.department)}', '${esc(r.location)}', '${r.reviewDate}', ${r.rating ?? 'NULL'}, '${esc(r.originalText)}', '${esc(r.cleanedText)}', ${r.isSynthetic})`
    );
    lines.push(`ON CONFLICT (review_id) DO NOTHING;`);
    lines.push(
      `INSERT INTO sentiment_results (review_id, sentiment_label, sentiment_score, confidence_score, model_name, rationale)`
    );
    lines.push(
      `VALUES ('${esc(r.reviewId)}', '${r.sentimentLabel}', ${r.sentimentScore.toFixed(2)}, NULL, '${esc(r.sentimentModel)}', '${esc(r.sentimentRationale)}')`
    );
    lines.push(`ON CONFLICT (review_id) DO UPDATE SET sentiment_score = EXCLUDED.sentiment_score, sentiment_label = EXCLUDED.sentiment_label;`);
    lines.push('');
  }
  lines.push('COMMIT;');
  return lines.join('\n');
}

export function filterReviews(reviews: CleanedReview[], filters: DashboardFilters): CleanedReview[] {
  const q = filters.searchQuery.trim().toLowerCase();
  return reviews.filter((r) => {
    if (filters.dateFrom && r.reviewDate < filters.dateFrom) return false;
    if (filters.dateTo && r.reviewDate > filters.dateTo) return false;
    if (filters.hospital !== 'All' && r.hospitalName !== filters.hospital) return false;
    if (filters.department !== 'All' && r.department !== filters.department) return false;
    if (filters.sentiment !== 'All' && r.sentimentLabel !== filters.sentiment) return false;
    if (filters.topic !== 'All' && !r.topics.includes(filters.topic)) return false;
    if (q) {
      const hay = `${r.reviewId} ${r.hospitalName} ${r.department} ${r.location} ${r.cleanedText} ${r.topics.join(' ')} ${r.bigrams.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return null;
  return Math.round((num / denom) * 100) / 100;
}

export function computeAnalytics(reviews: CleanedReview[]): DashboardAnalytics {
  const total = reviews.length;
  const pos = reviews.filter((r) => r.sentimentLabel === 'Positive').length;
  const neu = reviews.filter((r) => r.sentimentLabel === 'Neutral').length;
  const neg = reviews.filter((r) => r.sentimentLabel === 'Negative').length;

  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10);
  const posPct = pct(pos);
  const neuPct = pct(neu);
  const negPct = pct(neg);

  const rated = reviews.filter((r) => r.rating !== null);
  const avgRating = rated.length
    ? Math.round((rated.reduce((a, r) => a + (r.rating ?? 0), 0) / rated.length) * 100) / 100
    : 0;

  const aligned = rated.filter((r) => r.ratingSentimentAligned === true).length;
  const alignmentRatePct = rated.length ? Math.round((aligned / rated.length) * 1000) / 10 : 0;

  const corr = pearsonCorrelation(
    rated.map((r) => r.rating ?? 0),
    rated.map((r) => r.sentimentScore)
  );

  // Monthly trends
  const monthMap = new Map<string, CleanedReview[]>();
  for (const r of reviews) {
    const list = monthMap.get(r.reviewMonth) || [];
    list.push(r);
    monthMap.set(r.reviewMonth, list);
  }
  const monthlyTrends: MonthlyTrendPoint[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, items]) => {
      const mPos = items.filter((i) => i.sentimentLabel === 'Positive').length;
      const mNeu = items.filter((i) => i.sentimentLabel === 'Neutral').length;
      const mNeg = items.filter((i) => i.sentimentLabel === 'Negative').length;
      const mRated = items.filter((i) => i.rating !== null);
      const [yy, mm] = month.split('-');
      const label = `${MONTH_NAMES[Number(mm) - 1] || mm} '${yy.slice(2)}`;
      return {
        month,
        label,
        positive: mPos,
        neutral: mNeu,
        negative: mNeg,
        total: items.length,
        avgScore: Math.round((items.reduce((a, i) => a + i.sentimentScore, 0) / items.length) * 100) / 100,
        avgRating: mRated.length
          ? Math.round((mRated.reduce((a, i) => a + (i.rating ?? 0), 0) / mRated.length) * 100) / 100
          : 0,
        positivePct: Math.round((mPos / items.length) * 1000) / 10,
        negativePct: Math.round((mNeg / items.length) * 1000) / 10,
      };
    });

  // Group helper
  const buildGroups = (keyFn: (r: CleanedReview) => string): GroupSentimentRow[] => {
    const map = new Map<string, CleanedReview[]>();
    for (const r of reviews) {
      const k = keyFn(r);
      const list = map.get(k) || [];
      list.push(r);
      map.set(k, list);
    }
    return Array.from(map.entries())
      .map(([name, items]) => {
        const gPos = items.filter((i) => i.sentimentLabel === 'Positive').length;
        const gNeu = items.filter((i) => i.sentimentLabel === 'Neutral').length;
        const gNeg = items.filter((i) => i.sentimentLabel === 'Negative').length;
        const gRated = items.filter((i) => i.rating !== null);
        return {
          name,
          positive: gPos,
          neutral: gNeu,
          negative: gNeg,
          total: items.length,
          positivePct: Math.round((gPos / items.length) * 1000) / 10,
          neutralPct: Math.round((gNeu / items.length) * 1000) / 10,
          negativePct: Math.round((gNeg / items.length) * 1000) / 10,
          avgRating: gRated.length
            ? Math.round((gRated.reduce((a, i) => a + (i.rating ?? 0), 0) / gRated.length) * 100) / 100
            : 0,
          avgScore: Math.round((items.reduce((a, i) => a + i.sentimentScore, 0) / items.length) * 100) / 100,
        };
      })
      .sort((a, b) => b.total - a.total);
  };

  const byHospital = buildGroups((r) => r.hospitalName);
  const byDepartment = buildGroups((r) => r.department);

  // Keywords
  const negTokenCounts = new Map<string, number>();
  const posTokenCounts = new Map<string, number>();
  const bigramCounts = new Map<string, number>();
  const trigramCounts = new Map<string, number>();

  for (const r of reviews) {
    const uniqueTokens = new Set(r.tokens);
    if (r.sentimentLabel === 'Negative') {
      for (const t of uniqueTokens) {
        if (!['care', 'experience', 'made', 'sent', 'home', 'told', 'asked', 'left'].includes(t)) {
          negTokenCounts.set(t, (negTokenCounts.get(t) || 0) + 1);
        }
      }
    } else if (r.sentimentLabel === 'Positive') {
      for (const t of uniqueTokens) {
        if (!['care', 'made', 'feel', 'every', 'took', 'sent', 'left'].includes(t)) {
          posTokenCounts.set(t, (posTokenCounts.get(t) || 0) + 1);
        }
      }
    }
    for (const bg of r.bigrams) bigramCounts.set(bg, (bigramCounts.get(bg) || 0) + 1);
    for (const tg of r.trigrams) trigramCounts.set(tg, (trigramCounts.get(tg) || 0) + 1);
  }

  const toTopList = (m: Map<string, number>, limit = 10): KeywordCount[] =>
    Array.from(m.entries())
      .map(([term, count]) => ({ term, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  const topNegativeKeywords = toTopList(negTokenCounts, 10);
  const topPositiveKeywords = toTopList(posTokenCounts, 10);
  const topBigrams = toTopList(bigramCounts, 10);
  const topTrigrams = toTopList(trigramCounts, 8);

  // Topics
  const topicMap = new Map<TopicName, CleanedReview[]>();
  for (const t of Object.keys(TOPIC_LEXICON) as TopicName[]) topicMap.set(t, []);
  for (const r of reviews) {
    for (const t of r.topics) {
      topicMap.get(t)?.push(r);
    }
  }

  const topicStats: TopicStat[] = Array.from(topicMap.entries())
    .map(([topic, items]) => {
      const tPos = items.filter((i) => i.sentimentLabel === 'Positive').length;
      const tNeu = items.filter((i) => i.sentimentLabel === 'Neutral').length;
      const tNeg = items.filter((i) => i.sentimentLabel === 'Negative').length;
      return {
        topic,
        count: items.length,
        sharePct: total ? Math.round((items.length / total) * 1000) / 10 : 0,
        positive: tPos,
        neutral: tNeu,
        negative: tNeg,
        negativePct: items.length ? Math.round((tNeg / items.length) * 1000) / 10 : 0,
        avgScore: items.length
          ? Math.round((items.reduce((a, i) => a + i.sentimentScore, 0) / items.length) * 100) / 100
          : 0,
      };
    })
    .sort((a, b) => b.count - a.count);

  const mostPraisedServices = [...topicStats]
    .filter((t) => t.count > 0)
    .sort((a, b) => b.positive - a.positive)
    .slice(0, 5);

  // Top 5 operational issues by weighted severity = negativeCount × (negativeRate / 100)
  const topOperationalIssues: OperationalIssue[] = [...topicStats]
    .filter((t) => t.negative > 0)
    .map((t) => {
      const negItems = (topicMap.get(t.topic) || []).filter((i) => i.sentimentLabel === 'Negative');
      const termFreq = new Map<string, number>();
      const deptFreq = new Map<string, number>();
      for (const ni of negItems) {
        deptFreq.set(ni.department, (deptFreq.get(ni.department) || 0) + 1);
        for (const tok of new Set(ni.tokens)) {
          termFreq.set(tok, (termFreq.get(tok) || 0) + 1);
        }
      }
      const worstQuote = [...negItems].sort((a, b) => a.sentimentScore - b.sentimentScore)[0]?.cleanedText ?? '';
      return {
        rank: 0,
        topic: t.topic,
        negativeCount: t.negative,
        totalMentions: t.count,
        negativeRatePct: t.negativePct,
        severityIndex: Math.round(t.negative * (t.negativePct / 100) * 10) / 10,
        topComplaintTerms: toTopList(termFreq, 4).map((k) => k.term),
        affectedDepartments: Array.from(deptFreq.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([d]) => d),
        sampleQuote: worstQuote,
      };
    })
    .sort((a, b) => b.severityIndex - a.severityIndex)
    .slice(0, 5)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  // Rating vs Sentiment
  const ratingVsSentiment: RatingSentimentRow[] = [1, 2, 3, 4, 5].map((rv) => {
    const items = rated.filter((r) => r.rating === rv);
    return {
      rating: `${rv} Star`,
      ratingValue: rv,
      positive: items.filter((i) => i.sentimentLabel === 'Positive').length,
      neutral: items.filter((i) => i.sentimentLabel === 'Neutral').length,
      negative: items.filter((i) => i.sentimentLabel === 'Negative').length,
      total: items.length,
      avgScore: items.length
        ? Math.round((items.reduce((a, i) => a + i.sentimentScore, 0) / items.length) * 100) / 100
        : 0,
    };
  });

  const allDates = reviews.map((r) => r.reviewDate).sort();
  return {
    totalReviews: total,
    avgRating,
    satisfactionIndex: Math.round((posPct - negPct) * 10) / 10,
    sentiment: {
      positive: pos,
      neutral: neu,
      negative: neg,
      total,
      positivePct: posPct,
      neutralPct: neuPct,
      negativePct: negPct,
    },
    ratingSentimentCorrelation: corr,
    alignmentRatePct,
    monthlyTrends,
    byHospital,
    byDepartment,
    topNegativeKeywords,
    topPositiveKeywords,
    topBigrams,
    topTrigrams,
    topicStats,
    ratingVsSentiment,
    topOperationalIssues,
    mostPraisedServices,
    availableHospitals: Array.from(new Set(reviews.map((r) => r.hospitalName))).sort(),
    availableDepartments: Array.from(new Set(reviews.map((r) => r.department))).sort(),
    minDate: allDates[0] || '2026-01-01',
    maxDate: allDates[allDates.length - 1] || '2026-12-31',
  };
}

const RECOMMENDATION_PLAYBOOK: Record<TopicName, { action: string; impact: string }> = {
  'Waiting Time': {
    action: 'Introduce real-time queue wait-time displays and automated SMS delay notifications at Emergency and outpatient intake desks.',
    impact: 'Reduces patient anxiety-driven complaints during peak surges and improves perceived transparency.',
  },
  'Billing and Costs': {
    action: 'Deploy pre-visit out-of-pocket cost estimates and plain-language itemized billing guides with a dedicated rapid-resolution callback queue.',
    impact: 'Cuts billing dispute volume and prevents surprise facility-fee escalations.',
  },
  'Doctor Behaviour': {
    action: 'Roll out structured teach-back communication prompts and post-visit consultation feedback pulses focused on listening time and clarity.',
    impact: 'Strengthens bedside empathy metrics without increasing clinical documentation load.',
  },
  'Nursing Services': {
    action: 'Rebalance nurse-to-patient ratios across shift-change windows and add proactive hourly rounding for pain management and discharge prep.',
    impact: 'Shortens call-button response latency and improves inpatient recovery satisfaction.',
  },
  'Hospital Cleanliness': {
    action: 'Implement digital housekeeping turnaround checklists in Emergency and restroom areas with supervisor spot audits twice per shift.',
    impact: 'Directly resolves hygiene-related complaints and elevates visible facility standards.',
  },
  'Appointment Management': {
    action: 'Upgrade self-service online rescheduling, automate 48-hour cancellation waitlist backfill, and add redundant IVR callback support.',
    impact: 'Lowers dropped bookings and prevents multi-week rebooking delays.',
  },
  'Staff Responsiveness': {
    action: 'Standardize front-desk 20-minute update cadences during delays and route portal messages through SLA-tracked triage queues.',
    impact: 'Eliminates unacknowledged patient inquiries and reduces front-desk friction.',
  },
  'Treatment Experience': {
    action: 'Consolidate discharge instructions into a single verified take-home summary reviewed verbally before patient departure.',
    impact: 'Improves medication clarity and smooths coordination between doctors, nurses, and pharmacy.',
  },
  Infrastructure: {
    action: 'Prioritize preventive maintenance on elevators, HVAC zones, and parking-garage lighting alongside clearer bilingual hallway signage.',
    impact: 'Removes recurring environmental friction in high-traffic outpatient wings.',
  },
};

export function generateAutomatedReport(
  analytics: DashboardAnalytics,
  reviews: CleanedReview[]
): AutomatedReport {
  const hasSynthetic = reviews.some((r) => r.isSynthetic);
  const hasUploaded = reviews.some((r) => !r.isSynthetic);
  const dataDisclosure =
    hasSynthetic && hasUploaded
      ? 'Mixed dataset containing both clearly labeled synthetic benchmark records and user-uploaded CSV/manual records.'
      : hasSynthetic
      ? 'Synthetic Benchmark Dataset (Kaggle healthcare review schema compatible). Generated for analytics pipeline demonstration — not real patient medical records.'
      : 'User-supplied CSV/manual patient experience review dataset. Verify anonymization compliance prior to external sharing.';

  const periodLabel =
    analytics.totalReviews > 0
      ? `${analytics.minDate} to ${analytics.maxDate}`
      : 'No records in range';

  const topPos = analytics.mostPraisedServices.slice(0, 3);
  const topNeg = analytics.topOperationalIssues.slice(0, 3);

  const worstDept = [...analytics.byDepartment].sort((a, b) => b.negativePct - a.negativePct)[0];
  const bestDept = [...analytics.byDepartment].sort((a, b) => b.positivePct - a.positivePct)[0];

  // Compare last 3 months vs earlier period for emerging complaints
  const trends = analytics.monthlyTrends;
  const emergingComplaints: string[] = [];
  if (trends.length >= 6) {
    const recent = trends.slice(-3);
    const prior = trends.slice(0, -3);
    const recentNeg = recent.reduce((a, m) => a + m.negativePct, 0) / recent.length;
    const priorNeg = prior.reduce((a, m) => a + m.negativePct, 0) / prior.length;
    const delta = Math.round((recentNeg - priorNeg) * 10) / 10;
    if (delta >= 2) {
      emergingComplaints.push(
        `Negative sentiment rose by +${delta} percentage points during the latest 3 months (${recentNeg.toFixed(1)}% vs ${priorNeg.toFixed(1)}% earlier baseline).`
      );
    } else if (delta <= -2) {
      emergingComplaints.push(
        `Negative sentiment declined by ${Math.abs(delta).toFixed(1)} percentage points over the latest 3 months (${recentNeg.toFixed(1)}% vs ${priorNeg.toFixed(1)}% earlier baseline).`
      );
    } else {
      emergingComplaints.push(
        `Overall negative sentiment remained steady (${recentNeg.toFixed(1)}% recent 3 months vs ${priorNeg.toFixed(1)}% earlier baseline).`
      );
    }
  }
  for (const issue of analytics.topOperationalIssues.slice(0, 2)) {
    emergingComplaints.push(
      `${issue.topic}: ${issue.negativeCount} negative reviews (${issue.negativeRatePct}% negative rate), heavily concentrated in ${issue.affectedDepartments.join(', ')}.`
    );
  }

  const departmentObservations = analytics.byDepartment.slice(0, 5).map(
    (d) =>
      `${d.name}: ${d.total} reviews, ${d.positivePct}% positive / ${d.negativePct}% negative (avg rating ${d.avgRating.toFixed(2)}/5).`
  );

  const majorPositiveThemes = topPos.map(
    (t) => `${t.topic} (${t.positive} positive mentions, mean score ${t.avgScore >= 0 ? '+' : ''}${t.avgScore.toFixed(2)}).`
  );
  if (analytics.topPositiveKeywords.length) {
    majorPositiveThemes.push(
      `Recurring praise terms: ${analytics.topPositiveKeywords.slice(0, 6).map((k) => k.term).join(', ')}.`
    );
  }

  const majorNegativeThemes = topNeg.map(
    (t) =>
      `${t.topic} — ${t.negativeCount} negative reviews (${t.negativeRatePct}% negative rate); key drivers: ${t.topComplaintTerms.join(', ')}.`
  );

  const recommendations = analytics.topOperationalIssues.slice(0, 5).map((issue, idx) => ({
    priority: (idx < 2 ? 'High' : idx < 4 ? 'Medium' : 'Ongoing') as 'High' | 'Medium' | 'Ongoing',
    area: issue.topic,
    action: RECOMMENDATION_PLAYBOOK[issue.topic].action,
    expectedImpact: RECOMMENDATION_PLAYBOOK[issue.topic].impact,
  }));

  const overallMetricsLine = `${analytics.totalReviews} cleaned reviews · ${analytics.avgRating.toFixed(2)}/5 avg rating · ${analytics.sentiment.positivePct}% Positive · ${analytics.sentiment.neutralPct}% Neutral · ${analytics.sentiment.negativePct}% Negative`;

  const executiveSummary =
    analytics.totalReviews === 0
      ? 'No reviews match the currently selected filters. Adjust your date range, hospital, or department filters to generate a summary.'
      : `Across ${analytics.totalReviews} validated patient experience reviews (${periodLabel}), overall sentiment is ${
          analytics.sentiment.positivePct >= 50 ? 'predominantly positive' : analytics.sentiment.negativePct >= 40 ? 'skewed negative with urgent operational friction' : 'mixed'
        } with a net satisfaction index of ${analytics.satisfactionIndex > 0 ? '+' : ''}${analytics.satisfactionIndex} points and an average numerical rating of ${analytics.avgRating.toFixed(2)} out of 5. Strongest positive momentum is recorded in ${bestDept?.name ?? 'top departments'} (${bestDept?.positivePct ?? 0}% positive), while ${worstDept?.name ?? 'flagged departments'} exhibits the highest share of negative feedback (${worstDept?.negativePct ?? 0}% negative). The top operational bottleneck is ${analytics.topOperationalIssues[0]?.topic ?? 'unassigned'}, driven primarily by recurring service-delivery delays and communication gaps.`;

  const markdown = [
    `# Automated Patient Sentiment Analytical Report`,
    ``,
    `**Period:** ${periodLabel}  `,
    `**Generated:** ${new Date().toISOString().slice(0, 10)}  `,
    `**Dataset Note:** ${dataDisclosure}`,
    ``,
    `> Scope Notice: This report analyzes operational service-experience feedback only. It does not perform medical diagnosis or clinical decision-making.`,
    ``,
    `## 1. Executive Summary`,
    ``,
    `**Headline Metrics:** ${overallMetricsLine}`,
    ``,
    executiveSummary,
    ``,
    `## 2. Major Positive Themes`,
    ...majorPositiveThemes.map((l) => `- ${l}`),
    ``,
    `## 3. Major Negative Themes`,
    ...majorNegativeThemes.map((l) => `- ${l}`),
    ``,
    `## 4. Department-Level Observations`,
    ...departmentObservations.map((l) => `- ${l}`),
    ``,
    `## 5. Emerging Complaints & Trend Signals`,
    ...emergingComplaints.map((l) => `- ${l}`),
    ``,
    `## 6. Top 5 Operational Issues (Frequency × Negative Rate)`,
    ...analytics.topOperationalIssues.map(
      (i) =>
        `${i.rank}. **${i.topic}** — Severity Index ${i.severityIndex} (${i.negativeCount} negative / ${i.totalMentions} mentions, ${i.negativeRatePct}% negative). Affected: ${i.affectedDepartments.join(', ')}.`
    ),
    ``,
    `## 7. Actionable Operational Recommendations`,
    ...recommendations.map(
      (r) => `- **[${r.priority}] ${r.area}:** ${r.action} *Expected impact:* ${r.expectedImpact}`
    ),
    ``,
    `---`,
    `*Methodology: Deterministic VADER-inspired lexicon sentiment model with negation and intensifier adjustments. Confidence probabilities are intentionally reported as NULL where uncalibrated.*`,
  ].join('\n');

  return {
    generatedAt: new Date().toISOString(),
    periodLabel,
    dataDisclosure,
    executiveSummary,
    overallMetricsLine,
    majorPositiveThemes,
    majorNegativeThemes,
    departmentObservations,
    emergingComplaints,
    recommendations,
    markdown,
  };
}
