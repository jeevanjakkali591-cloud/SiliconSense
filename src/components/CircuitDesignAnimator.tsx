import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type {
  AnalysisConfig,
  MlPredictedMetrics,
  PartialProductCell,
  SingleInputEvaluation,
} from '../engine/vlsiEngine';

interface CircuitDesignAnimatorProps {
  config: AnalysisConfig;
  singleInput: SingleInputEvaluation;
  mlMetrics: MlPredictedMetrics;
  selectedCellIndex: number | null;
  onSelectCell: (index: number | null) => void;
}

const PIPELINE_STAGES = [
  { id: 0, title: 'Input Registers A[7:0], B[7:0]', timingFrac: 0.12 },
  { id: 1, title: 'Partial Product Generation (AND2 / LOD)', timingFrac: 0.35 },
  { id: 2, title: 'Reduction & Approx Adder Matrix', timingFrac: 0.72 },
  { id: 3, title: 'Final CPA & Product Register P[15:0]', timingFrac: 1.0 },
];

export function CircuitDesignAnimator({
  config,
  singleInput,
  mlMetrics,
  selectedCellIndex,
  onSelectCell,
}: CircuitDesignAnimatorProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeStage, setActiveStage] = useState(0);
  const [pulsePhase, setPulsePhase] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPulsePhase((prev) => {
        const next = (prev + 1) % 40;
        setActiveStage(Math.floor(next / 10));
        return next;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const binA = singleInput.operandA.toString(2).padStart(8, '0');
  const binB = singleInput.operandB.toString(2).padStart(8, '0');
  const activeCell: PartialProductCell | null =
    selectedCellIndex !== null ? singleInput.partialProducts[selectedCellIndex] ?? null : null;

  const progressPct = ((pulsePhase % 10) / 10) * 100;

  return (
    <div className="space-y-6">
      {/* Animated Gate-Level Datapath Schematic */}
      <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-100">
              Animated 8-Bit Approximate Multiplier Datapath
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
              {config.operandA} ({binA}) × {config.operandB} ({binB}) · Critical Path{' '}
              {mlMetrics.criticalDelayNs.toFixed(3)} ns · Logic Depth {mlMetrics.criticalLogicDepth} stages
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause Wave' : 'Animate Signal'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPulsePhase(0);
                setActiveStage(0);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Stage Step Selector */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-5">
          {PIPELINE_STAGES.map((st) => {
            const isActive = activeStage === st.id;
            const isReached = activeStage >= st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStage(st.id);
                  setPulsePhase(st.id * 10 + 5);
                }}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-cyan-500/12 border-cyan-500/60 text-slate-100'
                    : isReached
                    ? 'bg-[#0B101B] border-slate-700 text-slate-200'
                    : 'bg-[#090D16] border-slate-800/80 text-slate-400'
                }`}
              >
                <div className="text-[11px] font-mono text-cyan-400">
                  Stage 0{st.id + 1} · {(mlMetrics.criticalDelayNs * st.timingFrac).toFixed(2)} ns
                </div>
                <div className="text-xs font-medium mt-0.5 truncate">{st.title}</div>
              </button>
            );
          })}
        </div>

        {/* Interactive Animated SVG Circuit Schematic */}
        <div className="bg-[#070A10] border border-slate-800 rounded-lg p-3 overflow-x-auto">
          <svg
            viewBox="0 0 980 340"
            className="w-full min-w-[760px] h-auto select-none"
            role="img"
            aria-label="Animated 8-bit multiplier gate-level schematic"
          >
            <defs>
              <marker id="arrow-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#06b6d4" />
              </marker>
              <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
              </marker>
            </defs>

            {/* Stage 1: Input DFF Registers */}
            <g>
              <rect
                x={20}
                y={28}
                width={155}
                height={125}
                rx={6}
                fill="#0D1422"
                stroke={activeStage === 0 ? '#06b6d4' : '#334155'}
                strokeWidth={activeStage === 0 ? 2 : 1.2}
              />
              <text x={32} y={50} className="fill-cyan-400 text-[11px] font-mono font-semibold">
                DFF_REG_A [7:0]
              </text>
              <text x={32} y={72} className="fill-slate-100 text-[15px] font-mono font-bold">
                {binA}
              </text>
              <text x={32} y={94} className="fill-slate-400 text-[11px] font-mono">
                Dec: {singleInput.operandA} · Hex: 0x{singleInput.operandA.toString(16).toUpperCase().padStart(2, '0')}
              </text>
              <text x={32} y={136} className="fill-slate-500 text-[10px] font-mono">
                CLK: {config.targetFreqMHz} MHz
              </text>

              <rect
                x={20}
                y={184}
                width={155}
                height={125}
                rx={6}
                fill="#0D1422"
                stroke={activeStage === 0 ? '#06b6d4' : '#334155'}
                strokeWidth={activeStage === 0 ? 2 : 1.2}
              />
              <text x={32} y={206} className="fill-cyan-400 text-[11px] font-mono font-semibold">
                DFF_REG_B [7:0]
              </text>
              <text x={32} y={228} className="fill-slate-100 text-[15px] font-mono font-bold">
                {binB}
              </text>
              <text x={32} y={250} className="fill-slate-400 text-[11px] font-mono">
                Dec: {singleInput.operandB} · Hex: 0x{singleInput.operandB.toString(16).toUpperCase().padStart(2, '0')}
              </text>
              <text x={32} y={292} className="fill-slate-500 text-[10px] font-mono">
                Vdd: {config.vdd.toFixed(2)} V
              </text>
            </g>

            {/* Bus wires Stage 1 -> Stage 2 */}
            {[60, 95, 130, 215, 250, 285].map((y, idx) => (
              <g key={`w1-${idx}`}>
                <line
                  x1={175}
                  y1={y}
                  x2={252}
                  y2={idx < 3 ? 100 + idx * 24 : 185 + (idx - 3) * 24}
                  stroke={activeStage >= 1 ? '#06b6d4' : '#334155'}
                  strokeWidth={1.6}
                  markerEnd="url(#arrow-cyan)"
                />
                {activeStage === 1 && (
                  <circle
                    cx={175 + ((252 - 175) * progressPct) / 100}
                    cy={
                      y +
                      (((idx < 3 ? 100 + idx * 24 : 185 + (idx - 3) * 24) - y) * progressPct) / 100
                    }
                    r={3.5}
                    fill="#22d3ee"
                  />
                )}
              </g>
            ))}

            {/* Stage 2: Partial Product & LOD/Truncation Matrix */}
            <g>
              <rect
                x={255}
                y={34}
                width={205}
                height={272}
                rx={6}
                fill="#0D1422"
                stroke={activeStage === 1 ? '#06b6d4' : '#334155'}
                strokeWidth={activeStage === 1 ? 2 : 1.2}
              />
              <text x={270} y={56} className="fill-slate-100 text-[12px] font-semibold">
                Partial-Product Gen
              </text>
              <text x={270} y={73} className="fill-slate-400 text-[10px] font-mono">
                {mlMetrics.andCount} AND2 · k={config.approxDepth} depth
              </text>

              {/* Mini 8x8 animated gate array inside schematic */}
              {singleInput.partialProducts.map((cell) => {
                const gx = 278 + (7 - cell.col) * 19;
                const gy = 92 + cell.row * 22;
                const fill =
                  cell.mode === 'truncated'
                    ? '#1e293b'
                    : cell.mode === 'approx'
                    ? cell.effectiveBit
                      ? '#f59e0b'
                      : '#78350f'
                    : cell.effectiveBit
                    ? '#06b6d4'
                    : '#164e63';
                const pulseActive = activeStage === 1 && cell.effectiveBit === 1;
                return (
                  <rect
                    key={`${cell.row}-${cell.col}`}
                    x={gx}
                    y={gy}
                    width={15}
                    height={16}
                    rx={2}
                    fill={fill}
                    stroke={pulseActive ? '#e0f2fe' : '#080b12'}
                    strokeWidth={pulseActive ? 1.2 : 0.8}
                    className="cursor-pointer"
                    onClick={() => onSelectCell(cell.row * 8 + cell.col)}
                  />
                );
              })}

              <text x={278} y={288} className="fill-slate-400 text-[10px] font-mono">
                Click any bit cell to inspect
              </text>
            </g>

            {/* Bus wires Stage 2 -> Stage 3 */}
            {[85, 130, 175, 220, 265].map((y, idx) => {
              const isApproxLane = config.approxDepth > 0 && idx >= 3;
              return (
                <g key={`w2-${idx}`}>
                  <line
                    x1={460}
                    y1={y}
                    x2={535}
                    y2={y}
                    stroke={isApproxLane ? '#f59e0b' : activeStage >= 2 ? '#06b6d4' : '#334155'}
                    strokeWidth={1.8}
                    markerEnd={isApproxLane ? 'url(#arrow-amber)' : 'url(#arrow-cyan)'}
                  />
                  {activeStage === 2 && (
                    <circle
                      cx={460 + ((535 - 460) * progressPct) / 100}
                      cy={y}
                      r={3.5}
                      fill={isApproxLane ? '#fbbf24' : '#22d3ee'}
                    />
                  )}
                </g>
              );
            })}

            {/* Stage 3: Adder & Approximate Compressor Reduction */}
            <g>
              <rect
                x={538}
                y={34}
                width={195}
                height={272}
                rx={6}
                fill="#0D1422"
                stroke={activeStage === 2 ? '#06b6d4' : '#334155'}
                strokeWidth={activeStage === 2 ? 2 : 1.2}
              />
              <text x={553} y={56} className="fill-slate-100 text-[12px] font-semibold">
                Reduction & Adders
              </text>
              <text x={553} y={73} className="fill-slate-400 text-[10px] font-mono">
                {mlMetrics.faCount} FA · {mlMetrics.haCount} HA · {mlMetrics.approxGateCount} Approx
              </text>

              {/* Upper Exact Adder Sub-block */}
              <rect
                x={554}
                y={90}
                width={163}
                height={90}
                rx={4}
                fill="#0A1929"
                stroke="#0891b2"
                strokeWidth={1.2}
              />
              <text x={564} y={110} className="fill-cyan-300 text-[11px] font-mono font-semibold">
                MSB Exact Tree
              </text>
              <text x={564} y={130} className="fill-slate-300 text-[10px] font-mono">
                Exact 3:2 & Carry-Save
              </text>
              <text x={564} y={150} className="fill-slate-400 text-[10px] font-mono">
                0 bit errors in MSBs
              </text>
              <text x={564} y={168} className="fill-cyan-400 text-[10px] font-mono">
                Delay: {(mlMetrics.criticalDelayNs * 0.68).toFixed(2)} ns
              </text>

              {/* Lower Approximate Sub-block */}
              <rect
                x={554}
                y={194}
                width={163}
                height={95}
                rx={4}
                fill={config.approxDepth > 0 ? '#1C140A' : '#0A1929'}
                stroke={config.approxDepth > 0 ? '#d97706' : '#0891b2'}
                strokeWidth={1.2}
              />
              <text
                x={564}
                y={214}
                className={`text-[11px] font-mono font-semibold ${
                  config.approxDepth > 0 ? 'fill-amber-300' : 'fill-cyan-300'
                }`}
              >
                {config.approxDepth > 0 ? `LSB Approx (${config.topology.toUpperCase()})` : 'LSB Exact Array'}
              </text>
              <text x={564} y={234} className="fill-slate-300 text-[10px] font-mono">
                {config.approxDepth > 0
                  ? `Truncated/Comp: k=${config.approxDepth}`
                  : 'Full Carry Chain'}
              </text>
              <text x={564} y={254} className="fill-slate-400 text-[10px] font-mono">
                Area Saved: {mlMetrics.areaSavingsPct.toFixed(1)}%
              </text>
              <text x={564} y={273} className="fill-emerald-400 text-[10px] font-mono">
                Power Saved: {mlMetrics.powerSavingsPct.toFixed(1)}%
              </text>
            </g>

            {/* Bus wires Stage 3 -> Stage 4 */}
            {[135, 225].map((y, idx) => (
              <g key={`w3-${idx}`}>
                <line
                  x1={733}
                  y1={y}
                  x2={795}
                  y2={170}
                  stroke={idx === 1 && config.approxDepth > 0 ? '#f59e0b' : '#06b6d4'}
                  strokeWidth={2}
                  markerEnd={idx === 1 && config.approxDepth > 0 ? 'url(#arrow-amber)' : 'url(#arrow-cyan)'}
                />
                {activeStage === 3 && (
                  <circle
                    cx={733 + ((795 - 733) * progressPct) / 100}
                    cy={y + ((170 - y) * progressPct) / 100}
                    r={4}
                    fill={idx === 1 && config.approxDepth > 0 ? '#fbbf24' : '#34d399'}
                  />
                )}
              </g>
            ))}

            {/* Stage 4: Final CPA & 16-bit Output */}
            <g>
              <rect
                x={798}
                y={58}
                width={164}
                height={224}
                rx={6}
                fill="#0D1422"
                stroke={activeStage === 3 ? '#10b981' : '#334155'}
                strokeWidth={activeStage === 3 ? 2 : 1.2}
              />
              <text x={812} y={82} className="fill-emerald-400 text-[11px] font-mono font-semibold">
                FINAL CPA + REG_P
              </text>

              <text x={812} y={114} className="fill-slate-400 text-[10px] font-mono">
                APPROXIMATE P[15:0]
              </text>
              <text x={812} y={138} className="fill-slate-100 text-[18px] font-mono font-bold">
                {singleInput.approxProduct.toLocaleString()}
              </text>

              <text x={812} y={172} className="fill-slate-400 text-[10px] font-mono">
                EXACT REFERENCE
              </text>
              <text x={812} y={194} className="fill-cyan-300 text-[15px] font-mono font-semibold">
                {singleInput.exactProduct.toLocaleString()}
              </text>

              <line x1={812} y1={212} x2={946} y2={212} stroke="#1e293b" strokeWidth={1} />

              <text x={812} y={234} className="fill-slate-400 text-[10px] font-mono">
                ERROR DISTANCE
              </text>
              <text
                x={812}
                y={256}
                className={`text-[14px] font-mono font-semibold ${
                  singleInput.errorDistance === 0 ? 'fill-emerald-400' : 'fill-amber-400'
                }`}
              >
                {singleInput.errorDistance} ({singleInput.relativeErrorPct.toFixed(2)}%)
              </text>
            </g>
          </svg>
        </div>

        {/* Bit-by-Bit 16-bit Comparison Strip */}
        <div className="mt-5 bg-[#090D16] border border-slate-800 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="text-xs font-medium text-slate-200">
              16-Bit Output Bitwise Parity Comparison (P[15] → P[0])
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {singleInput.mismatchMask16.split('').filter((c) => c === '1').length} mismatched bits
            </span>
          </div>
          <div className="grid grid-cols-[96px_1fr] gap-y-2 items-center text-xs font-mono">
            <span className="text-slate-400">Exact P[15:0]</span>
            <div className="grid grid-cols-16 gap-1">
              {singleInput.exactBinary16.split('').map((bit, idx) => (
                <div
                  key={`ex-${idx}`}
                  className="text-center py-1 rounded bg-slate-900 border border-slate-800 text-cyan-300"
                >
                  {bit}
                </div>
              ))}
            </div>

            <span className="text-slate-400">Approx P̂[15:0]</span>
            <div className="grid grid-cols-16 gap-1">
              {singleInput.approxBinary16.split('').map((bit, idx) => {
                const mismatch = singleInput.mismatchMask16[idx] === '1';
                return (
                  <div
                    key={`ap-${idx}`}
                    className={`text-center py-1 rounded border ${
                      mismatch
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 font-semibold'
                        : 'bg-slate-900 border-slate-800 text-slate-200'
                    }`}
                  >
                    {bit}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 8x8 Partial Product Dot Matrix + Selected Cell Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6">
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                8×8 Partial Product Gate Matrix (A_i ∧ B_j)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Rows correspond to A[0..7], columns correspond to B[7..0] · Click any cell to inspect
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[480px]">
              <div className="grid grid-cols-[54px_repeat(8,1fr)] gap-1.5 mb-1.5 text-center text-[11px] font-mono text-slate-400">
                <div />
                {[7, 6, 5, 4, 3, 2, 1, 0].map((bIdx) => (
                  <div key={`hdr-${bIdx}`}>
                    B[{bIdx}]={(singleInput.operandB >> bIdx) & 1}
                  </div>
                ))}
              </div>

              {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
                <div key={`r-${row}`} className="grid grid-cols-[54px_repeat(8,1fr)] gap-1.5 mb-1.5 items-center">
                  <div className="text-[11px] font-mono text-slate-400">
                    A[{row}]={(singleInput.operandA >> row) & 1}
                  </div>
                  {[7, 6, 5, 4, 3, 2, 1, 0].map((col) => {
                    const idx = row * 8 + col;
                    const cell = singleInput.partialProducts[idx];
                    const isSelected = selectedCellIndex === idx;
                    const bgClass =
                      cell.mode === 'truncated'
                        ? 'bg-slate-900 border-slate-800 text-slate-500'
                        : cell.mode === 'approx'
                        ? cell.effectiveBit
                          ? 'bg-amber-500/25 border-amber-500/60 text-amber-200'
                          : 'bg-amber-950/30 border-amber-800/40 text-amber-500/70'
                        : cell.effectiveBit
                        ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                        : 'bg-slate-900/90 border-slate-800 text-slate-400';

                    return (
                      <button
                        key={`c-${idx}`}
                        type="button"
                        onClick={() => onSelectCell(idx)}
                        className={`h-10 rounded border text-xs font-mono transition-transform cursor-pointer flex flex-col items-center justify-center ${bgClass} ${
                          isSelected ? 'ring-2 ring-emerald-400 scale-105' : 'hover:border-slate-500'
                        }`}
                      >
                        <span className="font-semibold leading-none">{cell.effectiveBit}</span>
                        <span className="text-[9px] opacity-75 leading-none mt-1">2^{cell.weight}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Cell & Gate Architecture Inspector */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Standard-Cell Node Inspector
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Synchronized with 3D Silicon Die & Gate Matrix
            </p>

            {activeCell ? (
              <div className="mt-4 space-y-3 bg-[#090D16] border border-slate-800 rounded-lg p-4 text-xs font-mono">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="text-cyan-400 font-semibold">
                    Node P[{activeCell.row}, {activeCell.col}]
                  </span>
                  <span
                    className={
                      activeCell.mode === 'exact'
                        ? 'text-cyan-300'
                        : activeCell.mode === 'approx'
                        ? 'text-amber-400'
                        : 'text-slate-400'
                    }
                  >
                    {activeCell.mode.toUpperCase()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Gate Cell Type</span>
                  <span className="text-slate-100">{activeCell.gateType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Bit Weight</span>
                  <span className="text-slate-100">2^{activeCell.weight} ({1 << activeCell.weight})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Inputs (A_i, B_j)</span>
                  <span className="text-slate-100">
                    ({activeCell.bitA}, {activeCell.bitB}) → Raw {activeCell.rawAnd}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Effective Output</span>
                  <span className="text-emerald-400 font-semibold">{activeCell.effectiveBit}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Stage Delay</span>
                  <span className="text-slate-100">{activeCell.delayContributionPs} ps</span>
                </div>
              </div>
            ) : (
              <div className="mt-4 bg-[#090D16] border border-slate-800 rounded-lg p-4 text-xs text-slate-400">
                Select any bit cell in the 8×8 matrix or click a standard-cell block in the 3D die to inspect its gate implementation, weight, and timing contribution.
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-800">
            <div className="text-xs font-medium text-slate-200 mb-2">Synthesized Cell Inventory</div>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">AND2 Gates</div>
                <div className="text-slate-100 font-semibold mt-0.5">{mlMetrics.andCount}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">Full Adders (FA)</div>
                <div className="text-slate-100 font-semibold mt-0.5">{mlMetrics.faCount}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">Half Adders (HA)</div>
                <div className="text-slate-100 font-semibold mt-0.5">{mlMetrics.haCount}</div>
              </div>
              <div className="bg-[#090D16] border border-slate-800 rounded p-2.5">
                <div className="text-slate-400">Approx / BUF Cells</div>
                <div className="text-amber-300 font-semibold mt-0.5">
                  {mlMetrics.approxGateCount} / {mlMetrics.bufferCount}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
