import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { OpenRoadCellBlock, OpenRoadOutput } from '../engine/vlsiEngine';

interface OpenRoadPanelProps {
  openRoad: OpenRoadOutput;
}

const CELL_COLORS: Record<OpenRoadCellBlock['kind'], { fill: string; stroke: string; label: string }> = {
  exact_fa: { fill: 'rgba(6, 182, 212, 0.35)', stroke: '#06b6d4', label: 'Exact FA / 3:2 CSA' },
  approx_cell: { fill: 'rgba(245, 158, 11, 0.4)', stroke: '#f59e0b', label: 'Approx Compressor / OR' },
  and_array: { fill: 'rgba(56, 189, 248, 0.26)', stroke: '#38bdf8', label: 'Partial Product AND2' },
  cpa_stage: { fill: 'rgba(16, 185, 129, 0.35)', stroke: '#10b981', label: 'Final Carry-Propagate Adder' },
  clk_buf: { fill: 'rgba(236, 72, 153, 0.42)', stroke: '#ec4899', label: 'TritonCTS Clock Buffer' },
  reg_io: { fill: 'rgba(148, 163, 184, 0.25)', stroke: '#94a3b8', label: 'Input/Output DFF Register' },
};

export function OpenRoadPanel({ openRoad }: OpenRoadPanelProps) {
  const [hoveredCell, setHoveredCell] = useState<OpenRoadCellBlock | null>(null);
  const [showRouting, setShowRouting] = useState(true);
  const [showClockTree, setShowClockTree] = useState(true);
  const [artifactTab, setArtifactTab] = useState<'report' | 'config' | 'sdc'>('report');
  const [copied, setCopied] = useState(false);

  const activeArtifactText =
    artifactTab === 'report'
      ? openRoad.signoffReportText
      : artifactTab === 'config'
      ? openRoad.configMkText
      : openRoad.constraintSdcText;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeArtifactText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleDownload = () => {
    const ext = artifactTab === 'report' ? 'rpt' : artifactTab === 'config' ? 'mk' : 'sdc';
    const blob = new Blob([activeArtifactText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${openRoad.designName}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const dieW = openRoad.dieBoxUm[2];
  const dieH = openRoad.dieBoxUm[3];

  return (
    <div className="space-y-6">
      {/* Top Split: Interactive OpenROAD Physical Layout Map + Stage Flow */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_1fr] gap-6">
        {/* Interactive OpenROAD Floorplan & Routing Canvas */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                OpenROAD Physical Layout & Placement
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {openRoad.designName} · {openRoad.pdkName} · Die {dieW.toFixed(1)} × {dieH.toFixed(1)} µm
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRouting((v) => !v)}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                  showRouting
                    ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                    : 'border-slate-700 text-slate-400'
                }`}
              >
                M1–M4 Routes
              </button>
              <button
                type="button"
                onClick={() => setShowClockTree((v) => !v)}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                  showClockTree
                    ? 'border-pink-500/40 bg-pink-500/10 text-pink-300'
                    : 'border-slate-700 text-slate-400'
                }`}
              >
                CTS Spine
              </button>
            </div>
          </div>

          <div className="relative bg-[#070A10] border border-slate-800 rounded-lg p-3 flex-1 flex items-center justify-center">
            <svg viewBox="0 0 520 380" className="w-full h-auto max-h-[360px]" role="img" aria-label="OpenROAD physical floorplan and standard cell placement">
              {/* Die Outer Boundary */}
              <rect
                x={24}
                y={22}
                width={472}
                height={336}
                fill="#0b101b"
                stroke="#334155"
                strokeWidth={1.5}
              />
              {/* PDN Power Ring */}
              <rect
                x={34}
                y={32}
                width={452}
                height={316}
                fill="none"
                stroke="#f59e0b"
                strokeOpacity={0.4}
                strokeWidth={2}
              />
              {/* Core Area Boundary */}
              <rect
                x={46}
                y={44}
                width={428}
                height={292}
                fill="#090d16"
                stroke="#1e293b"
                strokeDasharray="4 4"
                strokeWidth={1}
              />

              {/* Standard Cell Rows */}
              {Array.from({ length: 8 }).map((_, r) => (
                <line
                  key={`row-${r}`}
                  x1={46}
                  y1={44 + (r / 8) * 292}
                  x2={474}
                  y2={44 + (r / 8) * 292}
                  stroke="rgba(148,163,184,0.08)"
                  strokeWidth={1}
                />
              ))}

              {/* Optional Metal Routing Tracks */}
              {showRouting &&
                Array.from({ length: 14 }).map((_, idx) => {
                  const y = 52 + idx * 21;
                  const x = 60 + idx * 30;
                  return (
                    <g key={`route-${idx}`} opacity={0.38}>
                      <line x1={48} y1={y} x2={472} y2={y} stroke="#0284c7" strokeWidth={0.8} />
                      <line x1={x} y1={46} x2={x} y2={334} stroke="#d97706" strokeWidth={0.8} />
                    </g>
                  );
                })}

              {/* Placed Standard Cells */}
              {openRoad.placedCells.map((cell) => {
                const cx = 46 + cell.x * 428;
                const cy = 44 + cell.y * 292;
                const cw = cell.w * 428;
                const ch = cell.h * 292;
                const palette = CELL_COLORS[cell.kind];
                const isHovered = hoveredCell?.id === cell.id;
                return (
                  <rect
                    key={cell.id}
                    x={cx}
                    y={cy}
                    width={cw}
                    height={ch}
                    rx={1.5}
                    fill={palette.fill}
                    stroke={isHovered ? '#ffffff' : palette.stroke}
                    strokeWidth={isHovered ? 1.6 : 0.8}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setHoveredCell(cell)}
                    onMouseLeave={() => setHoveredCell(null)}
                  />
                );
              })}

              {/* Optional Clock Tree H-Spine */}
              {showClockTree && (
                <g stroke="#ec4899" strokeWidth={1.8} fill="none" opacity={0.85}>
                  <path d="M 260 32 L 260 190 M 130 190 L 390 190 M 130 95 L 130 285 M 390 95 L 390 285" />
                  <circle cx={260} cy={190} r={3.5} fill="#ec4899" />
                  <circle cx={130} cy={190} r={2.5} fill="#ec4899" />
                  <circle cx={390} cy={190} r={2.5} fill="#ec4899" />
                </g>
              )}

              {/* Dimension labels */}
              <text x={260} y={14} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
                DIE WIDTH: {dieW.toFixed(2)} µm
              </text>
              <text
                x={14}
                y={190}
                textAnchor="middle"
                transform="rotate(-90, 14, 190)"
                className="fill-slate-400 text-[10px] font-mono"
              >
                DIE HEIGHT: {dieH.toFixed(2)} µm
              </text>
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-400">
              {Object.entries(CELL_COLORS).map(([key, val]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-xs inline-block border"
                    style={{ backgroundColor: val.fill, borderColor: val.stroke }}
                  />
                  {val.label}
                </span>
              ))}
            </div>
            <div className="font-mono text-cyan-300 tabular-nums min-h-[18px]">
              {hoveredCell
                ? `${hoveredCell.label} (${(hoveredCell.x * dieW).toFixed(1)}, ${(hoveredCell.y * dieH).toFixed(1)} µm)`
                : `DRC: ${openRoad.drcViolations} · LVS: ${openRoad.lvsStatus}`}
            </div>
          </div>
        </section>

        {/* OpenROAD Stage Flow & Metal Layer Table */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-semibold text-slate-100">
                OpenROAD RTL-to-GDSII Pipeline
              </h3>
              <span className="text-xs font-mono text-emerald-400">
                Signoff: {openRoad.drcViolations} DRC · {openRoad.lvsStatus}
              </span>
            </div>

            <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg overflow-hidden">
              {openRoad.stages.map((st) => (
                <div
                  key={st.stage}
                  className="grid grid-cols-[1.25fr_1fr_auto] items-center gap-3 px-3.5 py-2.5 bg-[#0A0F1A] text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-100">{st.stage}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{st.tool}</div>
                  </div>
                  <div className="font-mono text-slate-200 tabular-nums">
                    <div>{st.primaryMetric}</div>
                    <div className="text-[11px] text-slate-400">{st.secondaryMetric}</div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      st.status === 'PASS' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {st.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-medium text-slate-300 mb-2">
              FastRoute / TritonRoute Metal Layer Breakdown
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {openRoad.metalLayers.map((ml) => (
                <div key={ml.layer} className="bg-[#0A0F1A] border border-slate-800 rounded-lg p-2.5 text-xs">
                  <div className="font-mono font-semibold text-cyan-300">{ml.layer}</div>
                  <div className="text-[11px] text-slate-400">{ml.direction}</div>
                  <div className="mt-1.5 font-mono text-slate-100 tabular-nums">
                    {ml.wirelengthUm.toFixed(0)} µm
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {ml.trackUsagePct}% track · {ml.viaCount} vias
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom OpenROAD Exportable Scripts & Signoff Report */}
      <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-1 bg-[#090D16] p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setArtifactTab('report')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                artifactTab === 'report' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              openroad_signoff.rpt
            </button>
            <button
              type="button"
              onClick={() => setArtifactTab('config')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                artifactTab === 'config' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              config.mk
            </button>
            <button
              type="button"
              onClick={() => setArtifactTab('sdc')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                artifactTab === 'sdc' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              constraint.sdc
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export File
            </button>
          </div>
        </div>

        <pre className="bg-[#070A10] border border-slate-800 rounded-lg p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
          {activeArtifactText}
        </pre>
      </section>
    </div>
  );
}
