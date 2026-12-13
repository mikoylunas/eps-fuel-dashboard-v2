import * as XLSX from 'xlsx';
import type {
  AccuracyRow,
  BeginningInventoryRow,
  CoalIndexPoint,
  DashboardHeadings,
  DataHealthSummary,
  ForexPoint,
  FuelDashboardDataset,
  FuelMix2026,
  GenCoProfile,
  LiquidPlantRates,
  MonthlyPoint,
  OilGasPoint,
} from '../types/fuel';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DEFAULT_HEADINGS: DashboardHeadings = {
  mastheadTitle: 'EPS Fuel Price Projection',
  portfolioHeading: 'Generation Companies — Interactive Portfolio Actions',
  portfolioSubheading:
    'PEDC 1&2 and PEDC 3 tracked separately · Pin GenCos to compare, export CSV, or open Deep-Dive Drill-Down',
  trajectoryHeading: 'Fuel Cost Forecast Trajectory (PhP/kWh)',
  benchmarksHeading: 'Global Fuel & FX Benchmarks',
  fuelMixHeading: '% Share Fuel Mix for 2026 (Coal GenCos)',
  accuracyHeading: 'Forecast Accuracy Scorecard (MAPE% vs. Benchmark)',
  printBriefHeading: 'Print_Sheet Reference Mode · Executive Briefing',
};

function excelSerialToDate(serial: number): Date {
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  return new Date(utcMs);
}

function formatMonthMeta(raw: unknown): { dateKey: string; label: string } | null {
  if (typeof raw === 'number' && raw > 30000 && raw < 75000) {
    const d = excelSerialToDate(raw);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    return {
      dateKey: `${y}-${String(m + 1).padStart(2, '0')}`,
      label: `${MONTHS_SHORT[m]} '${String(y).slice(-2)}`,
    };
  }
  if (raw instanceof Date) {
    const y = raw.getFullYear();
    const m = raw.getMonth();
    return {
      dateKey: `${y}-${String(m + 1).padStart(2, '0')}`,
      label: `${MONTHS_SHORT[m]} '${String(y).slice(-2)}`,
    };
  }
  return null;
}

function formatFullDate(raw: unknown): string {
  if (typeof raw === 'number' && raw > 30000 && raw < 75000) {
    const d = excelSerialToDate(raw);
    return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  }
  if (typeof raw === 'string') return raw.trim();
  return '';
}

function num(val: unknown, zeroAsNull = false): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return null;
    if (zeroAsNull && val === 0) return null;
    return val;
  }
  if (typeof val === 'string') {
    if (val.startsWith('#')) return null;
    const parsed = Number(val.replace(/,/g, ''));
    if (!Number.isFinite(parsed)) return null;
    if (zeroAsNull && parsed === 0) return null;
    return parsed;
  }
  return null;
}

function str(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function cell(ws: XLSX.WorkSheet | undefined, addr: string): unknown {
  if (!ws) return undefined;
  return ws[addr]?.v;
}

function rc(ws: XLSX.WorkSheet | undefined, r: number, c: number): unknown {
  if (!ws) return undefined;
  const addr = XLSX.utils.encode_cell({ r: r - 1, c: c - 1 });
  return ws[addr]?.v;
}

function getSheetBounds(ws: XLSX.WorkSheet | undefined): { maxRow: number; maxCol: number } {
  if (!ws || !ws['!ref']) return { maxRow: 0, maxCol: 0 };
  const range = XLSX.utils.decode_range(ws['!ref']);
  return { maxRow: range.e.r + 1, maxCol: range.e.c + 1 };
}

function normalizeStatus(raw: string): string {
  const low = raw.toLowerCase();
  if (low.includes('actual')) return 'Actual';
  if (low.includes('est')) return 'Estimate';
  if (low.includes('fore')) return 'Forecast';
  return '';
}

function findRowByText(
  ws: XLSX.WorkSheet | undefined,
  col: number,
  matcher: (text: string) => boolean,
  startRow = 1,
  endRow = 120
): number | null {
  if (!ws) return null;
  const limit = Math.min(endRow, getSheetBounds(ws).maxRow || endRow);
  for (let r = startRow; r <= limit; r++) {
    const val = str(rc(ws, r, col));
    if (val && matcher(val)) return r;
  }
  return null;
}

function readRowSeriesDynamic(
  ws: XLSX.WorkSheet | undefined,
  dateRow: number | null,
  statusRow: number | null,
  dataRow: number | null,
  startCol: number,
  maxScanCol: number,
  zeroAsNull = true,
  statusOverrides?: Map<string, string>
): MonthlyPoint[] {
  if (!ws || !dateRow || !dataRow) return [];
  const out: MonthlyPoint[] = [];
  let emptyStreak = 0;
  for (let c = startCol; c <= maxScanCol; c++) {
    const meta = formatMonthMeta(rc(ws, dateRow, c));
    if (!meta) {
      emptyStreak++;
      if (out.length > 0 && emptyStreak >= 1) break;
      continue;
    }
    emptyStreak = 0;
    const rawStatus = statusRow ? normalizeStatus(str(rc(ws, statusRow, c))) : 'Actual';
    const status = statusOverrides?.get(meta.dateKey) || rawStatus || 'Actual';
    out.push({
      dateKey: meta.dateKey,
      label: meta.label,
      status,
      value: num(rc(ws, dataRow, c), zeroAsNull),
    });
  }
  return out;
}

function shiftDateKey(dateKey: string, deltaMonths: number): string {
  const [yStr, mStr] = dateKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  const d = new Date(Date.UTC(y, m + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function extractFuelMix(
  ws: XLSX.WorkSheet | undefined,
  cols: {
    mtGnewc: string;
    mtIci4: string;
    mtOthers: string;
    fobGnewc: string;
    fobIci4: string;
    fobOthers: string;
    pctGnewc: string;
    pctIci4: string;
    pctOthers: string;
    delivCol: string;
  }
): FuelMix2026 | undefined {
  if (!ws) return undefined;
  const gnewcPct = num(cell(ws, cols.pctGnewc)) ?? 0;
  const ici4Pct = num(cell(ws, cols.pctIci4)) ?? 0;
  const othersPct = num(cell(ws, cols.pctOthers)) ?? 0;
  return {
    gnewcPct,
    ici4Pct,
    othersPct,
    gnewcMt: num(cell(ws, cols.mtGnewc)) ?? 0,
    ici4Mt: num(cell(ws, cols.mtIci4)) ?? 0,
    othersMt: num(cell(ws, cols.mtOthers)) ?? 0,
    gnewcFob: num(cell(ws, cols.fobGnewc)) ?? 0,
    ici4Fob: num(cell(ws, cols.fobIci4)) ?? 0,
    othersFob: num(cell(ws, cols.fobOthers)) ?? 0,
    deliveries: {
      gnewc: num(cell(ws, `${cols.delivCol}13`)) ?? 0,
      ici4: num(cell(ws, `${cols.delivCol}14`)) ?? 0,
      combi: num(cell(ws, `${cols.delivCol}15`)) ?? 0,
      others: num(cell(ws, `${cols.delivCol}16`)) ?? 0,
      total: num(cell(ws, `${cols.delivCol}17`)) ?? 0,
    },
  };
}

function extractAccuracyTable(
  ws: XLSX.WorkSheet | undefined,
  startCol: number,
  isMgenRes = false
): AccuracyRow[] {
  if (!ws) return [];
  const rows: AccuracyRow[] = [];
  const maxR = Math.min(80, getSheetBounds(ws).maxRow || 60);
  for (let r = 6; r <= maxR; r++) {
    const meta = formatMonthMeta(rc(ws, r, 1));
    if (!meta) continue;
    const latestSrmc = num(rc(ws, r, startCol));
    const vom = num(rc(ws, r, startCol + 1));
    const srmcPlusVom = num(rc(ws, r, startCol + 2));
    const epsForecast = num(rc(ws, r, startCol + 3));
    const currentForecast = num(rc(ws, r, startCol + 4));
    const fixedForecast = isMgenRes ? num(rc(ws, r, startCol + 5)) : undefined;
    const actual = num(rc(ws, r, startCol + (isMgenRes ? 6 : 5)));
    const mape = num(rc(ws, r, startCol + (isMgenRes ? 7 : 6)));
    const mapeBenchmark = num(rc(ws, r, startCol + (isMgenRes ? 8 : 7)));

    if (
      latestSrmc === null &&
      epsForecast === null &&
      currentForecast === null &&
      actual === null
    ) {
      continue;
    }

    rows.push({
      dateKey: meta.dateKey,
      label: meta.label,
      latestSrmc,
      vom,
      srmcPlusVom,
      epsForecast,
      currentForecast,
      fixedForecast,
      actual,
      mape,
      mapeBenchmark,
    });
  }
  return rows;
}

function extractBeginningInventory(
  wsInput: XLSX.WorkSheet | undefined,
  mtRow: number,
  phpRow: number
): BeginningInventoryRow[] {
  if (!wsInput) return [];
  const cols = [2, 3, 4, 5, 6]; // B..F
  const result: BeginningInventoryRow[] = [];
  for (const c of cols) {
    const headerMeta = formatMonthMeta(rc(wsInput, 10, c));
    const mt = num(rc(wsInput, mtRow, c));
    const php = num(rc(wsInput, phpRow, c));
    if (!headerMeta && mt === null && php === null) continue;
    result.push({
      year: headerMeta ? headerMeta.dateKey.slice(0, 4) : String(2020 + c),
      mt: mt ?? 0,
      php: php ?? 0,
    });
  }
  return result;
}

export function parseFuelWorkbook(
  wb: XLSX.WorkBook,
  sourceFileName = 'EPS_Fuel Price Projection_Dec 4, 2026_Internal.xlsm'
): FuelDashboardDataset {
  const warnings: string[] = [];
  const wsPrint = wb.Sheets['Print_Sheet'];
  const wsInput = wb.Sheets['1. Input'];
  const wsChart = wb.Sheets['A. Chart Summary'];
  const wsLiq = wb.Sheets['B. Summary_LiqFuel'];
  const wsCoal = wb.Sheets['C. Summary_CoalFuel'];
  const wsAcc = wb.Sheets['D. Summary_Fuel Cost'];
  const wsCedc = wb.Sheets['MThermal_CEDC'];
  const wsTpc = wb.Sheets['MThermal_TPC1A'];
  const wsPedc = wb.Sheets['MThermal_PEDC'];
  const wsMgenExisting = wb.Sheets['MGENRES_Existing'];
  const wsMgenBlended = wb.Sheets['MGENRES_Blended'];

  if (!wsChart) warnings.push('Sheet "A. Chart Summary" not found.');
  if (!wsCoal) warnings.push('Sheet "C. Summary_CoalFuel" not found.');
  if (!wsPrint) warnings.push('Sheet "Print_Sheet" not found.');

  // Dynamic anchor detection on Print_Sheet summary table
  const pedc12PrintRow = findRowByText(
    wsPrint,
    2,
    (t) => t.toLowerCase().includes('pedc 1'),
    190,
    230
  );
  const printSummaryDateRow = pedc12PrintRow ? pedc12PrintRow - 2 : 202;
  const printBounds = getSheetBounds(wsPrint);
  const printMaxCol = Math.min(26, Math.max(18, printBounds.maxCol));

  const statusMap = new Map<string, string>();
  for (let c = 3; c <= printMaxCol; c++) {
    const meta = formatMonthMeta(rc(wsPrint, printSummaryDateRow, c));
    if (!meta) {
      if (statusMap.size > 0) break;
      continue;
    }
    const st = normalizeStatus(str(rc(wsPrint, printSummaryDateRow + 1, c)));
    if (st) statusMap.set(meta.dateKey, st);
  }

  // Metadata
  const rawTitle = str(cell(wsPrint, 'T4')) || 'Weekly Fuel Price Projection';
  const asOfMatch = rawTitle.match(/as of\s+(.+)$/i);
  const asOfLabel = asOfMatch ? asOfMatch[1].trim() : formatFullDate(cell(wsInput, 'B3'));

  // Extract Print_Sheet Notes & Forex Assumptions cleanly (skip numeric data rows!)
  const printNotes: string[] = [];
  const forexNotes: string[] = [];
  const printMaxRow = Math.max(225, printBounds.maxRow);
  for (let r = printSummaryDateRow + 8; r <= printMaxRow; r++) {
    const rawVal = rc(wsPrint, r, 3);
    // Only accept genuine text notes, never numbers from table rows
    if (typeof rawVal !== 'string') continue;
    const t = rawVal.trim();
    if (!t || /^assumptions on forex/i.test(t)) continue;
    if (t.startsWith('>')) {
      forexNotes.push(t.replace(/^>\s*/, ''));
    } else {
      printNotes.push(t);
    }
  }

  // Forex series from 1. Input
  const forexDateRow =
    findRowByText(wsInput, 1, (t) => t.toUpperCase().includes('FOREX'), 20, 35) ?? 26;
  const forexValRow = forexDateRow + 1;
  const forex: ForexPoint[] = [];
  const inputMaxCol = Math.max(28, getSheetBounds(wsInput).maxCol);
  for (let c = 2; c <= inputMaxCol; c++) {
    const meta = formatMonthMeta(rc(wsInput, forexDateRow, c));
    const rate = num(rc(wsInput, forexValRow, c));
    if (meta && rate !== null) {
      forex.push({ dateKey: meta.dateKey, label: meta.label, rate });
    }
  }
  const latestForex =
    num(rc(wsInput, forexValRow + 1, 3)) ?? (forex[forex.length - 1]?.rate || 0);
  const prevForexMatch = forexNotes.join(' ').match(/from\s+([\d.]+)\s+PhP\/USD/i);
  const prevForex = prevForexMatch
    ? Number(prevForexMatch[1])
    : forex.length >= 2
    ? forex[forex.length - 2].rate
    : latestForex;

  // Dynamic Coal Index table on Print_Sheet
  const coalPrintDateRow =
    findRowByText(wsPrint, 2, (t) => t.toLowerCase().includes('coal index'), 70, 100) ?? 82;
  const coalStatusMap = new Map<string, string>();
  for (let c = 3; c <= printMaxCol; c++) {
    const meta = formatMonthMeta(rc(wsPrint, coalPrintDateRow, c));
    if (!meta) {
      if (coalStatusMap.size > 0) break;
      continue;
    }
    const st = normalizeStatus(str(rc(wsPrint, coalPrintDateRow + 1, c)));
    if (st) coalStatusMap.set(meta.dateKey, st);
  }

  // Coal Indices from C. Summary_CoalFuel
  const rawCoal: CoalIndexPoint[] = [];
  const coalMaxRow = Math.min(68, getSheetBounds(wsCoal).maxRow || 68);
  let latestCoalActualKey = '';
  for (let r = 5; r <= coalMaxRow; r++) {
    const meta = formatMonthMeta(rc(wsCoal, r, 1));
    if (!meta) continue;
    const gnewcActual = num(rc(wsCoal, r, 5));
    const gnewcCurrent = num(rc(wsCoal, r, 4));
    const ici4Actual = num(rc(wsCoal, r, 10));
    const ici4Current = num(rc(wsCoal, r, 9));
    const ici3Actual = num(rc(wsCoal, r, 15));
    const ici3Current = num(rc(wsCoal, r, 14));

    const inferredStatus =
      coalStatusMap.get(meta.dateKey) || (gnewcActual !== null ? 'Actual' : 'Forecast');

    if (inferredStatus === 'Actual' && meta.dateKey > latestCoalActualKey) {
      latestCoalActualKey = meta.dateKey;
    }

    rawCoal.push({
      dateKey: meta.dateKey,
      label: meta.label,
      status: inferredStatus,
      gnewc: gnewcCurrent ?? gnewcActual,
      gnewcNov20: num(rc(wsCoal, r, 3)),
      gnewcOct16: num(rc(wsCoal, r, 2)),
      gnewcMore: num(rc(wsCoal, r, 6)),
      ici4: ici4Current ?? ici4Actual,
      ici4Nov20: num(rc(wsCoal, r, 8)),
      ici4Oct16: num(rc(wsCoal, r, 7)),
      ici4More: num(rc(wsCoal, r, 11)),
      ici3: ici3Current ?? ici3Actual,
      ici3Nov20: num(rc(wsCoal, r, 13)),
      ici3Oct16: num(rc(wsCoal, r, 12)),
    });
  }

  const coalStartBound = latestCoalActualKey ? shiftDateKey(latestCoalActualKey, -18) : '2025-01';
  const coalEndBound = latestCoalActualKey ? shiftDateKey(latestCoalActualKey, 8) : '2027-06';
  const coalIndices = rawCoal.filter(
    (c) => c.dateKey >= coalStartBound && c.dateKey <= coalEndBound
  );

  // Brent & Henry Hub from C. Summary_CoalFuel
  const oilPrintDateRow = findRowByText(wsPrint, 3, (t) => t.toLowerCase().includes('brent'), 145, 175)
    ? findRowByText(wsPrint, 3, (t) => t.toLowerCase().includes('brent'), 145, 175)! - 2
    : 154;
  const oilStatusMap = new Map<string, string>();
  for (let c = 4; c <= printMaxCol; c++) {
    const meta = formatMonthMeta(rc(wsPrint, oilPrintDateRow, c));
    if (!meta) {
      if (oilStatusMap.size > 0) break;
      continue;
    }
    const st = normalizeStatus(str(rc(wsPrint, oilPrintDateRow + 1, c)));
    if (st) oilStatusMap.set(meta.dateKey, st);
  }

  const brentHeaderRow = findRowByText(wsCoal, 2, (t) => t.toLowerCase() === 'brent', 65, 80) ?? 70;
  const rawOil: OilGasPoint[] = [];
  const coalSheetMaxRow = getSheetBounds(wsCoal).maxRow || 150;
  for (let r = brentHeaderRow + 2; r <= coalSheetMaxRow; r++) {
    const meta = formatMonthMeta(rc(wsCoal, r, 1));
    if (!meta) continue;
    const brentActual = num(rc(wsCoal, r, 6));
    const brentCurrent = num(rc(wsCoal, r, 4));
    const hhActual = num(rc(wsCoal, r, 11));
    const hhCurrent = num(rc(wsCoal, r, 9));
    rawOil.push({
      dateKey: meta.dateKey,
      label: meta.label,
      status: oilStatusMap.get(meta.dateKey) || (brentActual !== null ? 'Actual' : 'Forecast'),
      brent: brentCurrent ?? brentActual,
      brentPrev: num(rc(wsCoal, r, 3)),
      brentSep: num(rc(wsCoal, r, 2)),
      henryHub: hhCurrent ?? hhActual,
      henryHubPrev: num(rc(wsCoal, r, 8)),
      henryHubSep: num(rc(wsCoal, r, 7)),
    });
  }
  const oilAndGas = rawOil.filter(
    (o) => o.dateKey >= coalStartBound && o.dateKey <= coalEndBound
  );

  // Dynamic row/col discovery in A. Chart Summary
  const chartBounds = getSheetBounds(wsChart);
  const chartMaxCol = Math.max(22, chartBounds.maxCol);

  const fcDateRow = findRowByText(wsChart, 2, (t) => t.toLowerCase() === 'fuel cost', 15, 35) ?? 25;
  const nfrDateRow = findRowByText(wsChart, 2, (t) => t.toLowerCase() === 'nfr', 35, 55) ?? 41;
  const ucDateRow = findRowByText(wsChart, 2, (t) => t.toLowerCase() === 'unit cost', 55, 80) ?? 65;

  const findSectionRow = (dateRow: number, labelExact: string) =>
    findRowByText(
      wsChart,
      2,
      (t) => t.toLowerCase() === labelExact.toLowerCase(),
      dateRow + 2,
      dateRow + 18
    );

  const mergeWithPrintRow = (chartSeries: MonthlyPoint[], printLabel: string): MonthlyPoint[] => {
    const byKey = new Map<string, MonthlyPoint>();
    for (const pt of chartSeries) byKey.set(pt.dateKey, pt);
    const printRow = findRowByText(
      wsPrint,
      2,
      (t) => t.toLowerCase() === printLabel.toLowerCase(),
      printSummaryDateRow + 1,
      printSummaryDateRow + 15
    );
    if (printRow) {
      for (let c = 3; c <= printMaxCol; c++) {
        const meta = formatMonthMeta(rc(wsPrint, printSummaryDateRow, c));
        if (!meta) {
          if (byKey.size > 0 && c > 4) break;
          continue;
        }
        const val = num(rc(wsPrint, printRow, c), true);
        const st = normalizeStatus(str(rc(wsPrint, printSummaryDateRow + 1, c))) || 'Actual';
        const existing = byKey.get(meta.dateKey);
        if (existing) {
          existing.status = st || existing.status;
          if (existing.value === null && val !== null) existing.value = val;
        } else {
          byKey.set(meta.dateKey, { dateKey: meta.dateKey, label: meta.label, status: st, value: val });
        }
      }
    }
    return Array.from(byKey.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  };

  const pedc12Fuel = mergeWithPrintRow(readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'PEDC 1&2'), 3, chartMaxCol, true, statusMap), 'PEDC 1&2');
  const pedc3Fuel = mergeWithPrintRow(readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'PEDC 3'), 3, chartMaxCol, true, statusMap), 'PEDC 3');
  const cedcFuel = mergeWithPrintRow(readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'CEDC'), 3, chartMaxCol, true, statusMap), 'CEDC');
  const tpc1aFuel = mergeWithPrintRow(readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'TPC1A'), 3, chartMaxCol, true, statusMap), 'TPC1A');
  const mgenBlendedFuel = readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'MGEN RES (Blended)'), 3, chartMaxCol, true, statusMap);
  const mgenExistingFuel = mergeWithPrintRow(readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'MGEN RES (Existing)'), 3, chartMaxCol, true, statusMap), 'MGEN RES (Existing)');
  const mgenFixedFuel = mergeWithPrintRow(readRowSeriesDynamic(wsChart, fcDateRow, fcDateRow + 1, findSectionRow(fcDateRow, 'MGEN RES (Fixed)'), 3, chartMaxCol, true, statusMap), 'MGEN RES (Fixed)');

  const pedc12Nfr = readRowSeriesDynamic(wsChart, nfrDateRow, nfrDateRow + 1, findSectionRow(nfrDateRow, 'PEDC 1&2'), 3, chartMaxCol, true, statusMap);
  const pedc3Nfr = readRowSeriesDynamic(wsChart, nfrDateRow, nfrDateRow + 1, findSectionRow(nfrDateRow, 'PEDC 3'), 3, chartMaxCol, true, statusMap);
  const cedcNfr = readRowSeriesDynamic(wsChart, nfrDateRow, nfrDateRow + 1, findSectionRow(nfrDateRow, 'CEDC'), 3, chartMaxCol, true, statusMap);
  const tpc1aNfr = readRowSeriesDynamic(wsChart, nfrDateRow, nfrDateRow + 1, findSectionRow(nfrDateRow, 'TPC1A'), 3, chartMaxCol, true, statusMap);
  const mgenExistingNfr = readRowSeriesDynamic(wsChart, nfrDateRow, nfrDateRow + 1, findSectionRow(nfrDateRow, 'MGEN RES (Existing)'), 3, chartMaxCol, true, statusMap);
  const mgenFixedNfr = readRowSeriesDynamic(wsChart, nfrDateRow, nfrDateRow + 1, findSectionRow(nfrDateRow, 'MGEN RES (Fixed)'), 3, chartMaxCol, true, statusMap);

  const pedc12Unit = readRowSeriesDynamic(wsChart, ucDateRow, ucDateRow + 1, findSectionRow(ucDateRow, 'PEDC 1&2'), 3, chartMaxCol, true, statusMap);
  const pedc3Unit = readRowSeriesDynamic(wsChart, ucDateRow, ucDateRow + 1, findSectionRow(ucDateRow, 'PEDC 3'), 3, chartMaxCol, true, statusMap);
  const cedcUnit = readRowSeriesDynamic(wsChart, ucDateRow, ucDateRow + 1, findSectionRow(ucDateRow, 'CEDC'), 3, chartMaxCol, true, statusMap);
  const tpc1aUnit = readRowSeriesDynamic(wsChart, ucDateRow, ucDateRow + 1, findSectionRow(ucDateRow, 'TPC1A'), 3, chartMaxCol, true, statusMap);
  const mgenExistingUnit = readRowSeriesDynamic(wsChart, ucDateRow, ucDateRow + 1, findSectionRow(ucDateRow, 'MGEN RES (Existing)'), 3, chartMaxCol, true, statusMap);
  const mgenFixedUnit = readRowSeriesDynamic(wsChart, ucDateRow, ucDateRow + 1, findSectionRow(ucDateRow, 'MGEN RES (Fixed)'), 3, chartMaxCol, true, statusMap);

  // Accuracy tables (D. Summary_Fuel Cost)
  const pedc12Acc = extractAccuracyTable(wsAcc, 10);
  const pedc3Acc = extractAccuracyTable(wsAcc, 18);
  const cedcAcc = extractAccuracyTable(wsAcc, 26);
  const tpc1aAcc = extractAccuracyTable(wsAcc, 34);
  const mgenAcc = extractAccuracyTable(wsAcc, 42, true);

  // Fuel Mix per Coal GenCo
  const pedcMix = extractFuelMix(wsPedc, {
    mtGnewc: 'BO6', mtIci4: 'BP6', mtOthers: 'BQ6',
    fobGnewc: 'BY8', fobIci4: 'BZ8', fobOthers: 'CA8',
    pctGnewc: 'BY10', pctIci4: 'BZ10', pctOthers: 'CA10',
    delivCol: 'CA',
  });
  const cedcMix = extractFuelMix(wsCedc, {
    mtGnewc: 'BI6', mtIci4: 'BJ6', mtOthers: 'BK6',
    fobGnewc: 'BS8', fobIci4: 'BT8', fobOthers: 'BU8',
    pctGnewc: 'BS10', pctIci4: 'BT10', pctOthers: 'BU10',
    delivCol: 'BU',
  });
  const tpcMix = extractFuelMix(wsTpc, {
    mtGnewc: 'BI6', mtIci4: 'BJ6', mtOthers: 'BK6',
    fobGnewc: 'BS8', fobIci4: 'BT8', fobOthers: 'BU8',
    pctGnewc: 'BS10', pctIci4: 'BT10', pctOthers: 'BU10',
    delivCol: 'BU',
  });
  const mgenMix = extractFuelMix(wsMgenBlended ?? wsMgenExisting, {
    mtGnewc: 'BO6', mtIci4: 'BP6', mtOthers: 'BQ6',
    fobGnewc: 'BY8', fobIci4: 'BZ8', fobOthers: 'CA8',
    pctGnewc: 'BY10', pctIci4: 'BZ10', pctOthers: 'CA10',
    delivCol: 'CA',
  });

  // Liquid Fuel (PPC Nabas & New Washington)
  const liqKwhHeaderRow =
    findRowByText(wsLiq, 2, (t) => t.toLowerCase().includes('actual ppc'), 65, 85) ?? 71;
  const liqMaxRow = getSheetBounds(wsLiq).maxRow || 160;
  const liqPhpKwhByDate = new Map<string, { ppc: number | null; nabas: number | null; newWash: number | null }>();
  for (let r = liqKwhHeaderRow + 1; r <= liqMaxRow; r++) {
    const meta = formatMonthMeta(rc(wsLiq, r, 1));
    if (!meta) continue;
    liqPhpKwhByDate.set(meta.dateKey, {
      ppc: num(rc(wsLiq, r, 2), true),
      nabas: num(rc(wsLiq, r, 3), true),
      newWash: num(rc(wsLiq, r, 4), true),
    });
  }

  const hfoRow = findRowByText(wsPrint, 3, (t) => t.toUpperCase().startsWith('HFO'), 120, 145) ?? 129;
  const liqPrintDateRow = hfoRow - 2;
  const nabasPoints: LiquidPlantRates['points'] = [];
  const newWashPoints: LiquidPlantRates['points'] = [];
  const ppcCombinedSeries: MonthlyPoint[] = [];
  const nabasKwhSeries: MonthlyPoint[] = [];
  const newWashKwhSeries: MonthlyPoint[] = [];

  for (let c = 4; c <= printMaxCol; c++) {
    const meta = formatMonthMeta(rc(wsPrint, liqPrintDateRow, c));
    if (!meta) {
      if (nabasPoints.length > 0) break;
      continue;
    }
    const status = normalizeStatus(str(rc(wsPrint, liqPrintDateRow + 1, c))) || 'Actual';
    const nabasHfo = num(rc(wsPrint, hfoRow + 1, c), true);
    const newWashHfo = num(rc(wsPrint, hfoRow + 2, c), true);
    const nabasDo = num(rc(wsPrint, hfoRow + 4, c), true);
    const newWashDo = num(rc(wsPrint, hfoRow + 5, c), true);
    const nabasLfo = num(rc(wsPrint, hfoRow + 7, c), true);
    const newWashLfo = num(rc(wsPrint, hfoRow + 8, c), true);

    const kwh = liqPhpKwhByDate.get(meta.dateKey);
    const nabasKwh = kwh?.nabas ?? null;
    const newWashKwh = kwh?.newWash ?? null;
    const avgKwh =
      kwh?.ppc ??
      (nabasKwh !== null && newWashKwh !== null
        ? (nabasKwh + newWashKwh) / 2
        : nabasKwh ?? newWashKwh);

    nabasPoints.push({ dateKey: meta.dateKey, label: meta.label, status, hfo: nabasHfo, do: nabasDo, lfo: nabasLfo, phpPerKwh: nabasKwh });
    newWashPoints.push({ dateKey: meta.dateKey, label: meta.label, status, hfo: newWashHfo, do: newWashDo, lfo: newWashLfo, phpPerKwh: newWashKwh });
    ppcCombinedSeries.push({ dateKey: meta.dateKey, label: meta.label, status, value: avgKwh });
    nabasKwhSeries.push({ dateKey: meta.dateKey, label: meta.label, status, value: nabasKwh });
    newWashKwhSeries.push({ dateKey: meta.dateKey, label: meta.label, status, value: newWashKwh });
  }

  const mgenNote1 = str(cell(wsChart, 'B37'));
  const mgenNote2 = str(cell(wsChart, 'B38'));
  const pedcOutageNote = str(cell(wsChart, 'B39')) || str(cell(wsPrint, 'C218'));
  const liqNote = str(rc(wsPrint, hfoRow + 9, 3));
  const simNote = printNotes.find((n) => n.toLowerCase().includes('simulation')) || '';
  const actualsNote = printNotes.find((n) => n.toLowerCase().includes('actual fuel prices')) || '';

  const gencos: GenCoProfile[] = [
    {
      id: 'PEDC12',
      name: 'PEDC 1&2',
      fullName: 'Panay Energy Development Corp. — Units 1 & 2',
      portfolio: 'MThermal Coal',
      fuelType: 'Coal (2 × 83.7 MW Baseload CFB)',
      unitLabel: 'PhP/kWh',
      primarySeries: pedc12Fuel,
      nfrSeries: pedc12Nfr,
      unitCostSeries: pedc12Unit,
      accuracySeries: pedc12Acc,
      fuelMix2026: pedcMix,
      beginningInventory: extractBeginningInventory(wsInput, 11, 18),
      subUnits: [
        {
          id: 'PEDC_12',
          label: 'PEDC 1&2',
          description: 'Units 1 & 2 baseload coal (2 × 83.7 MW)',
          unitLabel: 'PhP/kWh',
          series: pedc12Fuel,
          nfrSeries: pedc12Nfr,
          unitCostSeries: pedc12Unit,
          accuracySeries: pedc12Acc,
        },
      ],
      notes: [actualsNote, simNote].filter(Boolean),
    },
    {
      id: 'PEDC3',
      name: 'PEDC 3',
      fullName: 'Panay Energy Development Corp. — Unit 3',
      portfolio: 'MThermal Coal',
      fuelType: 'Coal (150 MW CFB Unit)',
      unitLabel: 'PhP/kWh',
      primarySeries: pedc3Fuel,
      nfrSeries: pedc3Nfr,
      unitCostSeries: pedc3Unit,
      accuracySeries: pedc3Acc,
      fuelMix2026: pedcMix,
      beginningInventory: extractBeginningInventory(wsInput, 12, 19),
      subUnits: [
        {
          id: 'PEDC_3',
          label: 'PEDC 3',
          description: 'Unit 3 CFB coal plant (150 MW)',
          unitLabel: 'PhP/kWh',
          series: pedc3Fuel,
          nfrSeries: pedc3Nfr,
          unitCostSeries: pedc3Unit,
          accuracySeries: pedc3Acc,
        },
      ],
      notes: [pedcOutageNote, simNote].filter(Boolean),
    },
    {
      id: 'CEDC',
      name: 'CEDC',
      fullName: 'Cebu Energy Development Corp.',
      portfolio: 'MThermal Coal',
      fuelType: 'Coal (3 × 82 MW CFB)',
      unitLabel: 'PhP/kWh',
      primarySeries: cedcFuel,
      nfrSeries: cedcNfr,
      unitCostSeries: cedcUnit,
      accuracySeries: cedcAcc,
      fuelMix2026: cedcMix,
      beginningInventory: extractBeginningInventory(wsInput, 13, 20),
      subUnits: [
        {
          id: 'CEDC_ALL',
          label: 'CEDC Plant Complex',
          description: '3 × 82 MW CFB coal units in Toledo, Cebu',
          unitLabel: 'PhP/kWh',
          series: cedcFuel,
          nfrSeries: cedcNfr,
          unitCostSeries: cedcUnit,
          accuracySeries: cedcAcc,
        },
      ],
      notes: [
        actualsNote,
        cedcMix
          ? `2026 Coal mix allocation: GNEWC ${(cedcMix.gnewcPct * 100).toFixed(1)}%, ICI4 ${(cedcMix.ici4Pct * 100).toFixed(1)}%, Others ${(cedcMix.othersPct * 100).toFixed(1)}%.`
          : '',
      ].filter(Boolean),
    },
    {
      id: 'TPC1A',
      name: 'TPC1A',
      fullName: 'Toledo Power Company — Unit 1A',
      portfolio: 'MThermal Coal',
      fuelType: 'Coal (82 MW Expansion Unit)',
      unitLabel: 'PhP/kWh',
      primarySeries: tpc1aFuel,
      nfrSeries: tpc1aNfr,
      unitCostSeries: tpc1aUnit,
      accuracySeries: tpc1aAcc,
      fuelMix2026: tpcMix,
      beginningInventory: extractBeginningInventory(wsInput, 14, 21),
      subUnits: [
        {
          id: 'TPC1A_ALL',
          label: 'TPC 1A',
          description: '82 MW coal expansion unit in Toledo, Cebu',
          unitLabel: 'PhP/kWh',
          series: tpc1aFuel,
          nfrSeries: tpc1aNfr,
          unitCostSeries: tpc1aUnit,
          accuracySeries: tpc1aAcc,
        },
      ],
      notes: [
        tpcMix
          ? `2026 Coal mix allocation: GNEWC ${(tpcMix.gnewcPct * 100).toFixed(1)}%, ICI4 ${(tpcMix.ici4Pct * 100).toFixed(1)}%, Fixed/Others ${(tpcMix.othersPct * 100).toFixed(1)}%.`
          : '',
        actualsNote,
      ].filter(Boolean),
    },
    {
      id: 'MGENRES',
      name: 'MGEN RES / GESC',
      fullName: 'Meralco PowerGen RES / Global Energy Supply Corp.',
      portfolio: 'MGEN RES',
      fuelType: 'Coal (Indexed Pass-Through & Fixed)',
      unitLabel: 'PhP/kWh',
      primarySeries: mgenExistingFuel,
      nfrSeries: mgenExistingNfr,
      unitCostSeries: mgenExistingUnit,
      accuracySeries: mgenAcc,
      fuelMix2026: mgenMix,
      beginningInventory: extractBeginningInventory(wsInput, 15, 22),
      subUnits: [
        {
          id: 'MGEN_EXISTING',
          label: 'MGEN RES (Existing)',
          description: 'Coal-indexed inventories for pass-through contracts',
          unitLabel: 'PhP/kWh',
          series: mgenExistingFuel,
          nfrSeries: mgenExistingNfr,
          unitCostSeries: mgenExistingUnit,
          accuracySeries: mgenAcc,
        },
        {
          id: 'MGEN_FIXED',
          label: 'MGEN RES (Fixed)',
          description: 'Fixed coal inventories (Galaxy Fixed & LX International)',
          unitLabel: 'PhP/kWh',
          series: mgenFixedFuel,
          nfrSeries: mgenFixedNfr,
          unitCostSeries: mgenFixedUnit,
        },
        {
          id: 'MGEN_BLENDED',
          label: 'MGEN RES (Blended)',
          description: 'Combined Existing + Fixed + EPPA supply profile',
          unitLabel: 'PhP/kWh',
          series: mgenBlendedFuel,
        },
      ],
      notes: [mgenNote1, mgenNote2].filter(Boolean),
    },
    {
      id: 'PPC',
      name: 'PPC (Liquid Fuel)',
      fullName: 'Panay Power Corporation — Nabas & New Washington',
      portfolio: 'Liquid Fuel',
      fuelType: 'HFO / Diesel (DO) / Light Fuel Oil (LFO)',
      unitLabel: 'PhP/kWh',
      primarySeries: ppcCombinedSeries,
      liquidPlants: [
        { plant: 'Nabas', points: nabasPoints },
        { plant: 'New Washington', points: newWashPoints },
      ],
      subUnits: [
        {
          id: 'PPC_COMBINED',
          label: 'PPC Average (Nabas & New Wash)',
          description: 'Composite actual liquid fuel generation cost (PhP/kWh)',
          unitLabel: 'PhP/kWh',
          series: ppcCombinedSeries,
        },
        {
          id: 'PPC_NABAS',
          label: 'PPC Nabas',
          description: 'Nabas diesel/bunker plant (HFO, DO, LFO)',
          unitLabel: 'PhP/kWh',
          series: nabasKwhSeries,
        },
        {
          id: 'PPC_NEWWASH',
          label: 'PPC New Washington',
          description: 'New Washington plant (HFO, DO, LFO)',
          unitLabel: 'PhP/kWh',
          series: newWashKwhSeries,
        },
      ],
      notes: [
        liqNote || 'Actual liquid fuel prices based on Fuel Cost per Plant.',
        'Tracked across Heavy Fuel Oil (HFO), Diesel Oil (DO), and Light Fuel Oil (LFO) in PhP/L and PhP/kWh.',
      ].filter(Boolean),
    },
  ];

  // Dynamic dataHealth summary
  const actualPts = pedc12Fuel.filter((p) => p.value !== null && p.status === 'Actual');
  const estPts = pedc12Fuel.filter((p) => p.value !== null && p.status === 'Estimate');
  const fcstPts = pedc12Fuel.filter((p) => p.value !== null && p.status === 'Forecast');
  const latestActual = actualPts[actualPts.length - 1];
  const latestEst = estPts[estPts.length - 1];
  const latestFcst = fcstPts[fcstPts.length - 1];

  for (const g of gencos) {
    if (g.primarySeries.filter((p) => p.value !== null).length === 0) {
      warnings.push(`No monthly values parsed for ${g.name}.`);
    }
  }

  const dataHealth: DataHealthSummary = {
    latestActualLabel: latestActual?.label ?? '—',
    latestActualDateKey: latestActual?.dateKey ?? '',
    latestEstimateLabel: latestEst?.label ?? '—',
    latestForecastLabel: latestFcst?.label ?? '—',
    warnings,
  };

  return {
    metadata: {
      title: rawTitle,
      asOfLabel,
      sourceFileName,
      coalDeliveryDate: formatFullDate(cell(wsInput, 'B3')) || asOfLabel,
      prevWeekDate: formatFullDate(cell(wsInput, 'B4')) || '',
      prevMonthDate: formatFullDate(cell(wsInput, 'B5')) || '',
      financeActualDate: formatFullDate(cell(wsInput, 'B6')) || '',
      forexAsOfDate: formatFullDate(cell(wsInput, 'B28')) || '',
      latestForex,
      prevForex,
      headings: { ...DEFAULT_HEADINGS },
      printNotes,
      forexNotes,
    },
    dataHealth,
    gencos,
    benchmarks: {
      coalIndices,
      oilAndGas,
      forex,
    },
  };
}
