import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  FileSpreadsheet,
  Filter,
  Info,
  LayoutGrid,
  Pencil,
  Printer,
  RotateCcw,
  Sliders,
  Upload,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import defaultDatasetJson from './data/defaultDataset.json';
import { GenCoCard } from './components/GenCoCard';
import { GenCoDrawer } from './components/GenCoDrawer';
import { KpiStrip } from './components/KpiStrip';
import { PortfolioCharts } from './components/PortfolioCharts';
import { PrintBriefView } from './components/PrintBriefView';
import { PublisherModal } from './components/PublisherModal';
import type {
  FuelDashboardDataset,
  GenCoId,
  GenCoProfile,
  HorizonRange,
} from './types/fuel';
import {
  fmtNum,
  getAvailableMonths,
  getDefaultHorizon,
  getLatestActualLabel,
  resolveHeadings,
} from './utils/formatters';
import { parseFuelWorkbook } from './utils/parseWorkbook';

const defaultDataset = defaultDatasetJson as FuelDashboardDataset;

type ViewMode = 'executive' | 'print';
type PortfolioFilter = 'ALL' | GenCoProfile['portfolio'];

function buildSubUnitDefaults(ds: FuelDashboardDataset): Record<string, string> {
  return Object.fromEntries(ds.gencos.map((g) => [g.id, g.subUnits[0].id]));
}

export function App() {
  const [dataset, setDataset] = useState<FuelDashboardDataset>(defaultDataset);
  const [viewMode, setViewMode] = useState<ViewMode>('executive');
  const [portfolioFilter, setPortfolioFilter] = useState<PortfolioFilter>('ALL');
  const [horizon, setHorizon] = useState<HorizonRange>(() => getDefaultHorizon(defaultDataset));
  const [pinnedIds, setPinnedIds] = useState<GenCoId[]>([]);
  const [selectedSubUnits, setSelectedSubUnits] = useState<Record<string, string>>(() =>
    buildSubUnitDefaults(defaultDataset)
  );
  const [drawerState, setDrawerState] = useState<{
    gencoId: GenCoId;
    subUnitId: string;
  } | null>(null);
  const [publisherOpen, setPublisherOpen] = useState(false);
  const [isPublisherMode, setIsPublisherMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('publisher') === '1';
  });
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Runtime fetch of public/data/latest.json so uploading latest.json on GitHub updates live viewers
  useEffect(() => {
    let active = true;
    fetch(`./data/latest.json?v=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((remote: FuelDashboardDataset | null) => {
        if (!active || !remote || !Array.isArray(remote.gencos) || remote.gencos.length === 0) {
          return;
        }
        setDataset(remote);
        setSelectedSubUnits(buildSubUnitDefaults(remote));
        setHorizon(getDefaultHorizon(remote));
      })
      .catch(() => {
        // Fallback silently to bundled defaultDataset.json
      });
    return () => {
      active = false;
    };
  }, []);

  const availableMonths = useMemo(() => getAvailableMonths(dataset), [dataset]);
  const headings = useMemo(() => resolveHeadings(dataset.metadata), [dataset.metadata]);

  const handleFile = async (file: File) => {
    setUploadError(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const parsed = parseFuelWorkbook(wb, file.name);
      // Preserve any custom headings the publisher already set
      parsed.metadata.headings = {
        ...parsed.metadata.headings,
        ...(dataset.metadata.headings ?? {}),
      };
      setDataset(parsed);
      setSelectedSubUnits(buildSubUnitDefaults(parsed));
      setHorizon(getDefaultHorizon(parsed));
      setDrawerState(null);
      setHasUnsavedEdits(true);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Could not parse "${file.name}": ${err.message}`
          : `Could not parse "${file.name}". Please ensure it follows the EPS Fuel Price Projection workbook layout.`
      );
    }
  };

  const togglePin = (id: GenCoId) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredGencos =
    portfolioFilter === 'ALL'
      ? dataset.gencos
      : dataset.gencos.filter((g) => g.portfolio === portfolioFilter);

  const activeDrawerGenco = drawerState
    ? dataset.gencos.find((g) => g.id === drawerState.gencoId) ?? null
    : null;

  const latestActualLabel =
    dataset.dataHealth?.latestActualLabel ??
    getLatestActualLabel(dataset.gencos.map((g) => g.primarySeries))?.label ??
    'Latest';

  const fromLabel =
    availableMonths.find((m) => m.dateKey === horizon.fromDateKey)?.label ?? horizon.fromDateKey;
  const toLabel =
    availableMonths.find((m) => m.dateKey === horizon.toDateKey)?.label ?? horizon.toDateKey;

  return (
    <div
      className="min-h-screen bg-[#F6F5F0] text-[#14171A] relative flex flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleFile(f);
      }}
    >
      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-[#0F766E]/15 backdrop-blur-xs border-4 border-dashed border-[#0F766E] flex items-center justify-center pointer-events-none">
          <div className="bg-white rounded-2xl px-8 py-6 shadow-xl border border-[#0F766E] text-center">
            <FileSpreadsheet className="w-10 h-10 text-[#0F766E] mx-auto mb-2" />
            <div className="text-base font-bold text-[#14171A]">
              Drop Weekly EPS Fuel Price Workbook (.xlsm / .xlsx)
            </div>
            <p className="text-xs text-[#5C6470] mt-1">
              All GenCo cards, benchmarks, and Print_Sheet tables will refresh immediately
            </p>
          </div>
        </div>
      )}

      {/* Publisher Mode Banner */}
      {(isPublisherMode || hasUnsavedEdits) && (
        <div className="bg-[#14171A] text-white px-4 sm:px-6 py-2 text-xs no-print">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-400 text-[#14171A] font-bold text-[10px] uppercase tracking-wider">
                Publisher Mode
              </span>
              <span className="text-gray-300">
                {hasUnsavedEdits
                  ? 'Previewing local edits. Open Publisher Studio to download latest.json for GitHub.'
                  : 'Edit headings, FX, Print_Sheet notes, or monthly values and export latest.json.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPublisherOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-400 text-[#14171A] font-bold hover:bg-amber-300 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              Open Publisher Studio
            </button>
          </div>
        </div>
      )}

      {/* Top Executive Masthead */}
      <header className="bg-white border-b border-[#E2DFD7] sticky top-0 z-30 no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#14171A] text-white flex items-center justify-center font-editorial text-lg font-bold">
              E
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#14171A]">
                  {headings.mastheadTitle}
                </h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F3F1EB] text-[#374151] border border-[#E2DFD7]">
                  As of {dataset.metadata.asOfLabel}
                </span>
                <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                  BSP FX: ₱{fmtNum(dataset.metadata.latestForex, 3)}/$
                </span>
                {isPublisherMode && (
                  <button
                    type="button"
                    onClick={() => setPublisherOpen(true)}
                    title="Edit headings and report details"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 hover:bg-amber-100 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit Headings
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6B7280]">
                Source: {dataset.metadata.sourceFileName} · Finance Actuals: {latestActualLabel} · Coal Delivery Report: {dataset.metadata.coalDeliveryDate}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-lg bg-[#F3F1EB] p-0.5 border border-[#E2DFD7]">
              <button
                type="button"
                onClick={() => setViewMode('executive')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'executive'
                    ? 'bg-white text-[#14171A] shadow-xs'
                    : 'text-[#5C6470] hover:text-[#14171A]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Executive View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('print')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'print'
                    ? 'bg-white text-[#14171A] shadow-xs'
                    : 'text-[#5C6470] hover:text-[#14171A]'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                Print_Sheet Brief
              </button>
            </div>

            {/* Workbook Upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsm,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0B5B55] transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Refresh .xlsm
            </button>

            {hasUnsavedEdits && (
              <button
                type="button"
                onClick={() => {
                  setDataset(defaultDataset);
                  setSelectedSubUnits(buildSubUnitDefaults(defaultDataset));
                  setHorizon(getDefaultHorizon(defaultDataset));
                  setHasUnsavedEdits(false);
                  setUploadError(null);
                }}
                title="Reset local edits back to published snapshot"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] bg-white text-xs font-medium text-[#4B5563] hover:bg-[#F3F1EB] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5 flex-1">
        {uploadError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs flex items-center justify-between">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="font-semibold underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {dataset.metadata.executiveCallout && (
          <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold uppercase tracking-wider text-[10px] text-amber-800 mr-2">
                Weekly Publisher Note
              </span>
              <span>{dataset.metadata.executiveCallout}</span>
            </div>
          </div>
        )}

        {/* Graph Horizon Selector Bar (14M default + All + Custom From/To) */}
        <section className="bg-white border border-[#E2DFD7] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14171A]">
              <CalendarRange className="w-4 h-4 text-[#0F766E]" />
              Graph Horizon:
            </span>

            <div className="inline-flex rounded-lg bg-[#F3F1EB] p-0.5 border border-[#E2DFD7]">
              <button
                type="button"
                onClick={() => setHorizon(getDefaultHorizon(dataset))}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  horizon.mode === 'latest14'
                    ? 'bg-[#14171A] text-white'
                    : 'text-[#4B5563] hover:text-[#14171A]'
                }`}
              >
                Latest 14 Months
              </button>
              <button
                type="button"
                onClick={() =>
                  setHorizon({
                    mode: 'all',
                    fromDateKey: availableMonths[0]?.dateKey ?? horizon.fromDateKey,
                    toDateKey:
                      availableMonths[availableMonths.length - 1]?.dateKey ?? horizon.toDateKey,
                  })
                }
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  horizon.mode === 'all'
                    ? 'bg-[#14171A] text-white'
                    : 'text-[#4B5563] hover:text-[#14171A]'
                }`}
              >
                All Available
              </button>
              <button
                type="button"
                onClick={() =>
                  setHorizon((prev) => ({
                    ...prev,
                    mode: 'custom',
                  }))
                }
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  horizon.mode === 'custom'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#4B5563] hover:text-[#14171A]'
                }`}
              >
                Custom Range
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[#6B7280]">From</span>
              <select
                aria-label="Horizon start month"
                value={horizon.fromDateKey}
                onChange={(e) =>
                  setHorizon((prev) => ({
                    mode: 'custom',
                    fromDateKey: e.target.value,
                    toDateKey: prev.toDateKey,
                  }))
                }
                className="px-2 py-1 rounded-md border border-[#D8D4C9] bg-[#FAF9F5] text-xs font-medium text-[#14171A] focus:outline-none focus:border-[#0F766E]"
              >
                {availableMonths.map((m) => (
                  <option key={m.dateKey} value={m.dateKey}>
                    {m.label}
                  </option>
                ))}
              </select>
              <span className="text-[#6B7280]">to</span>
              <select
                aria-label="Horizon end month"
                value={horizon.toDateKey}
                onChange={(e) =>
                  setHorizon((prev) => ({
                    mode: 'custom',
                    fromDateKey: prev.fromDateKey,
                    toDateKey: e.target.value,
                  }))
                }
                className="px-2 py-1 rounded-md border border-[#D8D4C9] bg-[#FAF9F5] text-xs font-medium text-[#14171A] focus:outline-none focus:border-[#0F766E]"
              >
                {availableMonths.map((m) => (
                  <option key={m.dateKey} value={m.dateKey}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <span className="text-[11px] font-mono-num text-[#5C6470]">
            Active window: <strong className="text-[#14171A]">{fromLabel} – {toLabel}</strong>
          </span>
        </section>

        {viewMode === 'print' ? (
          <PrintBriefView
            dataset={dataset}
            horizon={horizon}
            headings={headings}
            onSelectGenCo={(id) =>
              setDrawerState({
                gencoId: id,
                subUnitId:
                  selectedSubUnits[id] ??
                  dataset.gencos.find((g) => g.id === id)!.subUnits[0].id,
              })
            }
          />
        ) : (
          <>
            {/* 1. Executive KPI Strip */}
            <KpiStrip dataset={dataset} />

            {/* 2. Generation Companies Interactive Grid (PEDC 1&2 and PEDC 3 separated; MORE Power removed) */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#14171A]">
                    {headings.portfolioHeading}
                  </h2>
                  <p className="text-xs text-[#6B7280]">{headings.portfolioSubheading}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-[#6B7280] mr-1" />
                  {(
                    [
                      ['ALL', `All (${dataset.gencos.length})`],
                      ['MThermal Coal', 'MThermal Coal'],
                      ['MGEN RES', 'MGEN RES'],
                      ['Liquid Fuel', 'PPC Liquid'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPortfolioFilter(key)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                        portfolioFilter === key
                          ? 'bg-[#14171A] text-white'
                          : 'bg-white text-[#4B5563] border border-[#E2DFD7] hover:bg-[#EFECE4]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}

                  {pinnedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPinnedIds([])}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 cursor-pointer ml-1"
                    >
                      Clear Pinned ({pinnedIds.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredGencos.map((genco) => {
                  const subId = selectedSubUnits[genco.id] ?? genco.subUnits[0].id;
                  return (
                    <GenCoCard
                      key={genco.id}
                      genco={genco}
                      selectedSubUnitId={subId}
                      horizon={horizon}
                      onSelectSubUnit={(nextId) =>
                        setSelectedSubUnits((prev) => ({ ...prev, [genco.id]: nextId }))
                      }
                      isPinned={pinnedIds.includes(genco.id)}
                      onTogglePin={() => togglePin(genco.id)}
                      onOpenDrillDown={(openSubId) =>
                        setDrawerState({ gencoId: genco.id, subUnitId: openSubId })
                      }
                    />
                  );
                })}
              </div>
            </section>

            {/* 3. Portfolio Charts, Benchmarks & Accuracy Scorecard */}
            <PortfolioCharts
              dataset={dataset}
              pinnedIds={pinnedIds}
              selectedSubUnits={selectedSubUnits}
              horizon={horizon}
              headings={headings}
              onSelectGenCo={(id) =>
                setDrawerState({
                  gencoId: id,
                  subUnitId:
                    selectedSubUnits[id] ??
                    dataset.gencos.find((g) => g.id === id)!.subUnits[0].id,
                })
              }
            />
          </>
        )}
      </main>

      {/* Subtle Publisher Studio Entry in Footer */}
      <footer className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 border-t border-[#E2DFD7] text-[11px] text-[#6B7280] flex flex-wrap items-center justify-between gap-2 no-print">
        <span>
          {headings.mastheadTitle} · Built for executive portfolio &amp; Print_Sheet review
        </span>
        <button
          type="button"
          onClick={() => {
            setIsPublisherMode(true);
            setPublisherOpen(true);
          }}
          className="inline-flex items-center gap-1 text-[#4B5563] hover:text-[#0F766E] font-medium cursor-pointer"
        >
          <Sliders className="w-3 h-3" />
          Publisher Studio (Edit Headings &amp; Export)
        </button>
      </footer>

      {/* GenCo Deep-Dive Slide-Over Drawer */}
      {activeDrawerGenco && drawerState && (
        <GenCoDrawer
          genco={activeDrawerGenco}
          initialSubUnitId={drawerState.subUnitId}
          forexNotes={dataset.metadata.forexNotes}
          onClose={() => setDrawerState(null)}
        />
      )}

      {/* Publisher Studio Modal */}
      {publisherOpen && (
        <PublisherModal
          dataset={dataset}
          onUpdateDataset={(next) => {
            setDataset(next);
            setHasUnsavedEdits(true);
          }}
          onUploadExcel={(file) => void handleFile(file)}
          onClose={() => setPublisherOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
