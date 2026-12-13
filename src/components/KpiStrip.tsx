import { ArrowDownRight, ArrowUpRight, Flame, Fuel, Gauge, Globe2, TrendingUp } from 'lucide-react';
import type { FuelDashboardDataset } from '../types/fuel';
import { computeAvgMape, fmtNum, fmtPct, getLatestByStatus, getPrevValid } from '../utils/formatters';

interface KpiStripProps {
  dataset: FuelDashboardDataset;
}

function DeltaBadge({ pct }: { pct: number | null }) {
  if (pct === null) return null;
  const up = pct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold font-mono-num ${
        up ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      }`}
    >
      {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {up ? '+' : ''}
      {pct.toFixed(1)}%
    </span>
  );
}

export function KpiStrip({ dataset }: KpiStripProps) {
  const { gencos, benchmarks, metadata } = dataset;

  const coalIds = new Set(['PEDC12', 'PEDC3', 'CEDC', 'TPC1A', 'MGENRES']);
  const coalGencos = gencos.filter((g) => coalIds.has(g.id));
  const latestEstVals: number[] = [];
  const prevActualVals: number[] = [];
  let latestMonthLabel = '—';

  for (const g of coalGencos) {
    const est = getLatestByStatus(g.primarySeries, ['Estimate', 'Actual']);
    if (est && est.value !== null) {
      latestEstVals.push(est.value);
      latestMonthLabel = est.label;
      const prev = getPrevValid(g.primarySeries, est.dateKey);
      if (prev && prev.value !== null) prevActualVals.push(prev.value);
    }
  }
  const coalAvg = latestEstVals.length
    ? latestEstVals.reduce((a, b) => a + b, 0) / latestEstVals.length
    : null;
  const coalPrevAvg = prevActualVals.length
    ? prevActualVals.reduce((a, b) => a + b, 0) / prevActualVals.length
    : null;
  const coalDeltaPct =
    coalAvg !== null && coalPrevAvg ? ((coalAvg - coalPrevAvg) / coalPrevAvg) * 100 : null;

  // Dynamic current benchmark month = first Forecast month (prompt month) or latest Actual
  const firstForecastIdx = benchmarks.coalIndices.findIndex((c) => c.status !== 'Actual');
  const promptCoalIdx =
    firstForecastIdx >= 0
      ? firstForecastIdx
      : Math.max(0, benchmarks.coalIndices.length - 1);
  const currentCoal = benchmarks.coalIndices[promptCoalIdx];
  const prevCoal = promptCoalIdx > 0 ? benchmarks.coalIndices[promptCoalIdx - 1] : undefined;

  const gnewcDelta =
    currentCoal?.gnewc && prevCoal?.gnewc
      ? ((currentCoal.gnewc - prevCoal.gnewc) / prevCoal.gnewc) * 100
      : null;
  const ici4Delta =
    currentCoal?.ici4 && prevCoal?.ici4
      ? ((currentCoal.ici4 - prevCoal.ici4) / prevCoal.ici4) * 100
      : null;

  // Peak GNEWC & terminal ICI4 dynamically from forward curve
  const forwardCoal = benchmarks.coalIndices.slice(promptCoalIdx);
  const peakGnewc = forwardCoal.reduce(
    (best, pt) => (pt.gnewc !== null && (best?.gnewc ?? -1) < pt.gnewc ? pt : best),
    currentCoal
  );
  const tailIci4 = forwardCoal[forwardCoal.length - 1];

  const gnewcWow =
    currentCoal?.gnewc && currentCoal?.gnewcNov20
      ? currentCoal.gnewc - currentCoal.gnewcNov20
      : null;
  const ici4Wow =
    currentCoal?.ici4 && currentCoal?.ici4Nov20
      ? currentCoal.ici4 - currentCoal.ici4Nov20
      : null;

  // Dynamic Brent prompt point matching currentCoal dateKey
  const currentOil =
    benchmarks.oilAndGas.find((o) => o.dateKey === currentCoal?.dateKey) ??
    benchmarks.oilAndGas.find((o) => o.status !== 'Actual') ??
    benchmarks.oilAndGas[benchmarks.oilAndGas.length - 1];
  const fxDeltaPct = metadata.prevForex
    ? ((metadata.latestForex - metadata.prevForex) / metadata.prevForex) * 100
    : null;

  const mapeStats = coalGencos
    .map((g) => computeAvgMape(g.accuracySeries))
    .filter((m) => m.avgMape !== null);
  const portfolioAvgMape = mapeStats.length
    ? mapeStats.reduce((s, m) => s + (m.avgMape ?? 0), 0) / mapeStats.length
    : null;
  const withinBenchCount = mapeStats.filter(
    (m) => m.avgMape !== null && m.benchmark !== null && m.avgMape <= m.benchmark
  ).length;

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between text-xs font-medium text-[#5C6470] mb-2">
          <span className="uppercase tracking-wider">Coal Fleet Avg</span>
          <TrendingUp className="w-4 h-4 text-[#0F766E]" />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-bold text-[#14171A] font-mono-num">
            ₱{fmtNum(coalAvg)}
            <span className="text-xs font-normal text-[#6B7280] ml-1">/kWh</span>
          </div>
          <DeltaBadge pct={coalDeltaPct} />
        </div>
        <p className="text-[11px] text-[#6B7280] mt-2">
          {latestMonthLabel} est. avg across PEDC 1&amp;2, PEDC 3, CEDC, TPC1A &amp; MGEN RES
        </p>
      </div>

      <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between text-xs font-medium text-[#5C6470] mb-2">
          <span className="uppercase tracking-wider">GNEWC Benchmark</span>
          <Flame className="w-4 h-4 text-[#B45309]" />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-bold text-[#14171A] font-mono-num">
            ${fmtNum(currentCoal?.gnewc)}
            <span className="text-xs font-normal text-[#6B7280] ml-1">/MT</span>
          </div>
          <DeltaBadge pct={gnewcDelta} />
        </div>
        <p className="text-[11px] text-[#6B7280] mt-2">
          {currentCoal?.label}
          {gnewcWow !== null && Math.abs(gnewcWow) > 0.01
            ? ` · WoW ${gnewcWow >= 0 ? '+' : ''}$${fmtNum(gnewcWow)}`
            : ''}
          {peakGnewc?.gnewc ? ` · Peak $${fmtNum(peakGnewc.gnewc)} (${peakGnewc.label})` : ''}
        </p>
      </div>

      <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between text-xs font-medium text-[#5C6470] mb-2">
          <span className="uppercase tracking-wider">ICI4 (4,200 GAR)</span>
          <Fuel className="w-4 h-4 text-[#1D4ED8]" />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-bold text-[#14171A] font-mono-num">
            ${fmtNum(currentCoal?.ici4)}
            <span className="text-xs font-normal text-[#6B7280] ml-1">/MT</span>
          </div>
          <DeltaBadge pct={ici4Delta} />
        </div>
        <p className="text-[11px] text-[#6B7280] mt-2">
          {currentCoal?.label}
          {ici4Wow !== null && Math.abs(ici4Wow) > 0.01
            ? ` · WoW ${ici4Wow >= 0 ? '+' : ''}$${fmtNum(ici4Wow)}`
            : ''}
          {tailIci4?.ici4 ? ` · Curve $${fmtNum(tailIci4.ici4)} (${tailIci4.label})` : ''}
        </p>
      </div>

      <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between text-xs font-medium text-[#5C6470] mb-2">
          <span className="uppercase tracking-wider">BSP FX &amp; Brent</span>
          <Globe2 className="w-4 h-4 text-[#0F766E]" />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-bold text-[#14171A] font-mono-num">
            ₱{fmtNum(metadata.latestForex, 3)}
            <span className="text-xs font-normal text-[#6B7280] ml-1">/$</span>
          </div>
          <DeltaBadge pct={fxDeltaPct} />
        </div>
        <p className="text-[11px] text-[#6B7280] mt-2">
          vs ₱{fmtNum(metadata.prevForex, 3)} prev · Brent ${fmtNum(currentOil?.brent)}/bbl
        </p>
      </div>

      <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between text-xs font-medium text-[#5C6470] mb-2">
          <span className="uppercase tracking-wider">12M Forecast MAPE</span>
          <Gauge className="w-4 h-4 text-[#6D28D9]" />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-bold text-[#14171A] font-mono-num">
            {fmtPct(portfolioAvgMape, 2)}
          </div>
          <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]">
            {withinBenchCount}/{mapeStats.length} ≤ Bench
          </span>
        </div>
        <p className="text-[11px] text-[#6B7280] mt-2">
          EPS Forecast vs Actual SRMC trailing 12 months
        </p>
      </div>
    </section>
  );
}
