import { useRef, useState } from 'react';
import Papa from 'papaparse';
import {
  Play,
  Upload,
  RotateCcw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Database,
} from 'lucide-react';
import type { PipelineRunResult, RawReview } from '../types/analytics';

interface PipelineRunnerViewProps {
  rawReviews: RawReview[];
  lastRun: PipelineRunResult;
  onIngestAndRun: (nextRaw: RawReview[]) => void;
  onResetBenchmark: () => void;
}

const SAMPLE_DIRTY_BATCH = (existingId: string): RawReview[] => [
  {
    Review_ID: existingId,
    Patient_Review: 'Duplicate row injected to test Stage 2 deduplication.',
    Hospital_Name: 'Metro General Hospital',
    Department: 'Emergency',
    Review_Date: '2026-12-20',
    Rating: 2,
    Location: 'Chicago, IL',
    Data_Source: 'Manual Entry',
    isSynthetic: true,
  },
  {
    Review_ID: `TEST-EMPTY-${Math.floor(Math.random() * 900 + 100)}`,
    Patient_Review: '   N/A   ',
    Hospital_Name: 'Harborview Health Clinic',
    Department: 'Pediatrics',
    Review_Date: '12/21/2026',
    Rating: 3,
    Location: 'Austin, TX',
    Data_Source: 'Manual Entry',
    isSynthetic: true,
  },
  {
    Review_ID: `TEST-BILL-${Math.floor(Math.random() * 900 + 100)}`,
    Patient_Review: '<p>Terrible surprise billing error!! Waited on hold 45 minutes and still received hidden fees.</p>',
    Hospital_Name: 'lakeside regional hospital',
    Department: 'CARDIOLOGY',
    Review_Date: 'Dec 22, 2026',
    Rating: 0,
    Location: 'Seattle, WA',
    Data_Source: 'Manual Entry',
    isSynthetic: true,
  },
  {
    Review_ID: `TEST-NURSE-${Math.floor(Math.random() * 900 + 100)}`,
    Patient_Review: 'Compassionate nursing staff and spotless room! Dr. Kim explained our treatment clearly with zero waiting time.',
    Hospital_Name: 'St. Jude Medical Center',
    Department: 'Maternity',
    Review_Date: '2026/12/23',
    Rating: 6,
    Location: 'Boston, MA',
    Data_Source: 'Manual Entry',
    isSynthetic: true,
  },
];

export default function PipelineRunnerView({
  rawReviews,
  lastRun,
  onIngestAndRun,
  onResetBenchmark,
}: PipelineRunnerViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTag, setUploadTag] = useState<'real' | 'synthetic'>('real');
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [newId, setNewId] = useState('');
  const [newHospital, setNewHospital] = useState('Metro General Hospital');
  const [newDept, setNewDept] = useState('Emergency');
  const [newLocation, setNewLocation] = useState('Chicago, IL');
  const [newDate, setNewDate] = useState('2026-12-24');
  const [newRating, setNewRating] = useState('4');
  const [newText, setNewText] = useState('');

  const handleFileUpload = (file: File) => {
    setUploadFeedback(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const fields = results.meta.fields || [];
        const required = ['Review_ID', 'Patient_Review', 'Hospital_Name', 'Department', 'Review_Date', 'Rating', 'Location'];
        const missing = required.filter((c) => !fields.includes(c));
        if (missing.length > 0) {
          setUploadFeedback({
            type: 'err',
            msg: `CSV is missing required column(s): ${missing.join(', ')}.`,
          });
          return;
        }
        const parsedRows: RawReview[] = results.data.map((r, i) => ({
          Review_ID: r.Review_ID || `CSV-${Date.now()}-${i}`,
          Patient_Review: r.Patient_Review ?? '',
          Hospital_Name: r.Hospital_Name ?? '',
          Department: r.Department ?? '',
          Review_Date: r.Review_Date ?? '',
          Rating: r.Rating ?? '',
          Location: r.Location ?? '',
          Data_Source: uploadTag === 'real' ? 'Uploaded CSV' : 'Synthetic Benchmark',
          isSynthetic: uploadTag === 'synthetic',
        }));
        onIngestAndRun([...parsedRows, ...rawReviews]);
        setUploadFeedback({
          type: 'ok',
          msg: `Ingested ${parsedRows.length} row(s) from ${file.name} and executed full 7-stage pipeline.`,
        });
      },
      error: (err) => {
        setUploadFeedback({ type: 'err', msg: `CSV parse error: ${err.message}` });
      },
    });
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    const entry: RawReview = {
      Review_ID: newId.trim() || `MAN-${Date.now().toString().slice(-5)}`,
      Patient_Review: newText,
      Hospital_Name: newHospital,
      Department: newDept,
      Review_Date: newDate,
      Rating: newRating,
      Location: newLocation,
      Data_Source: 'Manual Entry',
      isSynthetic: false,
    };
    onIngestAndRun([entry, ...rawReviews]);
    setNewId('');
    setNewText('');
    setUploadFeedback({
      type: 'ok',
      msg: `Added review ${entry.Review_ID} and refreshed all pipeline stages and dashboard charts.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">End-to-End Pipeline Runner</h1>
          <p className="mt-1 text-sm text-slate-500">
            Ingest CSV batches or test records to watch Stages 1–7 execute live with deduplication, cleaning, NLP, and SQL preview.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const firstId = rawReviews[0]?.Review_ID || 'REV-1001';
              const dirty = SAMPLE_DIRTY_BATCH(firstId);
              onIngestAndRun([...dirty, ...rawReviews]);
              setUploadFeedback({
                type: 'ok',
                msg: 'Injected 4 dirty test rows (1 duplicate ID, 1 blank text, 1 HTML+out-of-range rating, 1 noisy positive review) and executed pipeline.',
              });
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Inject Dirty Test Batch
          </button>
          <button
            type="button"
            onClick={() => {
              onResetBenchmark();
              setUploadFeedback({ type: 'ok', msg: 'Restored original synthetic benchmark dataset and re-ran pipeline.' });
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Dataset
          </button>
        </div>
      </div>

      {uploadFeedback && (
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-center gap-2 ${
            uploadFeedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {uploadFeedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-700" />
          )}
          <span>{uploadFeedback.msg}</span>
        </div>
      )}

      {/* Ingestion Grid: CSV Upload + Manual Entry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">1. Upload Healthcare Reviews CSV</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Accepts Kaggle-style public CSVs with columns:{' '}
              <span className="font-mono text-slate-700">Review_ID, Patient_Review, Hospital_Name, Department, Review_Date, Rating, Location</span>.
            </p>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
              <button
                type="button"
                onClick={() => setUploadTag('real')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                  uploadTag === 'real' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Label as Real Public CSV
              </button>
              <button
                type="button"
                onClick={() => setUploadTag('synthetic')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                  uploadTag === 'synthetic' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Label as Synthetic
              </button>
            </div>
          </div>

          <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center bg-slate-50/70">
            <Upload className="w-5 h-5 text-slate-400 mx-auto" />
            <p className="mt-2 text-xs text-slate-600">Upload a CSV file to append and execute ETL + NLP automatically.</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 cursor-pointer"
            >
              Select CSV File
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-base font-semibold text-slate-900">2. Add &amp; Process Single Review</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Submit a new patient review (try pasting HTML tags or reusing an existing ID to verify ETL guards).
          </p>
          <form onSubmit={handleAddSingle} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Review ID (optional)</label>
              <input
                type="text"
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                placeholder="Auto-generated"
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Hospital</label>
              <input
                type="text"
                value={newHospital}
                onChange={(e) => setNewHospital(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Department</label>
              <select
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md bg-white"
              >
                {['Emergency', 'Cardiology', 'Orthopedics', 'Pediatrics', 'Oncology', 'Outpatient Clinic', 'Maternity'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Location</label>
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Review Date</label>
              <input
                type="text"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                placeholder="YYYY-MM-DD or MM/DD/YYYY"
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 mb-1">Rating (1–5)</label>
              <input
                type="number"
                value={newRating}
                onChange={(e) => setNewRating(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-md"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block font-medium text-slate-600 mb-1">Patient Review Text</label>
              <textarea
                rows={2}
                required
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Example: Waited 90 minutes past my appointment time, though the nursing team was compassionate and clear."
                className="w-full px-3 py-2 border border-slate-300 rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Ingest &amp; Run Pipeline
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Latest Execution Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-[11px] text-slate-500">Raw Ingested</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">{lastRun.totalRaw}</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">Cleaned Output</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{lastRun.totalCleaned}</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">Duplicates Removed</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">{lastRun.duplicatesRemoved}</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">Empty Text Dropped</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">{lastRun.missingTextDropped}</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">Dates Standardized</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-800 mt-1">{lastRun.invalidDatesFixed}</div>
        </div>
        <div className="p-4">
          <div className="text-[11px] text-slate-500">Ratings Normalized</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-800 mt-1">{lastRun.ratingsNormalized}</div>
        </div>
      </section>

      {/* Stage-by-Stage Execution Log */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Sample End-to-End Execution Trace</h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              {lastRun.runId} · Completed {lastRun.executedAt.slice(0, 19).replace('T', ' ')} UTC
            </p>
          </div>
          <button
            type="button"
            onClick={() => onIngestAndRun(rawReviews)}
            className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium border border-slate-300 bg-white rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Play className="w-3 h-3" />
            Re-run Pipeline
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {lastRun.stageLogs.map((log) => (
            <div key={log.stageNumber} className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {log.status === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <h3 className="text-sm font-semibold text-slate-900">
                    Stage {log.stageNumber}: {log.stageName}
                  </h3>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  In: {log.recordsIn} · Out: {log.recordsOut}
                  {log.droppedOrFlagged > 0 && ` · Dropped: ${log.droppedOrFlagged}`} · {log.durationMs}ms
                </div>
              </div>
              <p className="mt-1.5 text-xs text-slate-700">{log.summary}</p>
              <ul className="mt-2 space-y-1 text-xs text-slate-500 list-disc list-inside">
                {log.details.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Rejected / Deduplicated Audit Log */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Data Quality Audit Log (Quarantined &amp; Deduplicated)</h2>
          <p className="text-xs text-slate-500 mt-0.5">{lastRun.rejected.length} record(s) intercepted prior to NLP scoring</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="px-4 py-2.5">Review ID</th>
                <th className="px-3 py-2.5">Stage</th>
                <th className="px-3 py-2.5">Hospital</th>
                <th className="px-3 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Raw Snippet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lastRun.rejected.map((rej, idx) => (
                <tr key={`${rej.reviewId}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono text-slate-800 whitespace-nowrap">{rej.reviewId}</td>
                  <td className="px-3 py-2.5 text-amber-800 font-medium whitespace-nowrap">{rej.stage}</td>
                  <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{rej.hospital}</td>
                  <td className="px-3 py-2.5 text-slate-700">{rej.reason}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 max-w-xs truncate">{rej.rawSnippet}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* PostgreSQL Idempotent Upsert Preview */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-2">
          <Database className="w-4 h-4 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">Stage 6 PostgreSQL Upsert Batch Preview</h2>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Generated from the first 3 processed rows. Interactive preview persists custom ingested data in browser storage; execute <span className="font-mono">schema.sql</span> and the n8n Postgres nodes to persist to a live PostgreSQL server.
        </p>
        <pre className="p-4 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto leading-relaxed">
          {lastRun.sampleSqlPreview}
        </pre>
      </section>
    </div>
  );
}
