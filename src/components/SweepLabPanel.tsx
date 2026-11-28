import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Trash2 } from 'lucide-react';
import type { AnalysisConfig, MultiplierTopology, ParetoPoint } from '../engine/vlsiEngine';

export interface SavedRunItem {
  id: string;
  timestampIso: string;
  config: AnalysisConfig;
  predictedAreaUm2: number;
  accuracyPct: number;
  nmed: number;
  totalPowerUw: number;
  criticalDelayNs: number;
  wirelengthUm: number;
  edap: number;
  exactProduct: number;
  approxProduct: number;
}

interface SweepLabPanelProps {
  paretoPoints: ParetoPoint[];
  historyRuns: SavedRunItem[];
  activeTopology: MultiplierTopology;
  activeApproxDepth: number;
  onLoadDesign: (topology: MultiplierTopology, approxDepth: number) => void;
  onReplayRun: (config: AnalysisConfig) => void;
  onDeleteRun: (id: string) => void;
}

type SortKey = 'areaUm2' | 'accuracyPct' | 'nmed' | 'powerUw' | 'delayNs' | 'edap';

export function SweepLabPanel({
  paretoPoints,
  historyRuns,
  activeTopology,
  activeApproxDepth,
  onLoadDesign,
  onReplayRun,
  onDeleteRun,
}: SweepLabPanelProps) {
  const [sortKey, setSortKey] = useState<SortKey>('edap');
  const [sortAsc, setSortAsc] = useState(true);
  const [topoFilter, setTopoFilter] = useState<'all' | MultiplierTopology>('all');

  const sortedRows = useMemo(() => {
    const filtered =
      topoFilter === 'all' ? paretoPoints : paretoPoints.filter((p) => p.topology === topoFilter);
    return [...filtered].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortAsc ? diff : -diff;
    });
  }, [paretoPoints, topoFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(key !== 'accuracyPct');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Topology',
      'ApproxDepth_k',
      'Area_um2',
      'Power_uW',
      'Delay_ns',
      'Accuracy_pct',
      'NMED',
      'MRED',
      'ErrorRate_pct',
      'EDAP',
    ];
    const lines = [headers.join(',')];
    for (const p of sortedRows) {
      lines.push(
        [
          p.topology,
          p.approxDepth,
          p.areaUm2,
          p.powerUw,
          p.delayNs,
          p.accuracyPct,
          p.nmed.toExponential(4),
          p.mred.toExponential(4),
          p.errorRatePct,
          p.edap,
        ].join(',')
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'siliconsense_8bit_multiplier_sweep.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Multi-Architecture Exhaustive Sweep Matrix */}
      <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Multi-Architecture Exhaustive Benchmark Matrix
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              65,536-input exhaustive accuracy paired with ML physical area, delay & power predictions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={topoFilter}
              onChange={(e) => setTopoFilter(e.target.value as 'all' | MultiplierTopology)}
              className="bg-[#090D16] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="all">All Topologies</option>
              <option value="exact_array">Exact Array</option>
              <option value="exact_wallace">Wallace Tree</option>
              <option value="bam">BAM</option>
              <option value="etm">ETM</option>
              <option value="drum">DRUM</option>
              <option value="kulkarni">Kulkarni 2x2</option>
              <option value="loba">LoBA</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#090D16] border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3 font-medium">Topology</th>
                <th className="py-2.5 px-3 font-medium">k</th>
                <th className="py-2.5 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('areaUm2')}
                    className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                  >
                    Area (µm²) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('accuracyPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                  >
                    Accuracy <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('nmed')}
                    className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                  >
                    NMED <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('powerUw')}
                    className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                  >
                    Power (µW) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('delayNs')}
                    className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                  >
                    Delay (ns) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('edap')}
                    className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                  >
                    EDAP <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {sortedRows.map((row) => {
                const isActive =
                  row.topology === activeTopology && row.approxDepth === activeApproxDepth;
                return (
                  <tr
                    key={`${row.topology}-${row.approxDepth}`}
                    className={
                      isActive
                        ? 'bg-cyan-500/10 text-slate-100'
                        : 'bg-[#0B101B] hover:bg-[#111827] text-slate-300'
                    }
                  >
                    <td className="py-2.5 px-3 font-sans font-medium text-slate-100">
                      {row.topologyShort}
                    </td>
                    <td className="py-2.5 px-3">{row.approxDepth}</td>
                    <td className="py-2.5 px-3">{row.areaUm2.toFixed(1)}</td>
                    <td className="py-2.5 px-3 text-emerald-400">{row.accuracyPct.toFixed(2)}%</td>
                    <td className="py-2.5 px-3">{row.nmed.toExponential(2)}</td>
                    <td className="py-2.5 px-3">{row.powerUw.toFixed(1)}</td>
                    <td className="py-2.5 px-3">{row.delayNs.toFixed(3)}</td>
                    <td className="py-2.5 px-3 text-cyan-300">{row.edap.toFixed(0)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onLoadDesign(row.topology, row.approxDepth)}
                        className="font-sans px-2.5 py-1 text-[11px] font-medium rounded border border-slate-700 hover:border-cyan-400 text-slate-200 hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        {isActive ? 'Active' : 'Inspect'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Persisted Analysis Run History */}
      <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Recorded Experiment Runs
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Server-persisted configuration snapshots · Click Replay to restore parameters & 3D layout
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums">{historyRuns.length} runs</span>
        </div>

        {historyRuns.length === 0 ? (
          <div className="text-xs text-slate-400 py-6 text-center border border-slate-800 rounded-lg bg-[#090D16]">
            No runs recorded yet. Click Run Analysis in the top bar to save a configuration snapshot.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {historyRuns.map((run) => (
              <div
                key={run.id}
                className="bg-[#090D16] border border-slate-800 rounded-lg p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-slate-100">
                      {run.config.topology.toUpperCase()} · k={run.config.approxDepth}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 tabular-nums mt-0.5">
                      {run.config.operandA} × {run.config.operandB} = {run.approxProduct} (exact{' '}
                      {run.exactProduct})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRun(run.id)}
                    aria-label="Delete run"
                    className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-2 border-t border-slate-800/80">
                  <div>
                    <div className="text-[10px] text-slate-500">Area</div>
                    <div className="text-slate-200">{run.predictedAreaUm2.toFixed(0)} µm²</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Accuracy</div>
                    <div className="text-emerald-400">{run.accuracyPct.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">WL</div>
                    <div className="text-cyan-300">{run.wirelengthUm.toFixed(0)} µm</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] font-mono text-slate-500">
                    {run.config.processNode} · {run.config.vdd.toFixed(2)}V
                  </span>
                  <button
                    type="button"
                    onClick={() => onReplayRun(run.config)}
                    className="px-2.5 py-1 text-xs font-medium text-cyan-300 hover:text-cyan-200 border border-cyan-500/30 bg-cyan-500/10 rounded transition-colors cursor-pointer"
                  >
                    Replay Run
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
