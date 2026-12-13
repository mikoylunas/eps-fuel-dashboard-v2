import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Rocket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { DashboardHeadings, FuelDashboardDataset, GenCoId } from '../types/fuel';
import { resolveHeadings } from '../utils/formatters';

interface PublisherModalProps {
  dataset: FuelDashboardDataset;
  onUpdateDataset: (next: FuelDashboardDataset) => void;
  onUploadExcel: (file: File) => void;
  onClose: () => void;
}

type StudioTab = 'headings' | 'gencos' | 'notes' | 'publish';

export function PublisherModal({
  dataset,
  onUpdateDataset,
  onUploadExcel,
  onClose,
}: PublisherModalProps) {
  const [tab, setTab] = useState<StudioTab>('headings');
  const [selectedGenCoId, setSelectedGenCoId] = useState<GenCoId>(
    dataset.gencos[0]?.id ?? 'PEDC12'
  );
  const [selectedSubId, setSelectedSubId] = useState<string>(
    dataset.gencos[0]?.subUnits[0]?.id ?? ''
  );

  const headings = resolveHeadings(dataset.metadata);
  const selectedGenCo =
    dataset.gencos.find((g) => g.id === selectedGenCoId) ?? dataset.gencos[0];
  const selectedSub =
    selectedGenCo.subUnits.find((s) => s.id === selectedSubId) ??
    selectedGenCo.subUnits[0];

  const updateMeta = <K extends keyof FuelDashboardDataset['metadata']>(
    key: K,
    val: FuelDashboardDataset['metadata'][K]
  ) => {
    onUpdateDataset({
      ...dataset,
      metadata: {
        ...dataset.metadata,
        [key]: val,
      },
    });
  };

  const updateHeading = <K extends keyof DashboardHeadings>(
    key: K,
    val: string
  ) => {
    updateMeta('headings', {
      ...headings,
      [key]: val,
    });
  };

  const updateGenCoField = (field: 'name' | 'fullName', val: string) => {
    const nextGencos = dataset.gencos.map((g) =>
      g.id === selectedGenCo.id ? { ...g, [field]: val } : g
    );
    onUpdateDataset({ ...dataset, gencos: nextGencos });
  };

  const updateGenCoNote = (idx: number, text: string) => {
    const nextGencos = dataset.gencos.map((g) => {
      if (g.id !== selectedGenCo.id) return g;
      const notes = [...g.notes];
      notes[idx] = text;
      return { ...g, notes };
    });
    onUpdateDataset({ ...dataset, gencos: nextGencos });
  };

  const addGenCoNote = () => {
    const nextGencos = dataset.gencos.map((g) =>
      g.id === selectedGenCo.id ? { ...g, notes: [...g.notes, ''] } : g
    );
    onUpdateDataset({ ...dataset, gencos: nextGencos });
  };

  const removeGenCoNote = (idx: number) => {
    const nextGencos = dataset.gencos.map((g) =>
      g.id === selectedGenCo.id
        ? { ...g, notes: g.notes.filter((_, i) => i !== idx) }
        : g
    );
    onUpdateDataset({ ...dataset, gencos: nextGencos });
  };

  const updateListNote = (
    field: 'printNotes' | 'forexNotes',
    idx: number,
    text: string
  ) => {
    const next = [...dataset.metadata[field]];
    next[idx] = text;
    updateMeta(field, next);
  };

  const addListNote = (field: 'printNotes' | 'forexNotes') => {
    updateMeta(field, [...dataset.metadata[field], '']);
  };

  const removeListNote = (field: 'printNotes' | 'forexNotes', idx: number) => {
    updateMeta(
      field,
      dataset.metadata[field].filter((_, i) => i !== idx)
    );
  };

  const updatePointValue = (dateKey: string, rawVal: string, status?: string) => {
    const parsed = rawVal.trim() === '' ? null : Number(rawVal);
    if (rawVal.trim() !== '' && !Number.isFinite(parsed)) return;

    const nextGencos = dataset.gencos.map((g) => {
      if (g.id !== selectedGenCo.id) return g;
      const nextSubs = g.subUnits.map((s) => {
        if (s.id !== selectedSub.id) return s;
        return {
          ...s,
          series: s.series.map((pt) =>
            pt.dateKey === dateKey
              ? { ...pt, value: parsed, status: status ?? pt.status }
              : pt
          ),
        };
      });
      const isPrimarySub = g.subUnits[0]?.id === selectedSub.id;
      return {
        ...g,
        subUnits: nextSubs,
        primarySeries: isPrimarySub ? nextSubs[0].series : g.primarySeries,
      };
    });
    onUpdateDataset({ ...dataset, gencos: nextGencos });
  };

  const downloadLatestJson = () => {
    const jsonStr = JSON.stringify(dataset, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'latest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const editablePoints = selectedSub.series.filter((p) => p.value !== null).slice(-8);
  const warnings = dataset.dataHealth?.warnings ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 no-print">
      <div className="bg-[#FAF9F5] border border-[#D8D4C9] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-[#E2DFD7] px-6 py-4 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold uppercase tracking-wider">
                Publisher Studio
              </span>
              <span className="text-xs text-[#6B7280]">
                Edit headings, notes, FX &amp; export for live viewers
              </span>
            </div>
            <h2 className="text-lg font-bold text-[#14171A] mt-1">
              Weekly Dashboard Editor &amp; Publisher
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-[#E2DFD7] text-[#5C6470] hover:bg-[#F3F1EB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Data Health Bar */}
        <div className="bg-[#F3F1EB] border-b border-[#E2DFD7] px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {warnings.length === 0 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-700" />
            )}
            <span className="font-medium text-[#14171A]">
              Actuals thru <strong>{dataset.dataHealth?.latestActualLabel ?? '—'}</strong> · Est:{' '}
              <strong>{dataset.dataHealth?.latestEstimateLabel ?? '—'}</strong> · Fcst:{' '}
              <strong>{dataset.dataHealth?.latestForecastLabel ?? '—'}</strong>
            </span>
          </div>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-[#D8D4C9] text-xs font-semibold text-[#0F766E] hover:bg-[#FAF9F5] cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Load New .xlsm
            <input
              type="file"
              accept=".xlsm,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadExcel(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {/* Studio Tabs */}
        <div className="bg-white border-b border-[#E2DFD7] px-6 py-2 flex flex-wrap gap-1.5">
          {(
            [
              ['headings', '1. Headings, FX & Callout'],
              ['gencos', '2. GenCo Names, Notes & Values'],
              ['notes', '3. Print_Sheet Notes & Forex'],
              ['publish', '4. Publish to GitHub'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#14171A] text-white'
                  : 'text-[#5C6470] hover:bg-[#F3F1EB] hover:text-[#14171A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {tab === 'headings' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E2DFD7] rounded-xl p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#14171A]">
                  Report Identity, Dates &amp; BSP Forex
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                      Top Masthead Heading
                    </label>
                    <input
                      type="text"
                      value={headings.mastheadTitle}
                      onChange={(e) => updateHeading('mastheadTitle', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                      &ldquo;As of&rdquo; Badge Label
                    </label>
                    <input
                      type="text"
                      value={dataset.metadata.asOfLabel}
                      onChange={(e) => updateMeta('asOfLabel', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                      Print_Sheet Full Report Title
                    </label>
                    <input
                      type="text"
                      value={dataset.metadata.title}
                      onChange={(e) => updateMeta('title', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                      Coal Delivery Report Date
                    </label>
                    <input
                      type="text"
                      value={dataset.metadata.coalDeliveryDate}
                      onChange={(e) => updateMeta('coalDeliveryDate', e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                      Latest BSP Forex (PhP/USD)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={dataset.metadata.latestForex}
                      onChange={(e) => updateMeta('latestForex', Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs font-mono-num text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                      Previous Forex (PhP/USD)
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      value={dataset.metadata.prevForex}
                      onChange={(e) => updateMeta('prevForex', Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs font-mono-num text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5C6470] mb-1">
                    Weekly Executive Callout Banner (Optional — shown to all viewers)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., Weekly Highlight: November actuals closed; December estimates updated from Dec 9 Energy Trading simulation."
                    value={dataset.metadata.executiveCallout ?? ''}
                    onChange={(e) => updateMeta('executiveCallout', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              {/* All Dashboard Section Headings */}
              <div className="bg-white border border-[#E2DFD7] rounded-xl p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#14171A]">
                  Dashboard Section Headings
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ['portfolioHeading', 'GenCo Grid Heading'],
                      ['portfolioSubheading', 'GenCo Grid Subheading'],
                      ['trajectoryHeading', 'Fuel Cost Trajectory Chart Title'],
                      ['benchmarksHeading', 'Global Benchmarks Chart Title'],
                      ['fuelMixHeading', '2026 Coal Mix Chart Title'],
                      ['accuracyHeading', 'Accuracy Scorecard Title'],
                      ['printBriefHeading', 'Print_Sheet Eyebrow Label'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={headings[key]}
                        onChange={(e) => updateHeading(key, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A] focus:outline-none focus:border-[#0F766E]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'gencos' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {dataset.gencos.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGenCoId(g.id);
                      setSelectedSubId(g.subUnits[0].id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      g.id === selectedGenCo.id
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white border border-[#E2DFD7] text-[#374151] hover:bg-[#EFECE4]'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1">
                    Card Short Name
                  </label>
                  <input
                    type="text"
                    value={selectedGenCo.name}
                    onChange={(e) => updateGenCoField('name', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] mb-1">
                    Full Plant / Company Name
                  </label>
                  <input
                    type="text"
                    value={selectedGenCo.fullName}
                    onChange={(e) => updateGenCoField('fullName', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A]"
                  />
                </div>
              </div>

              {selectedGenCo.subUnits.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-[#6B7280] uppercase">
                    Sub-unit:
                  </span>
                  {selectedGenCo.subUnits.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSubId(s.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        s.id === selectedSub.id
                          ? 'bg-[#14171A] text-white'
                          : 'bg-white border border-[#E2DFD7] text-[#374151]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Inline monthly override table */}
              <div className="bg-white border border-[#E2DFD7] rounded-xl p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#14171A] mb-2">
                  Adjust Recent Monthly Values — {selectedSub.label} (PhP/kWh)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {editablePoints.map((pt) => (
                    <div
                      key={pt.dateKey}
                      className="border border-[#ECE9E0] rounded-lg p-2 bg-[#FAF9F5]"
                    >
                      <div className="flex items-center justify-between text-[10px] text-[#5C6470] mb-1">
                        <span className="font-semibold text-[#14171A]">{pt.label}</span>
                        <select
                          value={pt.status}
                          onChange={(e) =>
                            updatePointValue(
                              pt.dateKey,
                              pt.value !== null ? String(pt.value) : '',
                              e.target.value
                            )
                          }
                          className="text-[10px] bg-white border border-[#D8D4C9] rounded px-1 py-0.5"
                        >
                          <option value="Actual">Actual</option>
                          <option value="Estimate">Estimate</option>
                          <option value="Forecast">Forecast</option>
                        </select>
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        value={pt.value !== null ? Number(pt.value.toFixed(4)) : ''}
                        onChange={(e) => updatePointValue(pt.dateKey, e.target.value)}
                        className="w-full px-2 py-1 rounded border border-[#D8D4C9] bg-white text-xs font-mono-num text-[#14171A]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Editable GenCo Notes */}
              <div className="bg-white border border-[#E2DFD7] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#14171A]">
                    {selectedGenCo.name} Notes &amp; Commentary
                  </h3>
                  <button
                    type="button"
                    onClick={addGenCoNote}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Note
                  </button>
                </div>
                {selectedGenCo.notes.map((note, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => updateGenCoNote(idx, e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A]"
                    />
                    <button
                      type="button"
                      onClick={() => removeGenCoNote(idx)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'notes' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E2DFD7] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#14171A]">
                    Print_Sheet Notes &amp; Forecast Assumptions
                  </h3>
                  <button
                    type="button"
                    onClick={() => addListNote('printNotes')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Note
                  </button>
                </div>
                {dataset.metadata.printNotes.map((note, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => updateListNote('printNotes', idx, e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A]"
                    />
                    <button
                      type="button"
                      onClick={() => removeListNote('printNotes', idx)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#E2DFD7] rounded-xl p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#14171A]">
                    Assumptions on Forex
                  </h3>
                  <button
                    type="button"
                    onClick={() => addListNote('forexNotes')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Forex Assumption
                  </button>
                </div>
                {dataset.metadata.forexNotes.map((note, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => updateListNote('forexNotes', idx, e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D8D4C9] text-xs text-[#14171A]"
                    />
                    <button
                      type="button"
                      onClick={() => removeListNote('forexNotes', idx)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'publish' && (
            <div className="bg-white border border-[#E2DFD7] rounded-xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <Rocket className="w-5 h-5 text-[#0F766E] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-[#14171A]">
                    Publish Updates to Live GitHub Pages Viewers (Under 60 Seconds)
                  </h3>
                  <p className="text-xs text-[#5C6470] mt-1">
                    All edits and Excel uploads are live in your preview right now. Export{' '}
                    <code className="bg-[#F3F1EB] px-1.5 py-0.5 rounded text-[11px]">latest.json</code>{' '}
                    and upload it to GitHub so every viewer sees the updated dashboard.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="border border-[#E2DFD7] rounded-xl p-4 bg-[#FAF9F5] space-y-2">
                  <div className="text-xs font-bold text-[#14171A]">
                    Method A — Upload <code>latest.json</code> (Recommended)
                  </div>
                  <ol className="text-xs text-[#374151] list-decimal pl-4 space-y-1.5">
                    <li>Click <strong>Download latest.json</strong> below.</li>
                    <li>
                      On GitHub, open <code>public/data/</code> → click{' '}
                      <strong>Add file → Upload files</strong>.
                    </li>
                    <li>
                      Drag in <code>latest.json</code> and click <strong>Commit changes</strong>.
                    </li>
                  </ol>
                  <button
                    type="button"
                    onClick={downloadLatestJson}
                    className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0B5B55] cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download latest.json
                  </button>
                </div>

                <div className="border border-[#E2DFD7] rounded-xl p-4 bg-[#FAF9F5] space-y-2">
                  <div className="text-xs font-bold text-[#14171A] flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-[#0F766E]" />
                    Method B — Local Drag-and-Drop (<code>Update-Dashboard.bat</code>)
                  </div>
                  <ol className="text-xs text-[#374151] list-decimal pl-4 space-y-1.5">
                    <li>
                      Drag your new weekly <code>.xlsm</code> file onto{' '}
                      <code>Update-Dashboard.bat</code> in your project folder.
                    </li>
                    <li>
                      It automatically refreshes <code>public/data/latest.json</code> and rebuilds{' '}
                      <code>dist/</code>.
                    </li>
                    <li>Upload <code>public/data/latest.json</code> (or push to GitHub).</li>
                  </ol>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="bg-white border-t border-[#E2DFD7] px-6 py-3 flex items-center justify-between">
          <span className="text-[11px] text-[#6B7280]">
            Tip: Bookmark <code>?publisher=1</code> for instant access to Publisher Studio.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadLatestJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#0B5B55] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download latest.json
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[#D8D4C9] text-xs font-semibold text-[#14171A] hover:bg-[#F3F1EB] cursor-pointer"
            >
              Done Previewing
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
