#!/usr/bin/env node
// Show where each glossary match form would put a term card in the site text.
// Usage: node scripts/glossary-hits.mjs <glossary.json> [entry-id ...]
// Matching rule (same as src/lib/glossary.ts): case-sensitive; a form that starts with a lowercase
// letter also matches with that letter capitalised; an all-caps form also matches with a trailing "s";
// the match must not touch a letter or digit on either side. Text searched: key points and notes
// (questions are never searched).
import { readFileSync, readdirSync } from 'node:fs';

const [file, ...only] = process.argv.slice(2);
if (!file) {
  console.error('Usage: node scripts/glossary-hits.mjs <glossary.json> [id ...]');
  process.exit(1);
}
const entries = JSON.parse(readFileSync(file, 'utf8')).filter((e) => !only.length || only.includes(e.id));
const dir = new URL('../content/', import.meta.url);
const texts = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    const t = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    return { id: t.id, text: [...(t.keyPoints || []), t.notes || ''].join('\n') };
  });

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function formPattern(form) {
  let p = esc(form);
  if (/^[a-z]/.test(form)) p = `[${form[0]}${form[0].toUpperCase()}]` + esc(form.slice(1));
  const plural = /^[A-Z0-9&().\-]+$/.test(form) && /[A-Z]$/.test(form) ? 's?' : '';
  return `(?<![\\p{L}\\p{N}])${p}${plural}(?![\\p{L}\\p{N}])`;
}

for (const e of entries) {
  const forms = e.match || [];
  let total = 0;
  const lines = [];
  for (const form of forms) {
    const re = new RegExp(formPattern(form), 'gu');
    for (const t of texts) {
      for (const m of t.text.matchAll(re)) {
        total++;
        const s = Math.max(0, m.index - 50);
        lines.push(`  [${form}] ${t.id}: …${t.text.slice(s, m.index + m[0].length + 50).replace(/\n/g, ' ')}…`);
      }
    }
  }
  console.log(`${e.id} (${forms.join(' | ') || 'no match forms'}): ${total} hit(s)`);
  lines.slice(0, 40).forEach((l) => console.log(l));
  if (lines.length > 40) console.log(`  … ${lines.length - 40} more`);
}
