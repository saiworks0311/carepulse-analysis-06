import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, ArrowRight } from 'lucide-react';
import type {
  CleanedReview,
  DashboardAnalytics,
  DashboardFilters,
  SentimentLabel,
  TopicName,
} from '../types/analytics';

interface OverviewDashboardProps {
  analytics: DashboardAnalytics;
  allHospitals: string[];
  allDepartments: string[];
  allTopics: TopicName[];
  minAvailableDate: string;
  maxAvailableDate: string;
  filters: DashboardFilters;
  onFiltersChange: (next: DashboardFilters) => void;
  onResetFilters: () => void;
  onInspectTopic: (topic: TopicName) => void;
  reviews: CleanedReview[];
}

const COLORS = {
  positive: '#16A34A',
  neutral: '#94A3B8',
  negative: '#DC2626',
  teal: '#0F766E',
  amber: '#D97706',
  grid: '#E2E8F0',
  axis: '#64748B',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '8px',
  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.06)',
  fontSize: '12px',
  color: '#0F172A',
};

export default function OverviewDashboard({
  analytics,
  allHospitals,
  allDepartments,
  allTopics,
  minAvailableDate,
  maxAvailableDate,
  filters,
  onFiltersChange,
  onResetFilters,
  onInspectTopic,
  reviews,
}: OverviewDashboardProps) {
  const [trendMode, setTrendMode] = useState<'pct' | 'count'>('pct');

  const donutData = useMemo(
    () => [
      { name: 'Positive', value: analytics.sentiment.positive, pct: analytics.sentiment.positivePct, color: COLORS.positive },
      { name: 'Neutral', value: analytics.sentiment.neutral, pct: analytics.sentiment.neutralPct, color: COLORS.neutral },
      { name: 'Negative', value: analytics.sentiment.negative, pct: analytics.sentiment.negativePct, color: COLORS.negative },
    ],
    [analytics.sentiment]
  );

  const syntheticCount = useMemo(() => reviews.filter((r) => r.isSynthetic).length, [reviews]);
  const uploadedCount = reviews.length - syntheticCount;

  const hasActiveFilter =
    filters.hospital !== 'All' ||
    filters.department !== 'All' ||
    filters.sentiment !== 'All' ||
    filters.topic !== 'All' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '';

  return (
    <div className="space-y-6">
      {/* Header & Data Provenance Disclosure */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Patient Sentiment Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Service-experience analytics only (not clinical diagnosis)
            <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
            {uploadedCount > 0 && syntheticCount > 0
              ? `${syntheticCount} synthetic benchmark + ${uploadedCount} uploaded records`
              : syntheticCount > 0
              ? 'Synthetic benchmark dataset (Kaggle healthcare review schema)'
              : `${uploadedCount} user-uploaded records`}
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
          Net Satisfaction Index:{' '}
          <span className={`font-mono font-semibold ${analytics.satisfactionIndex >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
            {analytics.satisfactionIndex > 0 ? '+' : ''}
            {analytics.satisfactionIndex.toFixed(1)} pts
          </span>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <section aria-label="Dashboard filters" className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <div className="min-w-0">
            <label htmlFor="filter-from" className="block text-xs font-medium text-slate-600 mb-1">
              Date From
            </label>
            <input
              id="filter-from"
              type="date"
              min={minAvailableDate}
              max={maxAvailableDate}
              value={filters.dateFrom}
              onChange={(e) => onFiltersChange({ ...filters, dateFrom: e.target.value })}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="filter-to" className="block text-xs font-medium text-slate-600 mb-1">
              Date To
            </label>
            <input
              id="filter-to"
              type="date"
              min={minAvailableDate}
              max={maxAvailableDate}
              value={filters.dateTo}
              onChange={(e) => onFiltersChange({ ...filters, dateTo: e.target.value })}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="filter-hosp" className="block text-xs font-medium text-slate-600 mb-1">
              Hospital
            </label>
            <select
              id="filter-hosp"
              value={filters.hospital}
              onChange={(e) => onFiltersChange({ ...filters, hospital: e.target.value })}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="All">All Hospitals</option>
              {allHospitals.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="filter-dept" className="block text-xs font-medium text-slate-600 mb-1">
              Department
            </label>
            <select
              id="filter-dept"
              value={filters.department}
              onChange={(e) => onFiltersChange({ ...filters, department: e.target.value })}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="All">All Departments</option>
              {allDepartments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="filter-topic" className="block text-xs font-medium text-slate-600 mb-1">
              Service Topic
            </label>
            <select
              id="filter-topic"
              value={filters.topic}
              onChange={(e) => onFiltersChange({ ...filters, topic: e.target.value as 'All' | TopicName })}
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="All">All Topics</option>
              {allTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onResetFilters}
              disabled={!hasActiveFilter}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="tablist" aria-label="Sentiment filter">
            {(['All', 'Positive', 'Neutral', 'Negative'] as ('All' | SentimentLabel)[]).map((label) => {
              const active = filters.sentiment === label;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onFiltersChange({ ...filters, sentiment: label })}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Showing <span className="font-semibold text-slate-800">{analytics.totalReviews}</span> cleaned reviews
            {analytics.ratingSentimentCorrelation !== null && (
              <>
                <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                Rating-sentiment r = <span className="font-mono font-medium text-slate-700">{analytics.ratingSentimentCorrelation.toFixed(2)}</span>
              </>
            )}
          </p>
        </div>
      </section>

      {/* Empty Filter State */}
      {analytics.totalReviews === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">No reviews match the active filters</h2>
          <p className="mt-1 text-sm text-slate-500">Broaden your date range or clear one of the hospital, department, or sentiment filters.</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          {/* 5 KPI Summary Strip — Single Elevation with Hairline Dividers */}
          <section aria-label="Key performance indicators" className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Total Reviews</div>
              <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900">
                {analytics.totalReviews}
              </div>
              <div className="mt-1 text-xs text-slate-500">Deduplicated &amp; cleaned</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Average Rating</div>
              <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900">
                {analytics.avgRating.toFixed(2)}
                <span className="text-sm font-normal text-slate-400"> / 5</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">{analytics.alignmentRatePct}% text-rating match</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Positive Sentiment</div>
              <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-emerald-700">
                {analytics.sentiment.positivePct.toFixed(1)}%
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">{analytics.sentiment.positive} reviews</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Negative Sentiment</div>
              <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-red-700">
                {analytics.sentiment.negativePct.toFixed(1)}%
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">{analytics.sentiment.negative} reviews</div>
            </div>
            <div className="p-5 col-span-2 sm:col-span-1">
              <div className="text-xs font-medium text-slate-500">Neutral Sentiment</div>
              <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-700">
                {analytics.sentiment.neutralPct.toFixed(1)}%
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">{analytics.sentiment.neutral} reviews</div>
            </div>
          </section>

          {/* Row 1: Sentiment Distribution Donut + Monthly Trend Line */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <article className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Sentiment Distribution</h2>
                <p className="text-xs text-slate-500 mt-0.5">Polarity breakdown across filtered reviews</p>
              </div>
              <div className="flex-1 min-h-[240px] relative mt-2">
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={92}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(val, name) => [`${val} reviews`, String(name)]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">{analytics.totalReviews}</span>
                  <span className="text-[11px] text-slate-500">Reviews</span>
                </div>
              </div>
              <div className="mt-2 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                {donutData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-800">
                      {item.value} ({item.pct.toFixed(1)}%)
                    </span>
                  </div>
                ))}
              </div>
            </article>

            <article className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Monthly Sentiment Trend</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Tracking satisfaction shifts over time (note Q4 complaint surge)</p>
                </div>
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setTrendMode('pct')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      trendMode === 'pct' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Share %
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMode('count')}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      trendMode === 'count' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Volume
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-[290px] mt-4">
                <ResponsiveContainer width="100%" height={290}>
                  <LineChart data={analytics.monthlyTrends} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis
                      tick={{ fill: COLORS.axis, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      unit={trendMode === 'pct' ? '%' : ''}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                    <Line
                      type="monotone"
                      dataKey={trendMode === 'pct' ? 'positivePct' : 'positive'}
                      name={trendMode === 'pct' ? 'Positive %' : 'Positive'}
                      stroke={COLORS.positive}
                      strokeWidth={2.25}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey={trendMode === 'pct' ? 'negativePct' : 'negative'}
                      name={trendMode === 'pct' ? 'Negative %' : 'Negative'}
                      stroke={COLORS.negative}
                      strokeWidth={2.25}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                    {trendMode === 'count' && (
                      <Line
                        type="monotone"
                        dataKey="neutral"
                        name="Neutral"
                        stroke={COLORS.neutral}
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>

          {/* Row 2: Department Stacked Bar + Hospital Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <article className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Sentiment by Department</h2>
              <p className="text-xs text-slate-500 mt-0.5">Stacked review volume split by polarity</p>
              <div className="mt-4 h-[290px]">
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart data={analytics.byDepartment} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} horizontal={false} />
                    <XAxis type="number" tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={118}
                      tick={{ fill: '#334155', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Bar dataKey="positive" stackId="a" name="Positive" fill={COLORS.positive} />
                    <Bar dataKey="neutral" stackId="a" name="Neutral" fill={COLORS.neutral} />
                    <Bar dataKey="negative" stackId="a" name="Negative" fill={COLORS.negative} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Hospital-Wise Sentiment Comparison</h2>
              <p className="text-xs text-slate-500 mt-0.5">Facility comparison normalized to percentage share</p>
              <div className="mt-4 h-[290px]">
                <ResponsiveContainer width="100%" height={290}>
                  <BarChart
                    data={analytics.byHospital.map((h) => ({
                      ...h,
                      shortName: h.name.replace(' Hospital', '').replace(' Medical Center', '').replace(' Health Clinic', '').replace(' Care Institute', ''),
                    }))}
                    margin={{ top: 8, right: 16, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
                    <XAxis dataKey="shortName" tick={{ fill: '#334155', fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Bar dataKey="positivePct" stackId="h" name="Positive %" fill={COLORS.positive} />
                    <Bar dataKey="neutralPct" stackId="h" name="Neutral %" fill={COLORS.neutral} />
                    <Bar dataKey="negativePct" stackId="h" name="Negative %" fill={COLORS.negative} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>

          {/* Row 3: Negative Keywords + Positive Keywords */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <article className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Most Common Negative Keywords</h2>
              <p className="text-xs text-slate-500 mt-0.5">Document frequency across negative patient reviews</p>
              <div className="mt-4 h-[280px]">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.topNegativeKeywords} layout="vertical" margin={{ top: 2, right: 18, left: 6, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis type="category" dataKey="term" width={104} tick={{ fill: '#334155', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${v} reviews`, 'Mentions']} />
                    <Bar dataKey="count" fill={COLORS.negative} radius={[0, 3, 3, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Most Common Positive Keywords</h2>
              <p className="text-xs text-slate-500 mt-0.5">Document frequency across positive patient reviews</p>
              <div className="mt-4 h-[280px]">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.topPositiveKeywords} layout="vertical" margin={{ top: 2, right: 18, left: 6, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis type="category" dataKey="term" width={104} tick={{ fill: '#334155', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => [`${v} reviews`, 'Mentions']} />
                    <Bar dataKey="count" fill={COLORS.positive} radius={[0, 3, 3, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>

          {/* Row 4: Topic Frequency Analysis + Rating vs Sentiment Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <article className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Topic Frequency Analysis</h2>
              <p className="text-xs text-slate-500 mt-0.5">Multi-label mentions across the 9 operational healthcare categories</p>
              <div className="mt-4 h-[310px]">
                <ResponsiveContainer width="100%" height={310}>
                  <BarChart data={analytics.topicStats} layout="vertical" margin={{ top: 2, right: 18, left: 10, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis type="category" dataKey="topic" width={150} tick={{ fill: '#334155', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Bar dataKey="positive" stackId="t" name="Positive" fill={COLORS.positive} />
                    <Bar dataKey="neutral" stackId="t" name="Neutral" fill={COLORS.neutral} />
                    <Bar dataKey="negative" stackId="t" name="Negative" fill={COLORS.negative} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            <article className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Rating vs. Sentiment Comparison</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Numerical star rating vs. NLP polarity (Pearson r ={' '}
                <span className="font-mono font-medium text-slate-700">
                  {analytics.ratingSentimentCorrelation?.toFixed(2) ?? 'N/A'}
                </span>
                )
              </p>
              <div className="mt-4 h-[310px]">
                <ResponsiveContainer width="100%" height={310}>
                  <BarChart data={analytics.ratingVsSentiment} margin={{ top: 8, right: 12, left: -16, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} vertical={false} />
                    <XAxis dataKey="rating" tick={{ fill: '#334155', fontSize: 11 }} axisLine={{ stroke: COLORS.grid }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: COLORS.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Bar dataKey="positive" stackId="r" name="Positive" fill={COLORS.positive} />
                    <Bar dataKey="neutral" stackId="r" name="Neutral" fill={COLORS.neutral} />
                    <Bar dataKey="negative" stackId="r" name="Negative" fill={COLORS.negative} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>

          {/* Top 5 Operational Issues Table + N-Gram Phrases */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <article className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Top 5 Operational Issues</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ranked by weighted severity (negative mentions × negative share)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-medium text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-2.5 w-10">#</th>
                      <th className="px-3 py-2.5">Operational Topic</th>
                      <th className="px-3 py-2.5 text-right">Negative</th>
                      <th className="px-3 py-2.5 text-right">Neg Rate</th>
                      <th className="px-3 py-2.5 text-right">Severity</th>
                      <th className="px-5 py-2.5 text-right">Explore</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.topOperationalIssues.map((issue) => (
                      <tr key={issue.topic} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums">{issue.rank}</td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-900">{issue.topic}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {issue.affectedDepartments.join(' · ')}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-red-700 tabular-nums">
                          {issue.negativeCount} / {issue.totalMentions}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {issue.negativeRatePct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {issue.severityIndex.toFixed(1)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectTopic(issue.topic)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
                          >
                            Reviews
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-base font-semibold text-slate-900">Top Bigrams &amp; Trigrams</h2>
              <p className="text-xs text-slate-500 mt-0.5">Multi-word phrases surfaced by Stage 3 NLP</p>
              <div className="mt-4 space-y-4">
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">Frequent Bigrams</div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {analytics.topBigrams.slice(0, 6).map((b) => (
                      <div key={b.term} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-800 truncate">{b.term}</span>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">{b.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-2">Frequent Trigrams</div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {analytics.topTrigrams.slice(0, 4).map((t) => (
                      <div key={t.term} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-800 truncate">{t.term}</span>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">{t.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          </div>
        </>
      )}
    </div>
  );
}
