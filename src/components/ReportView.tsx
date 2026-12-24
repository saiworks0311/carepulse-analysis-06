import { useState } from 'react';
import { Download, Printer, FileText, Loader2 } from 'lucide-react';
import type { AutomatedReport, DashboardAnalytics } from '../types/analytics';
import { triggerDownload } from '../utils/download';

interface ReportViewProps {
  report: AutomatedReport;
  analytics: DashboardAnalytics;
}

export default function ReportView({ report, analytics }: ReportViewProps) {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNarrative, setAiNarrative] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleGenerateAiBrief = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const payload = {
        period: report.periodLabel,
        totalReviews: analytics.totalReviews,
        avgRating: analytics.avgRating,
        sentiment: analytics.sentiment,
        satisfactionIndex: analytics.satisfactionIndex,
        topOperationalIssues: analytics.topOperationalIssues.map((i) => ({
          topic: i.topic,
          negativeCount: i.negativeCount,
          negativeRatePct: i.negativeRatePct,
          departments: i.affectedDepartments,
        })),
        departments: analytics.byDepartment.map((d) => ({
          name: d.name,
          total: d.total,
          positivePct: d.positivePct,
          negativePct: d.negativePct,
          avgRating: d.avgRating,
        })),
        topNegativeKeywords: analytics.topNegativeKeywords.slice(0, 6),
        topPositiveKeywords: analytics.topPositiveKeywords.slice(0, 6),
      };
      const resp = await fetch('/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analytics: payload }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'Could not generate AI executive brief.');
      } else {
        setAiNarrative(data.narrative);
      }
    } catch {
      setAiError('Network error while calling /api/generate-report.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Automated Analytical Report</h1>
          <p className="mt-1 text-sm text-slate-500">
            Generated dynamically from active dataset metrics ({report.periodLabel}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleGenerateAiBrief}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
            Generate AI Brief
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => triggerDownload('analytical_report.md', report.markdown, 'text/markdown;charset=utf-8')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Markdown
          </button>
        </div>
      </div>

      {aiError && (
        <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 no-print">
          {aiError}
        </div>
      )}

      {aiNarrative && (
        <section className="bg-teal-50/40 border border-teal-200 rounded-lg p-6 space-y-2">
          <div className="text-xs font-semibold text-teal-900">Optional AI-Synthesized Executive Brief (Gemini)</div>
          <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">{aiNarrative}</div>
        </section>
      )}

      {/* Main Structured Analytical Report Document */}
      <article className="bg-white border border-slate-200 rounded-lg p-7 sm:p-10 space-y-8">
        <header className="border-b border-slate-200 pb-6 space-y-2">
          <div className="text-xs font-medium text-slate-500">
            Stage 7 Automated Reporting · Generated {report.generatedAt.slice(0, 10)} · {report.periodLabel}
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Patient Experience &amp; Operational Sentiment Summary
          </h2>
          <p className="text-xs text-slate-500">{report.dataDisclosure}</p>
          <p className="text-xs text-slate-600 pt-1">
            Scope notice: Operational healthcare service-experience analytics only. This report does not diagnose medical conditions or guide clinical treatment decisions.
          </p>
        </header>

        <section className="space-y-3">
          <h3 className="text-base font-semibold text-slate-900">1. Executive Summary</h3>
          <p className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5">
            {report.overallMetricsLine}
          </p>
          <p className="text-sm text-slate-700 leading-relaxed max-w-[72ch]">{report.executiveSummary}</p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-2 border-t border-slate-100">
          <div className="space-y-2.5">
            <h3 className="text-base font-semibold text-emerald-800">2. Major Positive Themes</h3>
            <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside leading-relaxed">
              {report.majorPositiveThemes.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
          <div className="space-y-2.5">
            <h3 className="text-base font-semibold text-red-800">3. Major Negative Themes</h3>
            <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside leading-relaxed">
              {report.majorNegativeThemes.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t border-slate-100">
          <div className="space-y-2.5">
            <h3 className="text-base font-semibold text-slate-900">4. Department-Level Observations</h3>
            <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside leading-relaxed">
              {report.departmentObservations.map((d) => <li key={d}>{d}</li>)}
            </ul>
          </div>
          <div className="space-y-2.5">
            <h3 className="text-base font-semibold text-slate-900">5. Emerging Complaints &amp; Trends</h3>
            <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside leading-relaxed">
              {report.emergingComplaints.map((e) => <li key={e}>{e}</li>)}
            </ul>
          </div>
        </section>

        <section className="pt-6 border-t border-slate-100 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">6. Top 5 Operational Issues</h3>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
                <tr>
                  <th className="px-4 py-2.5 w-10">#</th>
                  <th className="px-3 py-2.5">Issue Topic</th>
                  <th className="px-3 py-2.5 text-right">Neg / Total</th>
                  <th className="px-3 py-2.5 text-right">Neg Rate</th>
                  <th className="px-3 py-2.5 text-right">Severity</th>
                  <th className="px-4 py-2.5">Representative Terms</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.topOperationalIssues.map((i) => (
                  <tr key={i.topic}>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{i.rank}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">{i.topic}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700">
                      {i.negativeCount} / {i.totalMentions}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">{i.negativeRatePct.toFixed(1)}%</td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">{i.severityIndex.toFixed(1)}</td>
                    <td className="px-4 py-2.5 text-slate-600">{i.topComplaintTerms.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="pt-6 border-t border-slate-100 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">7. Actionable Operational Recommendations</h3>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {report.recommendations.map((rec) => (
              <div key={rec.area} className="p-4 flex flex-col sm:flex-row sm:items-start gap-3 text-sm">
                <div className="sm:w-32 shrink-0 text-xs">
                  <span
                    className={`font-semibold ${
                      rec.priority === 'High'
                        ? 'text-red-700'
                        : rec.priority === 'Medium'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                    }`}
                  >
                    {rec.priority} Priority
                  </span>
                  <div className="text-slate-500 mt-0.5">{rec.area}</div>
                </div>
                <div className="space-y-1">
                  <p className="text-slate-900 font-medium leading-snug">{rec.action}</p>
                  <p className="text-xs text-slate-600">Expected impact: {rec.expectedImpact}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </article>
    </div>
  );
}
