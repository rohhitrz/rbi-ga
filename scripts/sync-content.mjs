#!/usr/bin/env node
// Copy topic JSON files from the shared research folder into ./content/.
// Source folder: $CONTENT_SRC or /mnt/project-files/rbi-ga/content
// Files that are not valid JSON are skipped (and reported). Existing ./content/*.json
// files are removed first, so the sample files disappear once real content arrives.
import { readdirSync, readFileSync, writeFileSync, unlinkSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const src = resolve(process.env.CONTENT_SRC || '/mnt/project-files/rbi-ga/content');
const dest = resolve('content');

if (!existsSync(src)) {
  console.error(`Source folder not found: ${src}`);
  process.exit(1);
}
const files = readdirSync(src)
  .filter((f) => f.endsWith('.json') && statSync(join(src, f)).isFile())
  .sort();
const good = [];
const bad = [];
for (const f of files) {
  const text = readFileSync(join(src, f), 'utf8');
  try {
    JSON.parse(text);
    good.push([f, text]);
  } catch (err) {
    bad.push([f, err instanceof Error ? err.message : String(err)]);
  }
}
if (good.length === 0) {
  console.error(`No valid .json files in ${src}; ./content left unchanged.`);
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
for (const f of readdirSync(dest).filter((f) => f.endsWith('.json'))) unlinkSync(join(dest, f));
for (const [f, text] of good) writeFileSync(join(dest, f), text);
console.log(`Copied ${good.length} file(s) from ${src} to ${dest}:`);
good.forEach(([f]) => console.log(`  ✓ ${f}`));
if (bad.length) {
  console.log(`Skipped ${bad.length} file(s) with invalid JSON:`);
  bad.forEach(([f, e]) => console.log(`  ✗ ${f}: ${e}`));
  process.exitCode = 1;
}

// Meta data: meta/patterns.json ("Most asked"), meta/pattern-answers.json (its answers) and meta/glossary.json (Key terms).
// Valid -> copied. Missing in the source -> removed here too. Invalid JSON -> the current copy is kept.
const metaDir = join(dest, 'meta');
for (const name of ['patterns.json', 'glossary.json', 'pattern-answers.json']) {
  const metaSrc = join(src, 'meta', name);
  const metaDest = join(metaDir, name);
  if (existsSync(metaSrc)) {
    const text = readFileSync(metaSrc, 'utf8');
    try {
      JSON.parse(text);
      mkdirSync(metaDir, { recursive: true });
      writeFileSync(metaDest, text);
      console.log(`  ✓ meta/${name}`);
    } catch (err) {
      console.log(`  ✗ meta/${name}: invalid JSON (${err instanceof Error ? err.message : err}); kept the current copy`);
      process.exitCode = 1;
    }
  } else if (existsSync(metaDest)) {
    unlinkSync(metaDest);
    console.log(`  - meta/${name} removed (not in the source folder)`);
  }
}
