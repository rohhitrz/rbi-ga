#!/usr/bin/env node
// Show where glossary terms get a card in the site text: every hit, not only the first use per
// section that the site underlines. Usage: node scripts/glossary-hits.mjs [glossary.json] [entry-id ...]
// (default file: content/meta/glossary.json). Matching follows src/lib/glossary.ts: all match forms
// in one regex, longest form first, skip phrases never match; case-sensitive; a lowercase-initial form
// also matches capitalised; an all-caps form also matches with a trailing "s"; no letter or digit may
// touch either side. Text searched: key points and notes of every topic (questions are never searched).
import { readFileSync, readdirSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args[0] && args[0].endsWith('.json') ? args.shift() : new URL('../content/meta/glossary.json', import.meta.url);
const only = args;
const raw = JSON.parse(readFileSync(file, 'utf8'));
const all = Array.isArray(raw) ? raw : raw.entries || [];
const skip = Array.isArray(raw) ? [] : raw.skip || [];

const dir = new URL('../content/', import.meta.url);
const texts = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    const t = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    return { id: t.id, text: [...(t.keyPoints || []), t.notes || ''].join('\n') };
  });

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function formSource(form) {
  let p = esc(form);
  if (/^[a-z]/.test(form)) p = `[${form[0]}${form[0].toUpperCase()}]${esc(form.slice(1))}`;
  const plural = /^[A-Z0-9&().-]+$/.test(form) && /[A-Z]$/.test(form) ? 's?' : '';
  return p + plural;
}
const forms = [];
for (const e of all) for (const f of e.match || []) forms.push({ form: f, id: e.id });
for (const s of skip) forms.push({ form: s, id: '' });
forms.sort((a, b) => b.form.length - a.form.length);
const re = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${forms.map((f) => `(${formSource(f.form)})`).join('|')})(?![\\p{L}\\p{N}])`,
  'gu',
);

const hits = new Map();
for (const t of texts) {
  for (const m of t.text.matchAll(re)) {
    const g = m.slice(1).findIndex((v) => v !== undefined);
    const f = forms[g];
    if (!f || !f.id) continue;
    const s = Math.max(0, m.index - 50);
    if (!hits.has(f.id)) hits.set(f.id, []);
    hits.get(f.id).push(`  [${f.form}] ${t.id}: …${t.text.slice(s, m.index + m[0].length + 50).replace(/\n/g, ' ')}…`);
  }
}
for (const e of all.filter((x) => !only.length || only.includes(x.id))) {
  const lines = hits.get(e.id) || [];
  console.log(`${e.id} (${(e.match || []).join(' | ') || 'no match forms'}): ${lines.length} hit(s)`);
  lines.slice(0, 40).forEach((l) => console.log(l));
  if (lines.length > 40) console.log(`  … ${lines.length - 40} more`);
}
