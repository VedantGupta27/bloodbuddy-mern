import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  GitBranch,
  Search,
} from 'lucide-react';
import {
  ARCHITECTURE_FLOWCHARTS,
  FUNCTION_NOTES,
  buildFullMarkdownReport,
} from '../data/functionNotes';
const LAYERS = [
  'ALL',
  'Backend Auth & Privacy',
  'Backend Geo & Matching',
  'Backend OCR & Persistence',
  'Real-Time Socket.io',
  'Google Maps Platform',
  'Frontend Core Workflows',
];

/**
 * Component: ArchitectureReportNotes
 * Purpose: Interactive academic report companion providing copyable Mermaid & ASCII
 *          flowcharts and searchable per-function engineering specifications.
 */
export function ArchitectureReportNotes() {
  const [selectedLayer, setSelectedLayer] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState(FUNCTION_NOTES[0].id);
  const [copiedKey, setCopiedKey] = useState(null);
  const [diagramFormat, setDiagramFormat] = useState('mermaid');
  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FUNCTION_NOTES.filter((fn) => {
      if (selectedLayer !== 'ALL' && fn.layer !== selectedLayer) return false;
      if (!q) return true;
      return (
        fn.name.toLowerCase().includes(q) ||
        fn.purpose.toLowerCase().includes(q) ||
        fn.modulePath.toLowerCase().includes(q)
      );
    });
  }, [selectedLayer, searchQuery]);
  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };
  const downloadMarkdownReport = () => {
    const content = buildFullMarkdownReport();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'BloodBuddy-Architecture-And-Function-Notes.md';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header & Export CTA */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold text-slate-900 text-balance">
            Architecture Flowcharts & Per-Function Report Notes
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Detailed engineering documentation for every backend and frontend function, paired with
            copy-ready Mermaid and ASCII flowcharts for your project report.
          </p>
        </div>

        <button
          type="button"
          onClick={downloadMarkdownReport}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Download className="h-4 w-4" />
          Export Full Report Notes (.md)
        </button>
      </div>

      {/* Section 1: Flowcharts Gallery */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-red-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              System Architecture & Decision Flowcharts
            </h2>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setDiagramFormat('mermaid')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                diagramFormat === 'mermaid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mermaid Diagram Code
            </button>
            <button
              type="button"
              onClick={() => setDiagramFormat('ascii')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                diagramFormat === 'ascii'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ASCII Block Diagram
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {ARCHITECTURE_FLOWCHARTS.map((fc) => {
            const code = diagramFormat === 'mermaid' ? fc.mermaidCode : fc.asciiDiagram;
            const copyKey = `${fc.id}-${diagramFormat}`;
            const isCopied = copiedKey === copyKey;
            return (
              <div
                key={fc.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">{fc.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{fc.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(copyKey, code)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="mt-3 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-100">
                    <code>{code}</code>
                  </pre>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Per-Function Reference Encyclopedia */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-red-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Detailed Function-by-Function Specification ({filteredNotes.length})
            </h2>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter functions or modules..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-red-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Layer Filter Bar */}
        <div className="flex flex-wrap gap-1.5">
          {LAYERS.map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={() => setSelectedLayer(layer)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedLayer === layer
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {layer === 'ALL' ? 'All Layers' : layer}
            </button>
          ))}
        </div>

        {/* Function Cards */}
        <div className="space-y-3">
          {filteredNotes.map((fn) => {
            const open = expandedId === fn.id;
            const fnMarkdown = [
              `### ${fn.name}`,
              `- **Layer:** ${fn.layer}`,
              `- **File:** \`${fn.modulePath}\``,
              `- **Signature:** \`${fn.signature}\``,
              `- **Purpose:** ${fn.purpose}`,
              `- **Inputs:** ${fn.inputs.join('; ')}`,
              `- **Outputs:** ${fn.outputs.join('; ')}`,
              `- **Flowchart Steps:**\n${fn.flowchartSteps.map((s) => `  - ${s}`).join('\n')}`,
              `- **Security / Complexity:** ${fn.securityOrComplexityNote}`,
            ].join('\n');
            return (
              <div
                key={fn.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : fn.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-red-700">{fn.layer}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{fn.modulePath}</span>
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-slate-900">
                      {fn.name}
                    </div>
                  </div>
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {open && (
                  <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 px-5 py-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <code className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800">
                        {fn.signature}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(fn.id, fnMarkdown)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {copiedKey === fn.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Copied Note</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Markdown</span>
                          </>
                        )}
                      </button>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700">{fn.purpose}</p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                        <div className="font-semibold text-slate-900">Inputs</div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                          {fn.inputs.map((inp, i) => (
                            <li key={i}>{inp}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                        <div className="font-semibold text-slate-900">Outputs</div>
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                          {fn.outputs.map((out, i) => (
                            <li key={i}>{out}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                      <div className="font-semibold text-slate-900">
                        Step-by-Step Flowchart Execution
                      </div>
                      <ol className="mt-2 space-y-1.5 text-slate-700">
                        {fn.flowchartSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>

                    <div className="text-slate-600">
                      <strong className="text-slate-900">Security & Complexity Note:</strong>{' '}
                      {fn.securityOrComplexityNote}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
