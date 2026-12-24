import { useMemo, useState } from 'react';
import { Copy, Check, Download, ArrowRight, ShieldCheck } from 'lucide-react';
import { N8N_NODE_SPECS, buildImportableN8nJson } from '../deliverables/n8nWorkflow';
import type { N8nNodeSpec } from '../types/analytics';
import { triggerDownload } from '../utils/download';

const CATEGORY_ACCENT: Record<N8nNodeSpec['category'], string> = {
  Trigger: 'text-teal-700',
  Ingestion: 'text-sky-700',
  ETL: 'text-amber-700',
  NLP: 'text-indigo-700',
  Sentiment: 'text-violet-700',
  Analytics: 'text-emerald-700',
  Database: 'text-slate-800',
  Reporting: 'text-teal-800',
  'Error Handling': 'text-red-700',
};

const NODE_W = 190;
const NODE_H = 82;
const COL_GAP = 56;
const ROW_GAP = 52;
const PAD_X = 28;
const PAD_Y = 30;

export default function WorkflowView() {
  const [selectedId, setSelectedId] = useState<string>('etl-clean-dedup');
  const [copied, setCopied] = useState(false);
  const [showJson, setShowJson] = useState(false);

  const n8nJson = useMemo(() => buildImportableN8nJson(), []);
  const selected = N8N_NODE_SPECS.find((n) => n.id === selectedId) ?? N8N_NODE_SPECS[0];

  const getPos = (node: N8nNodeSpec) => ({
    x: PAD_X + node.column * (NODE_W + COL_GAP),
    y: PAD_Y + node.row * (NODE_H + ROW_GAP),
  });

  const canvasW = PAD_X * 2 + 11 * NODE_W + 10 * COL_GAP;
  const canvasH = PAD_Y * 2 + 2 * NODE_H + ROW_GAP;

  const edges = useMemo(() => {
    const out: { key: string; d: string; isError: boolean }[] = [];
    for (const src of N8N_NODE_SPECS) {
      const p1 = getPos(src);
      for (const targetId of src.connectionsTo) {
        const dst = N8N_NODE_SPECS.find((n) => n.id === targetId);
        if (!dst) continue;
        const p2 = getPos(dst);
        const x1 = p1.x + NODE_W;
        const y1 = p1.y + NODE_H / 2;
        const x2 = p2.x;
        const y2 = p2.y + NODE_H / 2;
        const midX = x1 + (x2 - x1) / 2;
        const d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
        out.push({
          key: `${src.id}->${dst.id}`,
          d,
          isError: src.category === 'Error Handling' || dst.id === 'log-rejected',
        });
      }
    }
    return out;
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(n8nJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">n8n Workflow Architecture</h1>
          <p className="mt-1 text-sm text-slate-500">
            Modular 7-stage automation blueprint ({N8N_NODE_SPECS.length} documented nodes) with retry policies, error isolation, and PostgreSQL archival.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied JSON' : 'Copy JSON'}
          </button>
          <button
            type="button"
            onClick={() => triggerDownload('carepulse_n8n_workflow.json', n8nJson, 'application/json;charset=utf-8')}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download n8n JSON
          </button>
        </div>
      </div>

      {/* Scrollable Node Graph Canvas */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>Scroll horizontally to inspect all 7 stages · Click any node to view purpose, configuration, and connections</span>
          <span className="font-mono text-slate-400">executionOrder: v1</span>
        </div>
        <div
          className="overflow-x-auto"
          style={{
            backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
            backgroundSize: '18px 18px',
            backgroundColor: '#FAFCFE',
          }}
        >
          <div className="relative" style={{ width: canvasW, height: canvasH }}>
            <svg className="absolute inset-0 pointer-events-none" width={canvasW} height={canvasH}>
              <defs>
                <marker id="arrow-main" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="#64748B" />
                </marker>
                <marker id="arrow-err" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                  <polygon points="0 0, 8 3, 0 6" fill="#DC2626" />
                </marker>
              </defs>
              {edges.map((e) => (
                <path
                  key={e.key}
                  d={e.d}
                  fill="none"
                  stroke={e.isError ? '#DC2626' : '#64748B'}
                  strokeWidth={e.isError ? 1.5 : 1.75}
                  strokeDasharray={e.isError ? '5 4' : undefined}
                  markerEnd={e.isError ? 'url(#arrow-err)' : 'url(#arrow-main)'}
                  opacity={0.75}
                />
              ))}
            </svg>

            {N8N_NODE_SPECS.map((node) => {
              const p = getPos(node);
              const active = node.id === selected.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }}
                  className={`absolute text-left p-3 rounded-lg border transition-all cursor-pointer ${
                    active
                      ? 'bg-white border-teal-700 ring-2 ring-teal-700/15 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-medium">
                    <span className={CATEGORY_ACCENT[node.category]}>Stage {node.stage} · {node.category}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-900 leading-snug line-clamp-2">
                    {node.name}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-400 truncate">{node.type.replace('n8n-nodes-base.', '')}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Node Detail Inspector */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Stage {selected.stage} · {selected.category} · <span className="font-mono">{selected.type}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">{selected.name}</h2>
          </div>
          <div className="text-xs text-slate-600 font-mono">Retry policy: {selected.retryPolicy}</div>
        </div>

        <p className="mt-4 text-sm text-slate-700 leading-relaxed max-w-3xl">{selected.purpose}</p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <div className="font-semibold text-slate-800 mb-2">Inputs</div>
            <ul className="space-y-1 text-slate-600 list-disc list-inside">
              {selected.inputs.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-2">Outputs</div>
            <ul className="space-y-1 text-slate-600 list-disc list-inside">
              {selected.outputs.map((o) => <li key={o}>{o}</li>)}
            </ul>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-2">Key Configuration</div>
            <ul className="space-y-1 text-slate-600 list-disc list-inside">
              {selected.keyConfig.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Connects to:</span>
          {selected.connectionsTo.length === 0 ? (
            <span className="text-slate-500">Terminal node (persists or delivers output)</span>
          ) : (
            selected.connectionsTo.map((tid) => {
              const target = N8N_NODE_SPECS.find((n) => n.id === tid);
              if (!target) return null;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => setSelectedId(tid)}
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium cursor-pointer"
                >
                  <ArrowRight className="w-3 h-3" />
                  {target.name}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Node Index Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Complete Node Reference</h2>
          <p className="text-xs text-slate-500 mt-0.5">Every node's role, connections, and fault-tolerance policy</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="px-4 py-2.5">Stage</th>
                <th className="px-3 py-2.5">Node Name</th>
                <th className="px-3 py-2.5">Purpose</th>
                <th className="px-4 py-2.5">Connections</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {N8N_NODE_SPECS.map((n) => (
                <tr
                  key={n.id}
                  onClick={() => setSelectedId(n.id)}
                  className={`cursor-pointer transition-colors ${selectedId === n.id ? 'bg-teal-50/50' : 'hover:bg-slate-50'}`}
                >
                  <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap align-top">{n.stage}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap align-top">
                    <div className="font-semibold text-slate-900">{n.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{n.type}</div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 leading-relaxed max-w-md">{n.purpose}</td>
                  <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap align-top">
                    {n.connectionsTo.length
                      ? n.connectionsTo.map((cid) => N8N_NODE_SPECS.find((x) => x.id === cid)?.name).filter(Boolean).join(', ')
                      : 'End of branch'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Credentials & Security Setup */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
          <h2 className="text-base font-semibold text-slate-900">Credentials &amp; Environment Configuration</h2>
        </div>
        <p className="text-xs text-slate-600">
          Zero credentials or API keys are embedded inside <span className="font-mono">carepulse_n8n_workflow.json</span>. Configure these named secrets in your n8n instance after importing:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-xs">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="font-semibold text-slate-900">Postgres_CarePulse</div>
            <p className="text-slate-600 mt-1">Host, Port (5432), Database (<span className="font-mono">carepulse_analytics</span>), User, Password stored in n8n Postgres Credential Vault.</p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="font-semibold text-slate-900">SMTP_Ops_Relay (Optional)</div>
            <p className="text-slate-600 mt-1">Used by the summary email node. Provide <span className="font-mono">ALERT_FROM_EMAIL</span> and <span className="font-mono">OPS_REPORT_EMAIL</span> via environment variables.</p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="font-semibold text-slate-900">Future Webhook Auth</div>
            <p className="text-slate-600 mt-1">Header-based API key authentication stored in n8n Header Auth Credential when connecting live survey or Google Reviews APIs.</p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
          >
            {showJson ? 'Hide importable JSON preview' : 'Show importable JSON preview'}
          </button>
          {showJson && (
            <pre className="mt-3 p-4 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto max-h-96 leading-relaxed">
              {n8nJson}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
