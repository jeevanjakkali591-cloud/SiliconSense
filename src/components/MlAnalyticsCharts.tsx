import { useMemo, useState } from 'react';
import type {
  ExhaustiveAccuracyMetrics,
  MlPredictedMetrics,
  MultiplierTopology,
  ParetoPoint,
} from '../engine/vlsiEngine';

interface MlAnalyticsChartsProps {
  paretoPoints: ParetoPoint[];
  activeTopology: MultiplierTopology;
  activeApproxDepth: number;
  mlMetrics: MlPredictedMetrics;
  exhaustiveAccuracy: ExhaustiveAccuracyMetrics;
}

const TOPO_COLORS: Record<MultiplierTopology, string> = {
  exact_array: '#94a3b8',
  exact_wallace: '#cbd5e1',
  bam: '#06b6d4',
  etm: '#10b981',
  drum: '#38bdf8',
  kulkarni: '#f59e0b',
  loba: '#ec4899',
};

export function MlAnalyticsCharts({
  paretoPoints,
  activeTopology,
  activeApproxDepth,
  mlMetrics,
  exhaustiveAccuracy,
}: MlAnalyticsChartsProps) {
  const [hoveredPoint, setHoveredPoint] = useState<ParetoPoint | null>(null);
  const [hoveredCurveK, setHoveredCurveK] = useState<number | null>(null);

  const paretoBounds = useMemo(() => {
    if (paretoPoints.length === 0) {
      return { minArea: 0, maxArea: 1000, minAcc: 90, maxAcc: 100 };
    }
    let minArea = Infinity;
    let maxArea = -Infinity;
    let minAcc = Infinity;
    let maxAcc = 100;
    for (const p of paretoPoints) {
      if (p.areaUm2 < minArea) minArea = p.areaUm2;
      if (p.areaUm2 > maxArea) maxArea = p.areaUm2;
      if (p.accuracyPct < minAcc) minAcc = p.accuracyPct;
    }
    const padArea = (maxArea - minArea) * 0.1 || 50;
    const padAcc = Math.max(0.5, (maxAcc - minAcc) * 0.12);
    return {
      minArea: Math.max(0, minArea - padArea),
      maxArea: maxArea + padArea,
      minAcc: Math.max(0, minAcc - padAcc),
      maxAcc: 100.15,
    };
  }, [paretoPoints]);

  const activeTopoSeries = useMemo(() => {
    const filtered = paretoPoints.filter((p) => p.topology === activeTopology);
    if (filtered.length <= 1) {
      // Fallback to BAM series if exact baseline only has k=0 so chart shows multi-k trade-off
      return paretoPoints.filter((p) => p.topology === 'bam').sort((a, b) => a.approxDepth - b.approxDepth);
    }
    return filtered.sort((a, b) => a.approxDepth - b.approxDepth);
  }, [paretoPoints, activeTopology]);

  const svgW = 560;
  const svgH = 290;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const mapAreaX = (area: number) => {
    const denom = paretoBounds.maxArea - paretoBounds.minArea || 1;
    return padL + ((area - paretoBounds.minArea) / denom) * plotW;
  };
  const mapAccY = (acc: number) => {
    const denom = paretoBounds.maxAcc - paretoBounds.minAcc || 1;
    return padT + plotH - ((acc - paretoBounds.minAcc) / denom) * plotH;
  };

  // Scaling curve calculations
  const curveW = 560;
  const curveH = 260;
  const cPadL = 54;
  const cPadR = 54;
  const cPadT = 22;
  const cPadB = 38;
  const cPlotW = curveW - cPadL - cPadR;
  const cPlotH = curveH - cPadT - cPadB;

  const curveBounds = useMemo(() => {
    if (activeTopoSeries.length === 0) {
      return { maxArea: 1000, maxPower: 500 };
    }
    return {
      maxArea: Math.max(...activeTopoSeries.map((d) => d.areaUm2)) * 1.12,
      maxPower: Math.max(...activeTopoSeries.map((d) => d.powerUw)) * 1.12,
    };
  }, [activeTopoSeries]);

  const activePoint = paretoPoints.find(
    (p) => p.topology === activeTopology && p.approxDepth === activeApproxDepth
  );

  const curveSeriesTitle =
    activeTopology === 'exact_array' || activeTopology === 'exact_wallace'
      ? 'BAM Scaling Reference (k = 1..6)'
      : `${activeTopoSeries[0]?.topologyShort ?? activeTopology} Scaling vs. Truncation Depth (k)`;

  return (
    <div className="space-y-6">
      {/* Row 1: Pareto Frontier + Depth Scaling Curve */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Chart 1: Area vs Accuracy Pareto Frontier */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                ML Area vs. Accuracy Pareto Frontier
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                All 7 topologies across approximation depths · Ideal corner is top-left
              </p>
            </div>
            <div className="text-right font-mono text-xs text-slate-300 tabular-nums min-h-[32px]">
              {hoveredPoint ? (
                <div>
                  <span className="text-cyan-400">{hoveredPoint.topologyShort}</span> · k={hoveredPoint.approxDepth} ·{' '}
                  {hoveredPoint.areaUm2.toFixed(1)} µm² · {hoveredPoint.accuracyPct.toFixed(2)}%
                </div>
              ) : activePoint ? (
                <div>
                  <span className="text-emerald-400">Active:</span> {activePoint.areaUm2.toFixed(1)} µm² ·{' '}
                  {activePoint.accuracyPct.toFixed(2)}%
                </div>
              ) : null}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="ML Area versus Accuracy Pareto Frontier scatter chart"
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + t * plotH;
                const val = paretoBounds.maxAcc - t * (paretoBounds.maxAcc - paretoBounds.minAcc);
                return (
                  <g key={`y-${t}`}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={padL + plotW}
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {val.toFixed(1)}%
                    </text>
                  </g>
                );
              })}

              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const x = padL + t * plotW;
                const val = paretoBounds.minArea + t * (paretoBounds.maxArea - paretoBounds.minArea);
                return (
                  <g key={`x-${t}`}>
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={padT + plotH}
                      stroke="rgba(148,163,184,0.12)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={x}
                      y={padT + plotH + 16}
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* Axes Labels */}
              <text
                x={padL + plotW / 2}
                y={svgH - 6}
                textAnchor="middle"
                className="fill-slate-400 text-[11px]"
              >
                Predicted Silicon Area (µm²)
              </text>
              <text
                x={14}
                y={padT + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90, 14, ${padT + plotH / 2})`}
                className="fill-slate-400 text-[11px]"
              >
                Accuracy (1 − NMED)
              </text>

              {/* Connecting lines per topology */}
              {(['bam', 'etm', 'drum', 'kulkarni', 'loba'] as MultiplierTopology[]).map((topo) => {
                const pts = paretoPoints
                  .filter((p) => p.topology === topo)
                  .sort((a, b) => a.approxDepth - b.approxDepth);
                if (pts.length < 2) return null;
                const d = pts
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapAreaX(p.areaUm2)} ${mapAccY(p.accuracyPct)}`)
                  .join(' ');
                return (
                  <path
                    key={topo}
                    d={d}
                    fill="none"
                    stroke={TOPO_COLORS[topo]}
                    strokeWidth={1.5}
                    strokeOpacity={topo === activeTopology ? 0.9 : 0.35}
                  />
                );
              })}

              {/* Data Points */}
              {paretoPoints.map((pt) => {
                const cx = mapAreaX(pt.areaUm2);
                const cy = mapAccY(pt.accuracyPct);
                const isActive = pt.topology === activeTopology && pt.approxDepth === activeApproxDepth;
                const isHovered =
                  hoveredPoint?.topology === pt.topology && hoveredPoint?.approxDepth === pt.approxDepth;
                return (
                  <g
                    key={`${pt.topology}-${pt.approxDepth}`}
                    onMouseEnter={() => setHoveredPoint(pt)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    className="cursor-pointer"
                  >
                    {isActive && (
                      <>
                        <line
                          x1={cx}
                          y1={padT}
                          x2={cx}
                          y2={padT + plotH}
                          stroke="#10b981"
                          strokeWidth={1}
                          strokeDasharray="3 3"
                          strokeOpacity={0.55}
                        />
                        <line
                          x1={padL}
                          y1={cy}
                          x2={padL + plotW}
                          y2={cy}
                          stroke="#10b981"
                          strokeWidth={1}
                          strokeDasharray="3 3"
                          strokeOpacity={0.55}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={9}
                          fill="rgba(16, 185, 129, 0.2)"
                          stroke="#10b981"
                          strokeWidth={1.5}
                        />
                      </>
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isActive || isHovered ? 5.5 : 4}
                      fill={isActive ? '#10b981' : TOPO_COLORS[pt.topology]}
                      stroke="#080b12"
                      strokeWidth={1.2}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
            {(['bam', 'etm', 'drum', 'kulkarni', 'loba', 'exact_array'] as MultiplierTopology[]).map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{ backgroundColor: TOPO_COLORS[t] }}
                />
                {t === 'exact_array' ? 'Exact' : t.toUpperCase()}
              </span>
            ))}
          </div>
        </section>

        {/* Chart 2: Dual-Axis Area & Power Scaling Curve */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                {curveSeriesTitle}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Dual-axis ML scaling trajectory · Silicon Area (µm²) & Total Power (µW)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
                Area (µm²)
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" />
                Power (µW)
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${curveW} ${curveH}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Dual axis area and power scaling chart"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = cPadT + t * cPlotH;
                const areaVal = curveBounds.maxArea * (1 - t);
                const powerVal = curveBounds.maxPower * (1 - t);
                return (
                  <g key={`cy-${t}`}>
                    <line
                      x1={cPadL}
                      y1={y}
                      x2={cPadL + cPlotW}
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={cPadL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-cyan-400 text-[10px] font-mono"
                    >
                      {Math.round(areaVal)}
                    </text>
                    <text
                      x={cPadL + cPlotW + 8}
                      y={y + 4}
                      textAnchor="start"
                      className="fill-amber-400 text-[10px] font-mono"
                    >
                      {Math.round(powerVal)}
                    </text>
                  </g>
                );
              })}

              {activeTopoSeries.length > 1 && (
                <>
                  {/* Area Curve */}
                  <path
                    d={activeTopoSeries
                      .map((pt, i) => {
                        const x = cPadL + (i / (activeTopoSeries.length - 1)) * cPlotW;
                        const y = cPadT + cPlotH - (pt.areaUm2 / curveBounds.maxArea) * cPlotH;
                        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth={2.2}
                  />
                  {/* Power Curve */}
                  <path
                    d={activeTopoSeries
                      .map((pt, i) => {
                        const x = cPadL + (i / (activeTopoSeries.length - 1)) * cPlotW;
                        const y = cPadT + cPlotH - (pt.powerUw / curveBounds.maxPower) * cPlotH;
                        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={2.2}
                    strokeDasharray="5 3"
                  />

                  {activeTopoSeries.map((pt, i) => {
                    const x = cPadL + (i / (activeTopoSeries.length - 1)) * cPlotW;
                    const yArea = cPadT + cPlotH - (pt.areaUm2 / curveBounds.maxArea) * cPlotH;
                    const yPow = cPadT + cPlotH - (pt.powerUw / curveBounds.maxPower) * cPlotH;
                    const isSelectedK = pt.approxDepth === activeApproxDepth;
                    const isHoverK = hoveredCurveK === pt.approxDepth;
                    return (
                      <g
                        key={pt.approxDepth}
                        onMouseEnter={() => setHoveredCurveK(pt.approxDepth)}
                        onMouseLeave={() => setHoveredCurveK(null)}
                        className="cursor-pointer"
                      >
                        {(isSelectedK || isHoverK) && (
                          <line
                            x1={x}
                            y1={cPadT}
                            x2={x}
                            y2={cPadT + cPlotH}
                            stroke="rgba(148,163,184,0.35)"
                            strokeWidth={1}
                          />
                        )}
                        <circle
                          cx={x}
                          cy={yArea}
                          r={isSelectedK || isHoverK ? 5 : 3.5}
                          fill="#06b6d4"
                          stroke="#080b12"
                          strokeWidth={1.2}
                        />
                        <circle
                          cx={x}
                          cy={yPow}
                          r={isSelectedK || isHoverK ? 5 : 3.5}
                          fill="#f59e0b"
                          stroke="#080b12"
                          strokeWidth={1.2}
                        />
                        <text
                          x={x}
                          y={cPadT + cPlotH + 16}
                          textAnchor="middle"
                          className={`text-[10px] font-mono ${
                            isSelectedK ? 'fill-emerald-400 font-semibold' : 'fill-slate-400'
                          }`}
                        >
                          k={pt.approxDepth}
                        </text>
                      </g>
                    );
                  })}
                </>
              )}

              <text
                x={cPadL + cPlotW / 2}
                y={curveH - 5}
                textAnchor="middle"
                className="fill-slate-400 text-[11px]"
              >
                Approximation Depth (k bits)
              </text>
            </svg>
          </div>

          <div className="mt-2 min-h-[20px] text-xs font-mono text-slate-300 tabular-nums">
            {(() => {
              const target =
                activeTopoSeries.find((p) => p.approxDepth === (hoveredCurveK ?? activeApproxDepth)) ??
                activeTopoSeries[0];
              if (!target) return null;
              return (
                <span>
                  k={target.approxDepth}: Area {target.areaUm2.toFixed(1)} µm² · Power {target.powerUw.toFixed(1)} µW ·
                  Delay {target.delayNs.toFixed(3)} ns · EDAP {target.edap.toFixed(0)}
                </span>
              );
            })()}
          </div>
        </section>
      </div>

      {/* Row 2: Exhaustive Error Spectrum + ML Surrogate Model Diagnostics */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Chart 3: Exhaustive 65,536-Pair Error Distance Histogram */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                Exhaustive 65,536-Input Error Spectrum
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Distribution of |P_exact − P_approx| over all 8-bit input pairs [0..255]²
              </p>
            </div>
            <div className="text-right text-xs font-mono text-slate-300 tabular-nums">
              WCE: {exhaustiveAccuracy.wce.toLocaleString()}
            </div>
          </div>

          <div className="space-y-2.5">
            {exhaustiveAccuracy.histogram.map((bin, idx) => (
              <div key={bin.label} className="grid grid-cols-[88px_1fr_92px] items-center gap-3 text-xs">
                <span className="font-mono text-slate-300">{bin.label}</span>
                <div className="h-5 bg-slate-900/90 border border-slate-800 rounded overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      idx === 0 ? 'bg-emerald-500' : idx <= 2 ? 'bg-cyan-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.max(bin.pct > 0 ? 1.5 : 0, bin.pct)}%` }}
                  />
                </div>
                <span className="font-mono text-right text-slate-300 tabular-nums">
                  {bin.pct.toFixed(2)}%
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 grid grid-cols-3 gap-4 text-xs font-mono tabular-nums">
            <div>
              <div className="text-slate-400">NMED</div>
              <div className="text-slate-100 font-semibold mt-0.5">{exhaustiveAccuracy.nmed.toExponential(3)}</div>
            </div>
            <div>
              <div className="text-slate-400">MRED</div>
              <div className="text-slate-100 font-semibold mt-0.5">{(exhaustiveAccuracy.mred * 100).toFixed(3)}%</div>
            </div>
            <div>
              <div className="text-slate-400">Error Rate</div>
              <div className="text-slate-100 font-semibold mt-0.5">{exhaustiveAccuracy.errorRatePct.toFixed(2)}%</div>
            </div>
          </div>
        </section>

        {/* ML Feature Attribution & Confidence Diagnostics */}
        <section className="bg-[#0E1422] border border-slate-800 rounded-xl p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-100">
                ML Area & Delay Model Diagnostics
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Surrogate feature attribution & cross-validated OpenROAD parity
              </p>
            </div>
            <div className="text-right text-xs font-mono text-emerald-400 tabular-nums">
              R² = {mlMetrics.modelR2Area.toFixed(3)} · Conf {mlMetrics.mlConfidencePct.toFixed(1)}%
            </div>
          </div>

          <div className="space-y-3">
            {mlMetrics.featureImportance.map((item) => (
              <div key={item.feature}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-200 font-medium">{item.feature}</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {item.valueLabel} · {item.weightPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-500 rounded-full"
                    style={{ width: `${item.weightPct * 2}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 grid grid-cols-3 gap-4 text-xs font-mono tabular-nums">
            <div>
              <div className="text-slate-400">Area 95% CI</div>
              <div className="text-slate-100 font-semibold mt-0.5">
                {mlMetrics.areaCiLowUm2.toFixed(0)}–{mlMetrics.areaCiHighUm2.toFixed(0)} µm²
              </div>
            </div>
            <div>
              <div className="text-slate-400">RMSE (Area)</div>
              <div className="text-slate-100 font-semibold mt-0.5">±{mlMetrics.rmseAreaUm2} µm²</div>
            </div>
            <div>
              <div className="text-slate-400">EDAP Score</div>
              <div className="text-cyan-300 font-semibold mt-0.5">{mlMetrics.edap.toFixed(0)} pJ·ns·µm²</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
