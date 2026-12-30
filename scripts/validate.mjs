#!/usr/bin/env node
// Validate every ./content/*.json file. Usage: npm run validate [-- --dir path] [--quiet]
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { validateAll, validateGlossary, validatePatternAnswers, validatePatterns } from './validate-lib.mjs';

const args = process.argv.slice(2);
const quiet = args.includes('--quiet');
const dirArg = args.indexOf('--dir');
const dir = resolve(dirArg >= 0 ? args[dirArg + 1] : 'content');

if (!existsSync(dir)) {
  console.error(`No content folder at ${dir}`);
  process.exit(1);
}
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
if (files.length === 0) {
  console.error(`No .json files in ${dir}`);
  process.exit(1);
}

const entries = files.map((file) => {
  try {
    return { file, data: JSON.parse(readFileSync(join(dir, file), 'utf8')) };
  } catch (err) {
    return { file, parseError: err instanceof Error ? err.message : String(err) };
  }
});
const { results, errorCount, warningCount, ok } = validateAll(entries);

const rows = results.map((r) => {
  const d = r.data || {};
  const mcqs = Array.isArray(d.mcqs) ? d.mcqs : [];
  const spread = [0, 0, 0, 0, 0];
  for (const m of mcqs) if (Number.isInteger(m?.answer) && m.answer >= 0 && m.answer <= 4) spread[m.answer]++;
  const words = typeof d.notes === 'string' ? d.notes.split(/\s+/).filter(Boolean).length : 0;
  const extra = mcqs.filter((m) => m && m.level === 'extra').length;
  return {
    topic: d.id || r.file,
    group: d.group || '-',
    asOf: d.asOf || '-',
    kp: Array.isArray(d.keyPoints) ? d.keyPoints.length : 0,
    core: mcqs.length - extra,
    extra,
    often: mcqs.filter((m) => m && m.often === true).length,
    words,
    'A/B/C/D/E': spread.join('/'),
    err: r.errors.length,
    warn: r.warnings.length,
  };
});

const cols = Object.keys(rows[0]);
const width = Object.fromEntries(cols.map((c) => [c, Math.max(c.length, ...rows.map((r) => String(r[c]).length))]));
const line = (r) => cols.map((c) => String(r[c]).padEnd(width[c])).join('  ');
console.log(line(Object.fromEntries(cols.map((c) => [c, c]))));
console.log(cols.map((c) => '-'.repeat(width[c])).join('  '));
rows.forEach((r) => console.log(line(r)));
const tot = rows.reduce(
  (a, r) => ({ kp: a.kp + r.kp, core: a.core + r.core, extra: a.extra + r.extra, words: a.words + r.words }),
  { kp: 0, core: 0, extra: 0, words: 0 },
);
console.log(
  `\n${rows.length} topics, ${tot.kp} key points, ${tot.core} core + ${tot.extra} extra MCQs, ${tot.words} words of notes (about ${Math.round(tot.words / 200)} min)`,
);

for (const r of results) {
  if (r.errors.length) {
    console.log(`\nERRORS in ${r.file}:`);
    r.errors.forEach((e) => console.log(`  ✗ ${e}`));
  }
  if (r.warnings.length && !quiet) {
    console.log(`\nWarnings in ${r.file}:`);
    r.warnings.slice(0, 25).forEach((w) => console.log(`  ! ${w}`));
    if (r.warnings.length > 25) console.log(`  … ${r.warnings.length - 25} more`);
  }
}
// Optional "Most asked" data, validated separately.
let metaErrors = 0;
let metaWarnings = 0;
const patternsFile = join(dir, 'meta', 'patterns.json');
if (existsSync(patternsFile)) {
  let data;
  let parseError = '';
  try {
    data = JSON.parse(readFileSync(patternsFile, 'utf8'));
  } catch (err) {
    parseError = err instanceof Error ? err.message : String(err);
  }
  const topicIds = results.map((r) => r.data && r.data.id).filter(Boolean);
  const pr = parseError ? { errors: [`invalid JSON: ${parseError}`], warnings: [] } : validatePatterns(data, topicIds);
  metaErrors = pr.errors.length;
  metaWarnings = pr.warnings.length;
  const n = data && Array.isArray(data.repeats) ? data.repeats.length : 0;
  console.log(`\nmeta/patterns.json: ${n} repeats, ${metaErrors} error(s), ${metaWarnings} warning(s)`);
  pr.errors.forEach((e) => console.log(`  ✗ ${e}`));
  if (!quiet) pr.warnings.slice(0, 25).forEach((w) => console.log(`  ! ${w}`));
} else {
  console.log('\nmeta/patterns.json: not present (the "Most asked" page is hidden)');
}

// Key terms data, validated against the topics (topic ids and note headings).
const glossaryFile = join(dir, 'meta', 'glossary.json');
if (existsSync(glossaryFile)) {
  let data;
  let parseError = '';
  try {
    data = JSON.parse(readFileSync(glossaryFile, 'utf8'));
  } catch (err) {
    parseError = err instanceof Error ? err.message : String(err);
  }
  const topics = results.map((r) => r.data).filter(Boolean);
  const gr = parseError ? { errors: [`invalid JSON: ${parseError}`], warnings: [] } : validateGlossary(data, topics);
  metaErrors += gr.errors.length;
  metaWarnings += gr.warnings.length;
  const n = data && Array.isArray(data.entries) ? data.entries.length : 0;
  console.log(`\nmeta/glossary.json: ${n} terms, ${gr.errors.length} error(s), ${gr.warnings.length} warning(s)`);
  gr.errors.slice(0, 40).forEach((e) => console.log(`  ✗ ${e}`));
  if (!quiet) gr.warnings.slice(0, 25).forEach((w) => console.log(`  ! ${w}`));
} else {
  console.log('\nmeta/glossary.json: not present (Key terms and term cards are hidden)');
}

// Key answers and practice questions for the Most asked themes.
const answersFile = join(dir, 'meta', 'pattern-answers.json');
if (existsSync(answersFile)) {
  let data;
  let parseError = '';
  try {
    data = JSON.parse(readFileSync(answersFile, 'utf8'));
  } catch (err) {
    parseError = err instanceof Error ? err.message : String(err);
  }
  let pat = null;
  try {
    pat = JSON.parse(readFileSync(join(dir, 'meta', 'patterns.json'), 'utf8'));
  } catch {
    /* checked above */
  }
  const topics = results.map((r) => r.data).filter(Boolean);
  const ar = parseError ? { errors: [`invalid JSON: ${parseError}`], warnings: [] } : validatePatternAnswers(data, pat, topics);
  metaErrors += ar.errors.length;
  metaWarnings += ar.warnings.length;
  const n = data && Array.isArray(data.themes) ? data.themes.length : 0;
  console.log(`\nmeta/pattern-answers.json: ${n} themes, ${ar.errors.length} error(s), ${ar.warnings.length} warning(s)`);
  ar.errors.slice(0, 40).forEach((e) => console.log(`  ✗ ${e}`));
  if (!quiet) ar.warnings.slice(0, 25).forEach((w) => console.log(`  ! ${w}`));
}

const allOk = ok && metaErrors === 0;
console.log(`\n${allOk ? 'OK' : 'FAILED'}: ${errorCount + metaErrors} error(s), ${warningCount + metaWarnings} warning(s)`);
process.exit(allOk ? 0 : 1);
