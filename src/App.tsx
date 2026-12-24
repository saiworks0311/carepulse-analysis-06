/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  LayoutDashboard,
  MessageSquareText,
  Workflow,
  Play,
  FileBarChart2,
  FolderArchive,
  Menu,
  X,
} from 'lucide-react';
import { SYNTHETIC_RAW_REVIEWS } from './data/rawDataset';
import { computeAnalytics, filterReviews, runFullPipeline } from './engine/pipeline';
import { buildAllDeliverables } from './deliverables/artifacts';
import type { DashboardFilters, RawReview, TopicName } from './types/analytics';
import OverviewDashboard from './components/OverviewDashboard';
import ReviewExplorer from './components/ReviewExplorer';
import WorkflowView from './components/WorkflowView';
import PipelineRunnerView from './components/PipelineRunnerView';
import ReportView from './components/ReportView';
import DeliverablesHub from './components/DeliverablesHub';

type ActiveTab = 'overview' | 'explorer' | 'workflow' | 'pipeline' | 'report' | 'deliverables';

const STORAGE_KEY = 'carepulse_raw_reviews_v1';

const ALL_TOPICS: TopicName[] = [
  'Doctor Behaviour',
  'Nursing Services',
  'Waiting Time',
  'Hospital Cleanliness',
  'Billing and Costs',
  'Appointment Management',
  'Staff Responsiveness',
  'Treatment Experience',
  'Infrastructure',
];

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'explorer', label: 'Review Explorer', icon: MessageSquareText },
  { id: 'workflow', label: 'n8n Workflow', icon: Workflow },
  { id: 'pipeline', label: 'Pipeline Runner', icon: Play },
  { id: 'report', label: 'Analytical Report', icon: FileBarChart2 },
  { id: 'deliverables', label: 'Code & Deliverables', icon: FolderArchive },
];

const EMPTY_FILTERS: DashboardFilters = {
  dateFrom: '',
  dateTo: '',
  hospital: 'All',
  department: 'All',
  sentiment: 'All',
  searchQuery: '',
  topic: 'All',
};

function loadInitialRawReviews(): RawReview[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to synthetic benchmark
  }
  return SYNTHETIC_RAW_REVIEWS;
}

export default function App() {
  const [rawReviews, setRawReviews] = useState<RawReview[]>(loadInitialRawReviews);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_FILTERS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bundling, setBundling] = useState(false);

  // Execute complete 7-stage pipeline whenever raw dataset changes
  const pipelineRun = useMemo(() => runFullPipeline(rawReviews), [rawReviews]);

  // Persist user-modified raw datasets locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rawReviews));
    } catch {
      // Ignore storage quota errors
    }
  }, [rawReviews]);

  const filteredReviews = useMemo(
    () => filterReviews(pipelineRun.reviews, filters),
    [pipelineRun.reviews, filters]
  );

  const filteredAnalytics = useMemo(
    () => computeAnalytics(filteredReviews),
    [filteredReviews]
  );

  const deliverables = useMemo(
    () => buildAllDeliverables(rawReviews, pipelineRun),
    [rawReviews, pipelineRun]
  );

  const handleDownloadBundle = async () => {
    setBundling(true);
    try {
      const zip = new JSZip();
      for (const f of deliverables) {
        zip.file(f.filename, f.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'carepulse-healthcare-nlp-portfolio.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setBundling(false);
    }
  };

  const handleInspectTopic = (topic: TopicName) => {
    setFilters({ ...filters, topic, sentiment: 'Negative' });
    setActiveTab('explorer');
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview Dashboard';

  return (
    <div className="min-h-screen flex bg-[#F6F8FA] text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-60 shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setActiveTab('overview');
              setMobileMenuOpen(false);
            }}
            className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CarePulse Analytics
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700 tabular-nums">
            {pipelineRun.totalCleaned} cleaned · {pipelineRun.duplicatesRemoved} deduped
          </div>
          <div>Non-diagnostic service analytics</div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left, 1 Primary Action Right */}
        <header className="no-print sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1 rounded-md text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate whitespace-nowrap">
              <span>CarePulse Analytics</span>
              <span aria-hidden="true" className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{activeNavLabel}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={bundling}
            onClick={handleDownloadBundle}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderArchive className="w-3.5 h-3.5" />
            {bundling ? 'Preparing ZIP...' : 'Export Portfolio'}
          </button>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'overview' && (
            <OverviewDashboard
              analytics={filteredAnalytics}
              allHospitals={pipelineRun.analytics.availableHospitals}
              allDepartments={pipelineRun.analytics.availableDepartments}
              allTopics={ALL_TOPICS}
              minAvailableDate={pipelineRun.analytics.minDate}
              maxAvailableDate={pipelineRun.analytics.maxDate}
              filters={filters}
              onFiltersChange={setFilters}
              onResetFilters={() => setFilters(EMPTY_FILTERS)}
              onInspectTopic={handleInspectTopic}
              reviews={filteredReviews}
            />
          )}

          {activeTab === 'explorer' && (
            <ReviewExplorer
              reviews={filteredReviews}
              allHospitals={pipelineRun.analytics.availableHospitals}
              allDepartments={pipelineRun.analytics.availableDepartments}
              allTopics={ALL_TOPICS}
              filters={filters}
              onFiltersChange={setFilters}
              onResetFilters={() => setFilters(EMPTY_FILTERS)}
            />
          )}

          {activeTab === 'workflow' && <WorkflowView />}

          {activeTab === 'pipeline' && (
            <PipelineRunnerView
              rawReviews={rawReviews}
              lastRun={pipelineRun}
              onIngestAndRun={(nextRaw) => setRawReviews(nextRaw)}
              onResetBenchmark={() => setRawReviews(SYNTHETIC_RAW_REVIEWS)}
            />
          )}

          {activeTab === 'report' && (
            <ReportView report={pipelineRun.report} analytics={pipelineRun.analytics} />
          )}

          {activeTab === 'deliverables' && (
            <DeliverablesHub
              files={deliverables}
              onDownloadBundle={handleDownloadBundle}
              bundling={bundling}
            />
          )}
        </main>
      </div>
    </div>
  );
}
