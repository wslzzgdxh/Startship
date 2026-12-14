// Run from any working directory with Node 22.12+. No network access required.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flight15Events, flight15Times, flight15Engines } from '../../src/flight15.js';
import { structureViews } from '../../src/flight15-footage.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
function files(dir) {
  return readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name).replaceAll('\\', '/');
    return entry.isDirectory() ? files(path) : entry.isFile() ? [path] : [];
  });
}

// These two source tables only have unquoted fields. Reject changes to the schema.
function table(name, width) {
  const lines = read('docs/sources/data/' + name)
    .trim()
    .split(/\r?\n/);
  return lines.slice(1).map((line, i) => {
    const row = line.split(',');
    assert.equal(row.length, width, name + ' row ' + (i + 2));
    return row;
  });
}
const raw = table('flight15-raw.csv', 14);
assert.equal(raw.length, 2862);
assert.equal(
  sha(read('docs/sources/data/flight15-raw.csv')),
  '9568292f90c5b7a5d3d72494351d8e6c6a2fd5e007afef28557650f5edc69be5',
);
assert.ok(raw.every((row) => row[1] === 'ship42' && row[5] === '0'));
const first = raw.findLastIndex((row) => +row[13] <= flight15Times.start);
const last = raw.findIndex((row) => +row[13] >= flight15Times.catch);
assert.ok(first >= 0 && last > first);
const derived = raw
  .slice(first, last + 1)
  .map((row) => [+row[13], +Number(row[6]).toFixed(5), +Number(row[7]).toFixed(5), Math.round(+row[4])]);
const track = JSON.parse(read('src/data/flight15-ship42-track.json'));
assert.equal(track.length, derived.length);
derived.forEach((sample, i) => assert.deepEqual(track[i], sample, 'Ship 42 row ' + (i + 1)));

const events = table('flight15-events.csv', 7);
assert.equal(events.length, 38);
assert.deepEqual(
  events.filter((row) => row[4]).map((row) => [row[4], +row[5]]),
  flight15Events.map(({ id, t }) => [id, t]),
);
for (const [id, , scheduled, , , seconds, note] of events) {
  if (seconds === '') continue;
  const t = +seconds;
  const planned = scheduled
    .slice(2)
    .split(':')
    .reduce((s, n) => s * 60 + Number(n), 0);
  if (!['44597', '44599'].includes(id)) assert.ok(t === (scheduled[1] === '-' ? -planned : planned), id);
  if (note.startsWith('仅表现')) assert.notDeepEqual(flight15Engines(t - 0.01), flight15Engines(t), id);
}
const ocr = JSON.parse(read('src/data/ift5-telemetry.json'));
for (const [stage, counts] of [
  ['booster', [428, 426, 427]],
  ['ship', [3774, 3773, 3766]],
]) {
  const rows = ocr[stage].samples;
  assert.deepEqual([rows.length, ...[0, 1].map((k) => rows.filter((row) => row[k] !== null).length)], counts);
}

// Keep player offsets distinct from mission time. Verify the printed time
// labels against the actual deep links without contacting the video host.
const footage = read('docs/sources/footage.md');
const clips = new Set();
const videos = new Set();
for (const [, label, link] of footage.matchAll(
  /\[([\d:]+)\]\((https:\/\/www\.youtube\.com\/watch\?[^)]+)\)/g,
)) {
  const params = new URL(link).searchParams;
  const seconds = label.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  assert.equal(params.get('t'), seconds + 's', link);
  clips.add(link);
  videos.add(params.get('v'));
}
for (const [key, preset] of Object.entries(structureViews)) {
  assert.ok(footage.includes('`' + key + '`'), 'Missing camera ' + key);
  for (const [, link] of preset.clips) assert.ok(clips.has(link), 'Missing clip ' + link);
}
console.log(videos.size, 'Flight 15 reference videos,', clips.size, 'verified time codes.');

const publicFiles = files('public');
const figures = files('docs/starship-flight-5/assets');
const inventory = [
  ...publicFiles,
  ...figures,
  ...files('src/data').filter((f) => !f.endsWith('.md')),
  ...files('docs/sources/data'),
]
  .sort()
  .map((file) => {
    const bytes = readFileSync(resolve(root, file));
    const doc = file.startsWith('public/')
      ? 'assets.md'
      : file.includes('/assets/')
        ? 'figures.md'
        : 'README.md';
    assert.ok(
      read('docs/sources/' + doc).includes(file.split('/').at(-1)),
      'Unlisted in ' + doc + ' ' + file,
    );
    return [file, bytes.length, sha(bytes), 'docs/sources/' + doc];
  });

// Keep the page anchor and query in each source key. Two different PDF pages
// or satellite layer requests can support distinct claims.
const references = new Map();
const documents = ['README.md', ...files('docs'), ...files('src')].filter((f) => /\.(md|js)$/.test(f));
for (const file of documents.sort()) {
  const source = read(file);
  if (file.endsWith('.md')) {
    for (const [, path] of source.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|#|mailto:)/i.test(path)) continue;
      const target = decodeURIComponent(path.split('#')[0]);
      if (
        process.argv.includes('--write') &&
        file === 'docs/sources/README.md' &&
        ['links.csv', 'files.csv'].includes(target)
      )
        continue;
      assert.ok(existsSync(resolve(root, dirname(file), target)), file + ' → ' + target);
    }
  }
  for (const [url] of source.matchAll(/https?:\/\/[^\s<>"'\x60)\]]+/g)) {
    const sites = references.get(url) ?? new Set();
    sites.add(file);
    references.set(url, sites);
  }
}
const links = [...references.keys()]
  .sort()
  .map((url) => [new URL(url).hostname, url, [...references.get(url)].join(' | ')]);
function report(name, columns, rows) {
  const path = 'docs/sources/' + name;
  const cell = (s) => '"' + String(s).replaceAll('"', '""') + '"';
  const csv = '\uFEFF' + [columns, ...rows].map((row) => row.map(cell).join(',')).join('\n') + '\n';
  if (process.argv.includes('--write')) writeFileSync(resolve(root, path), csv);
  else assert.ok(read(path) === csv, 'Outdated index ' + path + ', review inputs before using --write');
}
report('files.csv', ['仓库路径', '字节数', 'SHA-256', '说明文档'], inventory);
report('links.csv', ['网站', '外部链接', '引用文件'], links);
console.log(
  'Flight 15',
  raw.length,
  '→',
  derived.length,
  'rows,',
  events.length,
  'timeline entries. Flight 5 OCR counts OK.',
);
console.log(
  publicFiles.length,
  'public files,',
  figures.length,
  'figures,',
  inventory.length,
  'files with digests,',
  links.length,
  'source URLs.',
);
