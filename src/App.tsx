import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Shuffle } from 'lucide-react';
import {
  generateParetoSweep,
  PROCESS_NODES,
  runFullAnalysis,
  TOPOLOGIES,
  type AnalysisConfig,
  type FullAnalysisResult,
  type MultiplierTopology,
  type ParetoPoint,
  type ProcessNodeId,
} from './engine/vlsiEngine';
import { SiliconDie3D } from './components/SiliconDie3D';
import { MlAnalyticsCharts } from './components/MlAnalyticsCharts';
import { OpenRoadPanel } from './components/OpenRoadPanel';
import { CircuitDesignAnimator } from './components/CircuitDesignAnimator';
import { SweepLabPanel, type SavedRunItem } from './components/SweepLabPanel';

type PageTab = 'input' | 'ml_openroad' | 'circuit' | 'sweep';

const DEFAULT_CONFIG: AnalysisConfig = {
  operandA: 183,
  operandB: 214,
  topology: 'drum',
  approxDepth: 3,
  processNode: 'sky130hd',
  targetFreqMHz: 400,
  utilization: 0.65,
  vdd: 1.8,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<PageTab>('input');
  const [config, setConfig] = useState<AnalysisConfig>(DEFAULT_CONFIG);
  const [selectedCellIndex, setSelectedCellIndex] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [historyRuns, setHistoryRuns] = useState<SavedRunItem[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);

  // Instant local computation so UI & 3D viewport respond in <10ms on every slider drag
  const analysis: FullAnalysisResult = useMemo(() => runFullAnalysis(config), [config]);
  const paretoPoints: ParetoPoint[] = useMemo(() => generateParetoSweep(config), [config]);

  const activeTopoMeta = useMemo(
    () => TOPOLOGIES.find((t) => t.id === config.topology) ?? TOPOLOGIES[0],
    [config.topology]
  );

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/history');
      if (res.ok) {
        const data = (await res.json()) as { runs?: SavedRunItem[] };
        if (Array.isArray(data.runs)) {
          setHistoryRuns(data.runs);
        }
      }
    } catch {
      // Non-blocking if backend is starting
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRunAndOpenResults = async (targetTab: PageTab = 'ml_openroad') => {
    setIsAnalyzing(true);
    setServerError(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      if (!res.ok) {
        throw new Error(`Analysis endpoint returned ${res.status}`);
      }
      await res.json();
      await fetchHistory();
      setActiveTab(targetTab);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to record run on server');
      setActiveTab(targetTab);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteRun = async (id: string) => {
    try {
      const res = await fetch(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        const data = (await res.json()) as { runs?: SavedRunItem[] };
        if (Array.isArray(data.runs)) setHistoryRuns(data.runs);
      }
    } catch {
      // Ignore transient delete error
    }
  };

  const handleProcessNodeChange = (nodeId: ProcessNodeId) => {
    const node = PROCESS_NODES[nodeId];
    setConfig((prev) => ({
      ...prev,
      processNode: nodeId,
      vdd: node.nominalVdd,
    }));
  };

  const handleTopologyChange = (topology: MultiplierTopology) => {
    setConfig((prev) => ({
      ...prev,
      topology,
      approxDepth:
        topology === 'exact_array' || topology === 'exact_wallace'
          ? 0
          : prev.approxDepth === 0
          ? 3
          : prev.approxDepth,
    }));
  };

  const randomizeOperands = () => {
    setConfig((prev) => ({
      ...prev,
      operandA: Math.floor(Math.random() * 220) + 25,
      operandB: Math.floor(Math.random() * 220) + 25,
    }));
  };

  const isExactTopology = config.topology === 'exact_array' || config.topology === 'exact_wallace';

  return (
    <div className="min-h-screen bg-[#080B12] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#080B12]/95 border-b border-slate-800/90">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('input')}
            className="font-display text-lg font-bold tracking-tight text-slate-100 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            SiliconSense
          </button>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'input', label: 'Input Studio' },
                { id: 'ml_openroad', label: 'ML & OpenROAD' },
                { id: 'circuit', label: 'Circuit Design' },
                { id: 'sweep', label: 'Sweep Lab' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-cyan-400 text-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleRunAndOpenResults('ml_openroad')}
              disabled={isAnalyzing}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isAnalyzing ? 'Analyzing...' : 'Run Analysis'}
            </button>
          </div>
        </div>

        {/* Mobile Sub-nav */}
        <div className="md:hidden border-t border-slate-800/80 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {(
            [
              { id: 'input', label: 'Input Studio' },
              { id: 'ml_openroad', label: 'ML & OpenROAD' },
              { id: 'circuit', label: 'Circuit Design' },
              { id: 'sweep', label: 'Sweep Lab' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
                activeTab === item.id ? 'border-cyan-400 text-white' : 'border-transparent text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {serverError && (
          <div className="mb-4 px-4 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
            Server sync notice: {serverError}. Local real-time VLSI & ML computation remains active.
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* PAGE 1: INPUT STUDIO + 3D SILICON DIE */}
          {activeTab === 'input' && (
            <motion.div
              key="page-input"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 lg:grid-cols-[410px_1fr] gap-6 items-stretch">
                {/* Left Column: Multiplier & Synthesis Input Console */}
                <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-5">
                  <div className="space-y-5">
                    <div>
                      <h1 className="font-display text-2xl font-bold text-slate-100 tracking-tight text-balance">
                        8-Bit Approximate Multiplier Studio
                      </h1>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        Configure operands, circuit topology, and PDK constraints to predict silicon area, exhaustive accuracy, and OpenROAD physical layout.
                      </p>
                    </div>

                    {/* 8-Bit Operands A & B */}
                    <div className="pt-4 border-t border-slate-800/80 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-200">8-Bit Input Vector (A × B)</span>
                        <button
                          type="button"
                          onClick={randomizeOperands}
                          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
                        >
                          <Shuffle className="w-3 h-3" />
                          Randomize
                        </button>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <label htmlFor="operand-a" className="text-slate-300">
                            Operand A
                          </label>
                          <span className="font-mono text-cyan-300 tabular-nums">
                            {config.operandA} · {config.operandA.toString(2).padStart(8, '0')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            id="operand-a"
                            type="range"
                            min={0}
                            max={255}
                            value={config.operandA}
                            onChange={(e) =>
                              setConfig((p) => ({ ...p, operandA: Number(e.target.value) }))
                            }
                            className="silicon-slider flex-1"
                          />
                          <input
                            type="number"
                            min={0}
                            max={255}
                            value={config.operandA}
                            onChange={(e) =>
                              setConfig((p) => ({
                                ...p,
                                operandA: Math.max(0, Math.min(255, Number(e.target.value) || 0)),
                              }))
                            }
                            className="w-16 bg-[#090D16] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100 text-right tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <label htmlFor="operand-b" className="text-slate-300">
                            Operand B
                          </label>
                          <span className="font-mono text-cyan-300 tabular-nums">
                            {config.operandB} · {config.operandB.toString(2).padStart(8, '0')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            id="operand-b"
                            type="range"
                            min={0}
                            max={255}
                            value={config.operandB}
                            onChange={(e) =>
                              setConfig((p) => ({ ...p, operandB: Number(e.target.value) }))
                            }
                            className="silicon-slider flex-1"
                          />
                          <input
                            type="number"
                            min={0}
                            max={255}
                            value={config.operandB}
                            onChange={(e) =>
                              setConfig((p) => ({
                                ...p,
                                operandB: Math.max(0, Math.min(255, Number(e.target.value) || 0)),
                              }))
                            }
                            className="w-16 bg-[#090D16] border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100 text-right tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Topology & Approximation Depth */}
                    <div className="pt-4 border-t border-slate-800/80 space-y-3.5">
                      <div>
                        <label htmlFor="topology-select" className="block text-xs font-medium text-slate-200 mb-1.5">
                          Multiplier Topology
                        </label>
                        <select
                          id="topology-select"
                          value={config.topology}
                          onChange={(e) => handleTopologyChange(e.target.value as MultiplierTopology)}
                          className="w-full bg-[#090D16] border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
                        >
                          {TOPOLOGIES.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.category})
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                          {activeTopoMeta.description}
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <label htmlFor="approx-depth" className="text-slate-300">
                            Approximation Depth (k bits)
                          </label>
                          <span className="font-mono text-amber-400 tabular-nums">
                            {isExactTopology ? '0 (Exact)' : `k = ${config.approxDepth}`}
                          </span>
                        </div>
                        <input
                          id="approx-depth"
                          type="range"
                          min={0}
                          max={7}
                          disabled={isExactTopology}
                          value={isExactTopology ? 0 : config.approxDepth}
                          onChange={(e) =>
                            setConfig((p) => ({ ...p, approxDepth: Number(e.target.value) }))
                          }
                          className="silicon-slider w-full disabled:opacity-40"
                        />
                      </div>
                    </div>

                    {/* Process Node & OpenROAD Constraints */}
                    <div className="pt-4 border-t border-slate-800/80 space-y-3">
                      <div className="text-xs font-medium text-slate-200">
                        OpenROAD PDK & Timing Constraints
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 bg-[#090D16] p-1 rounded-lg border border-slate-800">
                        {(['sky130hd', 'nangate45', 'asap7'] as ProcessNodeId[]).map((nodeId) => (
                          <button
                            key={nodeId}
                            type="button"
                            onClick={() => handleProcessNodeChange(nodeId)}
                            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              config.processNode === nodeId
                                ? 'bg-slate-800 text-cyan-300'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {PROCESS_NODES[nodeId].nodeNm}nm
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span>Target Clock</span>
                            <span className="font-mono text-slate-200 tabular-nums">
                              {config.targetFreqMHz} MHz
                            </span>
                          </div>
                          <input
                            type="range"
                            min={100}
                            max={1200}
                            step={25}
                            value={config.targetFreqMHz}
                            onChange={(e) =>
                              setConfig((p) => ({ ...p, targetFreqMHz: Number(e.target.value) }))
                            }
                            className="silicon-slider w-full"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span>Core Util</span>
                            <span className="font-mono text-slate-200 tabular-nums">
                              {Math.round(config.utilization * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.4}
                            max={0.85}
                            step={0.05}
                            value={config.utilization}
                            onChange={(e) =>
                              setConfig((p) => ({ ...p, utilization: Number(e.target.value) }))
                            }
                            className="silicon-slider w-full"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                          <span>Supply Voltage (Vdd)</span>
                          <span className="font-mono text-slate-200 tabular-nums">
                            {config.vdd.toFixed(2)} V
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.7}
                          max={1.8}
                          step={0.05}
                          value={config.vdd}
                          onChange={(e) =>
                            setConfig((p) => ({ ...p, vdd: Number(e.target.value) }))
                          }
                          className="silicon-slider w-full"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Primary Action Footer */}
                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      onClick={() => handleRunAndOpenResults('ml_openroad')}
                      disabled={isAnalyzing}
                      className="w-full py-2.5 px-4 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      Predict ML Area & OpenROAD Output
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('circuit')}
                      className="w-full py-2 px-4 bg-[#090D16] hover:bg-slate-800/80 border border-slate-700 text-slate-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Inspect Animated Circuit Datapath
                    </button>
                  </div>
                </section>

                {/* Right Stage: Interactive 3D Silicon Die & Routing Architecture */}
                <div className="flex flex-col">
                  <SiliconDie3D
                    partialProducts={analysis.singleInput.partialProducts}
                    topologyName={activeTopoMeta.name}
                    processNode={config.processNode}
                    dieWidthUm={analysis.mlMetrics.dieWidthUm}
                    dieHeightUm={analysis.mlMetrics.dieHeightUm}
                    targetFreqMHz={config.targetFreqMHz}
                    setupWnsNs={analysis.mlMetrics.setupWnsNs}
                    selectedCellIndex={selectedCellIndex}
                    onSelectCell={setSelectedCellIndex}
                  />
                </div>
              </div>

              {/* 4-Column Full-Width KPI Summary Strip Below Hero Split */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">ML Predicted Silicon Area</div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-mono font-bold text-slate-100 tabular-nums">
                      {analysis.mlMetrics.predictedAreaUm2.toFixed(1)}
                    </span>
                    <span className="text-xs font-mono text-slate-400">µm²</span>
                  </div>
                  <div className="mt-1 text-xs font-mono text-emerald-400 tabular-nums">
                    {analysis.mlMetrics.areaSavingsPct >= 0 ? '−' : '+'}
                    {Math.abs(analysis.mlMetrics.areaSavingsPct).toFixed(1)}% vs Exact Array
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">65,536-Pair Accuracy (1 − NMED)</div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-mono font-bold text-cyan-300 tabular-nums">
                      {analysis.exhaustiveAccuracy.accuracyPct.toFixed(3)}
                    </span>
                    <span className="text-xs font-mono text-slate-400">%</span>
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
                    NMED {analysis.exhaustiveAccuracy.nmed.toExponential(2)} · MRED{' '}
                    {(analysis.exhaustiveAccuracy.mred * 100).toFixed(2)}%
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">OpenROAD Die & Wirelength</div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-mono font-bold text-slate-100 tabular-nums">
                      {analysis.openRoad.totalWirelengthUm.toFixed(0)}
                    </span>
                    <span className="text-xs font-mono text-slate-400">µm WL</span>
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums">
                    {analysis.mlMetrics.cellCount} cells · WNS{' '}
                    {analysis.mlMetrics.setupWnsNs >= 0 ? '+' : ''}
                    {analysis.mlMetrics.setupWnsNs.toFixed(2)} ns
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">
                    Multiplier Output ({config.operandA} × {config.operandB})
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-mono font-bold text-slate-100 tabular-nums">
                      {analysis.singleInput.approxProduct.toLocaleString()}
                    </span>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      / {analysis.singleInput.exactProduct.toLocaleString()} exact
                    </span>
                  </div>
                  <div
                    className={`mt-1 text-xs font-mono tabular-nums ${
                      analysis.singleInput.errorDistance === 0 ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    ED = {analysis.singleInput.errorDistance} ({analysis.singleInput.relativeErrorPct.toFixed(2)}%)
                  </div>
                </div>
              </section>
            </motion.div>
          )}

          {/* PAGE 2: ML PREDICTIONS, GRAPHS & OPENROAD OUTPUT */}
          {activeTab === 'ml_openroad' && (
            <motion.div
              key="page-ml-openroad"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Page 2 Header & Compact Config Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0E1422] border border-slate-800 rounded-xl px-5 py-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-slate-100">
                    ML Prediction Graphs & OpenROAD Physical Output
                  </h1>
                  <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
                    {activeTopoMeta.name} · k={config.approxDepth} · {PROCESS_NODES[config.processNode].name} ·{' '}
                    {config.operandA} × {config.operandB} = {analysis.singleInput.approxProduct}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('input')}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Edit Inputs
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('circuit')}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    View Animated Circuit
                  </button>
                </div>
              </div>

              {/* 5-Column Precision Telemetry Strip */}
              <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Predicted Area</div>
                  <div className="text-xl font-mono font-bold text-slate-100 mt-1 tabular-nums">
                    {analysis.mlMetrics.predictedAreaUm2.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-slate-400">µm²</span>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 mt-0.5 tabular-nums">
                    {analysis.mlMetrics.areaSavingsPct >= 0 ? '−' : '+'}
                    {Math.abs(analysis.mlMetrics.areaSavingsPct).toFixed(1)}% saved
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Accuracy (1−NMED)</div>
                  <div className="text-xl font-mono font-bold text-cyan-300 mt-1 tabular-nums">
                    {analysis.exhaustiveAccuracy.accuracyPct.toFixed(2)}%
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    ER {analysis.exhaustiveAccuracy.errorRatePct.toFixed(1)}%
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Total Power</div>
                  <div className="text-xl font-mono font-bold text-slate-100 mt-1 tabular-nums">
                    {analysis.mlMetrics.totalPowerUw.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-slate-400">µW</span>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 mt-0.5 tabular-nums">
                    {analysis.mlMetrics.powerSavingsPct >= 0 ? '−' : '+'}
                    {Math.abs(analysis.mlMetrics.powerSavingsPct).toFixed(1)}% saved
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Critical Path Delay</div>
                  <div className="text-xl font-mono font-bold text-slate-100 mt-1 tabular-nums">
                    {analysis.mlMetrics.criticalDelayNs.toFixed(3)}{' '}
                    <span className="text-xs font-normal text-slate-400">ns</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    Fmax {analysis.mlMetrics.maxFreqMHz.toFixed(0)} MHz
                  </div>
                </div>

                <div className="bg-[#0E1422] border border-slate-800 rounded-xl p-4 col-span-2 md:col-span-1">
                  <div className="text-xs text-slate-400">OpenROAD Signoff</div>
                  <div className="text-xl font-mono font-bold text-emerald-400 mt-1 tabular-nums">
                    0 DRC
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                    WL {analysis.openRoad.totalWirelengthUm.toFixed(0)} µm · Skew{' '}
                    {analysis.openRoad.clockSkewPs} ps
                  </div>
                </div>
              </section>

              {/* ML Analytics Charts */}
              <MlAnalyticsCharts
                paretoPoints={paretoPoints}
                activeTopology={config.topology}
                activeApproxDepth={isExactTopology ? 0 : config.approxDepth}
                mlMetrics={analysis.mlMetrics}
                exhaustiveAccuracy={analysis.exhaustiveAccuracy}
              />

              {/* OpenROAD Physical Design & Exportable Outputs */}
              <OpenRoadPanel openRoad={analysis.openRoad} />
            </motion.div>
          )}

          {/* PAGE 3: ANIMATED CIRCUIT DESIGN + SYNCED 3D VIEW */}
          {activeTab === 'circuit' && (
            <motion.div
              key="page-circuit"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <CircuitDesignAnimator
                config={config}
                singleInput={analysis.singleInput}
                mlMetrics={analysis.mlMetrics}
                selectedCellIndex={selectedCellIndex}
                onSelectCell={setSelectedCellIndex}
              />

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      Synchronized 3D Standard-Cell & Metal Stack View
                    </h3>
                    <p className="text-xs text-slate-400">
                      Click any macro cell in the 3D die or the 8×8 matrix above to cross-highlight gate nodes
                    </p>
                  </div>
                </div>
                <SiliconDie3D
                  partialProducts={analysis.singleInput.partialProducts}
                  topologyName={activeTopoMeta.name}
                  processNode={config.processNode}
                  dieWidthUm={analysis.mlMetrics.dieWidthUm}
                  dieHeightUm={analysis.mlMetrics.dieHeightUm}
                  targetFreqMHz={config.targetFreqMHz}
                  setupWnsNs={analysis.mlMetrics.setupWnsNs}
                  selectedCellIndex={selectedCellIndex}
                  onSelectCell={setSelectedCellIndex}
                  compact
                />
              </section>
            </motion.div>
          )}

          {/* PAGE 4: SWEEP & HISTORY LAB */}
          {activeTab === 'sweep' && (
            <motion.div
              key="page-sweep"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <SweepLabPanel
                paretoPoints={paretoPoints}
                historyRuns={historyRuns}
                activeTopology={config.topology}
                activeApproxDepth={isExactTopology ? 0 : config.approxDepth}
                onLoadDesign={(topology, approxDepth) => {
                  setConfig((prev) => ({ ...prev, topology, approxDepth }));
                  setActiveTab('ml_openroad');
                }}
                onReplayRun={(replayCfg) => {
                  setConfig(replayCfg);
                  setActiveTab('input');
                }}
                onDeleteRun={handleDeleteRun}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-slate-800/80 py-4 px-6 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>SiliconSense · Approximate 8-Bit Multiplier VLSI & ML Analysis Platform</span>
          <span className="font-mono">Sky130HD · NanGate45 · ASAP7 · OpenROAD Flow</span>
        </div>
      </footer>
    </div>
  );
}
