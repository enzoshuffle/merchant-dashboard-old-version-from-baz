#!/usr/bin/env tsx
import fs from 'fs';
import path from 'path';

// Use CWD since the script is invoked via npm scripts at repo root (ESM-friendly)
const ROOT = process.cwd();
const CSV_DIR = path.resolve(ROOT, 'public', 'data', 'direct-debit-csvs');
const MANIFEST_PATH = path.resolve(CSV_DIR, 'manifest.json');

function main() {
  if (!fs.existsSync(CSV_DIR)) {
    console.error(`[dd:manifest] CSV directory not found: ${CSV_DIR}`);
    process.exit(0);
  }

  const files = fs
    .readdirSync(CSV_DIR)
    .filter((f) => f.toLowerCase().endsWith('.csv'))
    .sort();

  const manifest = {
    generatedAt: new Date().toISOString(),
    count: files.length,
    files,
  } as const;

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`[dd:manifest] Wrote ${files.length} files to ${MANIFEST_PATH}`);
}

main();


