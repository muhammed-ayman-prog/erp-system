#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = process.cwd();
const distDir = path.join(root, 'dist');
const manifestPath = path.join(distDir, '.vite', 'manifest.json');

if (!fs.existsSync(manifestPath)) {
  console.error('Vite manifest was not found: ' + manifestPath);
  console.error('Run this first: npm run build -- --manifest');
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
} catch (error) {
  console.error('Could not parse Vite manifest:', error.message);
  process.exit(1);
}

const entries = Object.entries(manifest);
const entry = entries.find(([key, item]) => item.isEntry && (key === 'index.html' || item.src === 'index.html'))
  || entries.find(([, item]) => item.isEntry);

if (!entry) {
  console.error('No Vite entry was found in the manifest.');
  process.exit(1);
}

function safeAsset(file) {
  const absolute = path.resolve(distDir, file);
  if (!absolute.startsWith(path.resolve(distDir) + path.sep)) return null;
  return absolute;
}

function assetStats(file) {
  const absolute = safeAsset(file);
  if (!absolute || !fs.existsSync(absolute)) return { raw: 0, gzip: 0 };
  const buffer = fs.readFileSync(absolute);
  return { raw: buffer.length, gzip: zlib.gzipSync(buffer, { level: 9 }).length };
}

function formatBytes(value) {
  return `${(value / 1024).toFixed(1)} KiB`;
}

function collectStatic(key, visited = new Set()) {
  if (visited.has(key)) return visited;
  visited.add(key);
  const item = manifest[key];
  if (!item) return visited;
  for (const imported of item.imports || []) collectStatic(imported, visited);
  return visited;
}

function rowFor(key, item) {
  const files = [];
  if (item.file && /\.(?:js|css)$/.test(item.file)) files.push(item.file);
  for (const file of item.css || []) files.push(file);
  const unique = [...new Set(files)];
  const stats = unique.reduce((total, file) => {
    const current = assetStats(file);
    total.raw += current.raw;
    total.gzip += current.gzip;
    return total;
  }, { raw: 0, gzip: 0 });
  return { key, file: item.file || '', ...stats, item };
}

const [entryKey, entryItem] = entry;
const staticKeys = collectStatic(entryKey);
const staticRows = [...staticKeys]
  .map((key) => rowFor(key, manifest[key]))
  .filter((row) => row.raw > 0)
  .sort((a, b) => b.raw - a.raw);
const initialTotals = staticRows.reduce((total, row) => {
  total.raw += row.raw;
  total.gzip += row.gzip;
  return total;
}, { raw: 0, gzip: 0 });

console.log('\nAPS Vite Bundle Analysis');
console.log('========================');
console.log(`Entry: ${entryKey} -> ${entryItem.file || '(no emitted file)'}`);
console.log(`Static startup assets: ${staticRows.length}`);
console.log(`Initial JS/CSS total: ${formatBytes(initialTotals.raw)} raw | ${formatBytes(initialTotals.gzip)} gzip\n`);
console.log('Static startup dependency closure (largest first):');
for (const row of staticRows) {
  console.log(`  ${formatBytes(row.raw).padStart(11)} | ${formatBytes(row.gzip).padStart(10)} gzip | ${row.file}`);
}

const dynamicKeys = new Set();
for (const key of staticKeys) {
  const item = manifest[key];
  for (const dynamicKey of item?.dynamicImports || []) dynamicKeys.add(dynamicKey);
}
const dynamicRows = [...dynamicKeys]
  .map((key) => rowFor(key, manifest[key]))
  .filter((row) => row.raw > 0)
  .sort((a, b) => b.raw - a.raw);

console.log(`\nDirect lazy chunks referenced by startup modules: ${dynamicRows.length}`);
for (const row of dynamicRows) {
  console.log(`  ${formatBytes(row.raw).padStart(11)} | ${formatBytes(row.gzip).padStart(10)} gzip | ${row.file}`);
}

const largeAll = entries
  .map(([key, item]) => rowFor(key, item))
  .filter((row) => row.raw >= 100 * 1024)
  .sort((a, b) => b.raw - a.raw);

console.log('\nAll emitted manifest assets >= 100 KiB (including nested lazy chunks):');
for (const row of largeAll) {
  const flags = [row.item.isEntry ? 'entry' : '', row.item.isDynamicEntry ? 'dynamic-entry' : '']
    .filter(Boolean).join(', ');
  console.log(`  ${formatBytes(row.raw).padStart(11)} | ${formatBytes(row.gzip).padStart(10)} gzip | ${row.file}${flags ? ` | ${flags}` : ''}`);
}

console.log('\nInterpretation: static startup assets are fetched for the entry path; lazy chunks are loaded only when their dynamic import path is used.');
