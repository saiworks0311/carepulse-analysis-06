import { useMemo, useState } from 'react';
import {
  Search,
  Download,
  X,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import type {
  CleanedReview,
  DashboardFilters,
  SentimentLabel,
  TopicName,
} from '../types/analytics';
import { buildCleanedCsv } from '../deliverables/artifacts';
import { triggerDownload } from '../utils/download';

interface ReviewExplorerProps {
  reviews: CleanedReview[];
  allHospitals: string[];
  allDepartments: string[];
  allTopics: TopicName[];
  filters: DashboardFilters;
  onFiltersChange: (next: DashboardFilters) => void;
  onResetFilters: () => void;
}

interface LlmAnalysisResult {
  sentimentLabel: SentimentLabel;
  sentimentScore: number;
  confidenceScore: number | null;
  topics: string[];
  rationale: string;
  model: string;
}

export default function ReviewExplorer({
  reviews,
  allHospitals,
  allDepartments,
  allTopics,
  filters,
  onFiltersChange,
  onResetFilters,
}: ReviewExplorerProps) {
  const [sortBy, setSortBy] = useState<'date' | 'score' | 'rating'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CleanedReview | null>(null);
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmResult, setLlmResult] = useState<LlmAnalysisResult | null>(null);
  const [llmError, setLlmError] = useState<string | null>(null);

  const pageSize = 20;

  const sorted = useMemo(() => {
    const copy = [...reviews];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortBy === 'date') diff = a.reviewDate.localeCompare(b.reviewDate);
      else if (sortBy === 'score') diff = a.sentimentScore - b.sentimentScore;
      else diff = (a.rating ?? -1) - (b.rating ?? -1);
      return sortDir === 'asc' ? diff : -diff;
    });
    return copy;
  }, [reviews, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (col: 'date' | 'score' | 'rating') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const handleOpenReview = (r: CleanedReview) => {
    setSelected(r);
    setLlmResult(null);
    setLlmError(null);
  };

  const runLlmCheck = async (review: CleanedReview) => {
    setLlmLoading(true);
    setLlmError(null);
    setLlmResult(null);
    try {
      const resp = await fetch('/api/analyze-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: review.cleanedText }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setLlmError(data.error || 'Could not reach LLM sentiment endpoint.');
      } else {
        setLlmResult(data);
      }
    } catch {
      setLlmError('Network error while calling /api/analyze-review.');
    } finally {
      setLlmLoading(false);
    }
  };

  const sentimentColor = (s: SentimentLabel) =>
    s === 'Positive' ? 'text-emerald-700' : s === 'Negative' ? 'text-red-700' : 'text-slate-600';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Patient Review Explorer</h1>
          <p className="mt-1 text-sm text-slate-500">
            Search, filter, and inspect raw-vs-cleaned ETL transformations, NLP tokens, topics, and sentiment scores.
          </p>
        </div>
        <button
          type="button"
          onClick={() => triggerDownload('filtered_patient_reviews.csv', buildCleanedCsv(sorted), 'text/csv;charset=utf-8')}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export Filtered CSV
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filters.searchQuery}
              onChange={(e) => {
                onFiltersChange({ ...filters, searchQuery: e.target.value });
                setPage(1);
              }}
              placeholder="Search review text, hospital, topic, ID, or bigram..."
              aria-label="Search reviews"
              className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Hospital filter"
              value={filters.hospital}
              onChange={(e) => {
                onFiltersChange({ ...filters, hospital: e.target.value });
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
            >
              <option value="All">All Hospitals</option>
              {allHospitals.map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Department filter"
              value={filters.department}
              onChange={(e) => {
                onFiltersChange({ ...filters, department: e.target.value });
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
            >
              <option value="All">All Depts</option>
              {allDepartments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              aria-label="Topic filter"
              value={filters.topic}
              onChange={(e) => {
                onFiltersChange({ ...filters, topic: e.target.value as 'All' | TopicName });
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
            >
              <option value="All">All Topics</option>
              {allTopics.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={() => {
                onResetFilters();
                setPage(1);
              }}
              title="Reset filters"
              className="inline-flex items-center justify-center h-9 px-3 text-xs border border-slate-300 rounded-md text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(['All', 'Positive', 'Neutral', 'Negative'] as ('All' | SentimentLabel)[]).map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  onFiltersChange({ ...filters, sentiment: label });
                  setPage(1);
                }}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  filters.sentiment === label ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {sorted.length} record{sorted.length === 1 ? '' : 's'} matched · Click any row to inspect NLP details
          </span>
        </div>
      </div>

      {/* Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="px-4 py-2.5 whitespace-nowrap">Review ID</th>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    Date <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">Hospital &amp; Dept</th>
                <th className="px-3 py-2.5 whitespace-nowrap text-right">
                  <button type="button" onClick={() => toggleSort('rating')} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    Rating <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap text-right">
                  <button type="button" onClick={() => toggleSort('score')} className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer">
                    Sentiment <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="px-4 py-2.5">Cleaned Review &amp; Topics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    No matching patient reviews found.
                  </td>
                </tr>
              ) : (
                pageRows.map((r) => (
                  <tr
                    key={r.reviewId}
                    onClick={() => handleOpenReview(r)}
                    className={`cursor-pointer transition-colors ${
                      selected?.reviewId === r.reviewId ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap align-top">
                      <div>{r.reviewId}</div>
                      <div className="text-[11px] text-slate-400 font-sans">
                        {r.isSynthetic ? 'Synthetic' : 'Uploaded'}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap align-top">
                      {r.reviewDate}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap align-top">
                      <div className="font-medium text-slate-800">{r.hospitalName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.department} · {r.location}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap align-top">
                      {r.rating !== null ? `${r.rating}/5` : '—'}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap align-top">
                      <div className={`font-semibold ${sentimentColor(r.sentimentLabel)}`}>{r.sentimentLabel}</div>
                      <div className="font-mono tabular-nums text-[11px] text-slate-500">
                        {r.sentimentScore >= 0 ? '+' : ''}
                        {r.sentimentScore.toFixed(2)}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top max-w-md">
                      <p className="text-slate-800 line-clamp-2 leading-relaxed">{r.cleanedText}</p>
                      <div className="mt-1 text-[11px] text-slate-500 truncate">
                        {r.topics.join(' · ')}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 h-8 px-2.5 bg-white border border-slate-300 rounded text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 h-8 px-2.5 bg-white border border-slate-300 rounded text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Side Inspector Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" role="dialog" aria-modal="true" aria-label="Review NLP inspector">
          <div className="w-full max-w-lg bg-white h-full overflow-y-auto border-l border-slate-200 shadow-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 font-mono">{selected.reviewId}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selected.hospitalName} · {selected.department} · {selected.reviewDate} · {selected.isSynthetic ? 'Synthetic Benchmark' : 'Uploaded Record'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close inspector"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-4 text-xs">
              <div>
                <div className="text-slate-500">Sentiment</div>
                <div className={`mt-0.5 text-sm font-bold ${sentimentColor(selected.sentimentLabel)}`}>
                  {selected.sentimentLabel}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Polarity Score</div>
                <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-slate-900">
                  {selected.sentimentScore >= 0 ? '+' : ''}
                  {selected.sentimentScore.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Confidence</div>
                <div className="mt-0.5 text-sm font-mono text-slate-600">
                  {selected.confidenceScore !== null ? selected.confidenceScore.toFixed(3) : 'NULL'}
                </div>
                <div className="text-[11px] text-slate-400">Uncalibrated lexicon</div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1">Cleaned Text</div>
                <p className="p-3 bg-slate-50 border border-slate-200 rounded-md text-slate-800 leading-relaxed text-[13px]">
                  {selected.cleanedText}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Original Raw Text (Preserved Verbatim)</div>
                <p className="p-3 bg-white border border-slate-200 rounded-md font-mono text-[11px] text-slate-600 break-words">
                  {selected.originalText}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Rationale &amp; Rating Check</div>
                <p className="text-slate-600 leading-relaxed">
                  {selected.sentimentRationale}{' '}
                  <span className="font-medium text-slate-800">
                    {selected.rating === null
                      ? 'No numerical rating supplied.'
                      : selected.ratingSentimentAligned
                      ? `Aligns with ${selected.rating}/5 star rating.`
                      : `Diverges from ${selected.rating}/5 star rating (flagged for audit).`}
                  </span>
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Matched Topics</div>
                <p className="text-slate-700">{selected.topics.join(' · ')}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Extracted Tokens (Stopwords Removed)</div>
                <p className="font-mono text-[11px] text-slate-600 leading-relaxed">{selected.tokens.join(', ')}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Bigrams</div>
                <p className="font-mono text-[11px] text-slate-600 leading-relaxed">
                  {selected.bigrams.slice(0, 12).join(' · ') || 'None'}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Content Hash (Dedup Fingerprint)</div>
                <p className="font-mono text-[11px] text-slate-600">{selected.contentHash}</p>
              </div>
            </div>

            {/* Optional Server-Side Gemini Structured JSON Comparison */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900">LLM Structured Cross-Check</div>
                  <div className="text-[11px] text-slate-500">Compare lexicon output against server-side Gemini JSON classification</div>
                </div>
                <button
                  type="button"
                  disabled={llmLoading}
                  onClick={() => runLlmCheck(selected)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {llmLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Analyze with AI
                </button>
              </div>

              {llmError && (
                <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
                  {llmError}
                </div>
              )}

              {llmResult && (
                <div className="p-3.5 rounded-md border border-teal-200 bg-teal-50/50 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{llmResult.model}</span>
                    <span className={`font-semibold ${sentimentColor(llmResult.sentimentLabel)}`}>
                      {llmResult.sentimentLabel} ({llmResult.sentimentScore >= 0 ? '+' : ''}
                      {llmResult.sentimentScore.toFixed(2)})
                    </span>
                  </div>
                  <p className="text-slate-700">{llmResult.rationale}</p>
                  <p className="text-[11px] text-slate-500">Topics: {llmResult.topics.join(' · ')} · Confidence: NULL (uncalibrated)</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
