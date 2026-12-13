import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { parseFuelWorkbook } from '../src/utils/parseWorkbook.ts';

const defaultXlsm =
  'c:\\Users\\dell\\OneDrive\\Desktop\\EPS_Fuel Price Projection_Dec 4, 2026_Internal.xlsm';
const localXlsm = path.resolve('data/latest.xlsm');

const inputArg = process.argv[2];
const outputArg = process.argv[3];

const xlsmPath = inputArg
  ? path.resolve(inputArg)
  : fs.existsSync(localXlsm)
  ? localXlsm
  : defaultXlsm;

if (!fs.existsSync(xlsmPath)) {
  console.error(`Input workbook not found at: ${xlsmPath}`);
  process.exit(1);
}

const buf = fs.readFileSync(xlsmPath);
const wb = XLSX.read(buf, { type: 'buffer' });
const dataset = parseFuelWorkbook(wb, path.basename(xlsmPath));

// Preserve custom headings if defaultDataset.json already exists and has customized headings
const existingDefaultPath = path.resolve('src/data/defaultDataset.json');
if (!outputArg && fs.existsSync(existingDefaultPath)) {
  try {
    const prev = JSON.parse(fs.readFileSync(existingDefaultPath, 'utf8'));
    if (prev?.metadata?.headings) {
      dataset.metadata.headings = {
        ...dataset.metadata.headings,
        ...prev.metadata.headings,
      };
    }
  } catch {
    // ignore
  }
}

const jsonContent = JSON.stringify(dataset, null, 2);

const targets = outputArg
  ? [path.resolve(outputArg)]
  : [
      path.resolve('src/data/defaultDataset.json'),
      path.resolve('public/data/latest.json'),
    ];

for (const target of targets) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, jsonContent, 'utf8');
}

console.log('Extracted dataset successfully:', {
  source: path.basename(xlsmPath),
  title: dataset.metadata.title,
  asOf: dataset.metadata.asOfLabel,
  latestForex: dataset.metadata.latestForex,
  printNotesCount: dataset.metadata.printNotes.length,
  forexNotesCount: dataset.metadata.forexNotes.length,
  gencos: dataset.gencos.map((g) => g.name),
  dataHealth: dataset.dataHealth,
  targets: targets.map((t) => path.relative(process.cwd(), t)),
});
