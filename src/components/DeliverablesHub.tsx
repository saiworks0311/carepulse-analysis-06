import { useState } from 'react';
import { Download, Copy, Check, FolderArchive, FileCode2 } from 'lucide-react';
import type { DeliverableFile } from '../types/analytics';
import { getMimeForLanguage, triggerDownload } from '../utils/download';

interface DeliverablesHubProps {
  files: DeliverableFile[];
  onDownloadBundle: () => Promise<void>;
  bundling: boolean;
}

export default function DeliverablesHub({
  files,
  onDownloadBundle,
  bundling,
}: DeliverablesHubProps) {
  const [activeId, setActiveId] = useState<string>(files[0]?.id ?? 'n8n-json');
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.id === activeId) ?? files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Code &amp; Portfolio Deliverables</h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect or download all {files.length} production artifacts individually or as one complete portfolio ZIP archive.
          </p>
        </div>
        <button
          type="button"
          disabled={bundling}
          onClick={onDownloadBundle}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <FolderArchive className="w-3.5 h-3.5" />
          {bundling ? 'Building ZIP...' : 'Download Full Portfolio (.zip)'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* File List */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 overflow-hidden">
          {files.map((file) => {
            const active = file.id === activeFile?.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => {
                  setActiveId(file.id);
                  setCopied(false);
                }}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                    <span className={`text-xs font-mono font-medium truncate ${active ? 'text-teal-900' : 'text-slate-800'}`}>
                      {file.filename}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {(file.content.length / 1024).toFixed(1)} KB
                  </span>
                </div>
                <div className="mt-1 pl-6 text-[11px] text-slate-500">
                  {file.category} · {file.title}
                </div>
              </button>
            );
          })}
        </aside>

        {/* File Viewer */}
        {activeFile && (
          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500">{activeFile.category} · {activeFile.language.toUpperCase()}</div>
                <h2 className="text-base font-semibold text-slate-900 font-mono mt-0.5">{activeFile.filename}</h2>
                <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">{activeFile.description}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload(activeFile.filename, activeFile.content, getMimeForLanguage(activeFile.language))}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>

            <pre className="p-5 bg-slate-950 text-slate-100 text-[11.5px] font-mono overflow-x-auto max-h-[620px] leading-relaxed">
              {activeFile.content}
            </pre>
          </section>
        )}
      </div>
    </div>
  );
}
