// Shared content validation, used by scripts/validate.mjs and the unit tests.
// Plain JS so it runs in Node without a build step.

export const GROUPS = ['RBI & Banking', 'Economy & Finance', 'Current Affairs', 'Static GK'];

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate one topic object.
 * @param {unknown} t parsed JSON
 * @param {string} [fileName] e.g. "payments.json"
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function validateTopic(t, fileName = '') {
  const errors = [];
  const warnings = [];
  if (!t || typeof t !== 'object' || Array.isArray(t)) {
    return { errors: ['file is not a JSON object'], warnings };
  }
  for (const f of ['id', 'title', 'group', 'asOf', 'blurb', 'notes']) {
    if (!isStr(t[f])) errors.push(`missing or empty "${f}"`);
  }
  if (isStr(t.id) && fileName && fileName.replace(/\.json$/, '') !== t.id) {
    warnings.push(`id "${t.id}" does not match file name "${fileName}"`);
  }
  if (isStr(t.group) && !GROUPS.includes(t.group)) {
    warnings.push(`group "${t.group}" is not one of: ${GROUPS.join(' | ')}`);
  }
  if (isStr(t.asOf) && !DATE_RE.test(t.asOf)) errors.push(`asOf "${t.asOf}" is not YYYY-MM-DD`);

  if (!Array.isArray(t.keyPoints) || t.keyPoints.length === 0) {
    errors.push('keyPoints must be a non-empty array');
  } else {
    t.keyPoints.forEach((k, i) => {
      if (!isStr(k)) errors.push(`keyPoints[${i}] is empty or not a string`);
    });
  }

  if (!Array.isArray(t.mcqs)) {
    errors.push('mcqs must be an array');
  } else {
    if (t.mcqs.length === 0) warnings.push('no MCQs');
    else if (t.mcqs.length && t.mcqs.every((m) => m && m.level === undefined)) {
      warnings.push('no MCQ has a "level"; all count as core (must-do)');
    } else if (t.mcqs.length && !t.mcqs.some((m) => m && m.level !== 'extra')) {
      warnings.push('every MCQ is "extra"; the topic has no must-do questions');
    }
    t.mcqs.forEach((m, i) => {
      const where = `mcqs[${i}]${m && isStr(m.id) ? ` (${m.id})` : ''}`;
      if (!m || typeof m !== 'object') {
        errors.push(`${where} is not an object`);
        return;
      }
      if (!isStr(m.id)) errors.push(`${where}: missing id`);
      if (!isStr(m.q)) errors.push(`${where}: missing question "q"`);
      if (!Array.isArray(m.options) || m.options.length !== 5) {
        errors.push(`${where}: must have exactly 5 options`);
      } else {
        m.options.forEach((o, j) => {
          if (!isStr(o)) errors.push(`${where}: option ${j} is empty`);
        });
        const norm = m.options.map((o) => String(o).trim().toLowerCase());
        if (new Set(norm).size !== norm.length) errors.push(`${where}: duplicate options`);
      }
      if (!Number.isInteger(m.answer) || m.answer < 0 || m.answer > 4) {
        errors.push(`${where}: answer must be an integer 0..4`);
      }
      if (!isStr(m.explain)) errors.push(`${where}: empty "explain"`);
      if (m.src !== undefined && m.src !== '' && !/^https?:\/\//.test(String(m.src))) {
        warnings.push(`${where}: src is not an http(s) URL`);
      }
      if (m.level !== undefined && m.level !== 'core' && m.level !== 'extra') {
        errors.push(`${where}: level must be "core" or "extra"`);
      }
      if (m.often !== undefined && typeof m.often !== 'boolean') errors.push(`${where}: often must be true or false`);
      if (!isStr(m.src)) warnings.push(`${where}: no src`);
      if (!isStr(m.tag)) warnings.push(`${where}: no tag`);
    });
  }

  if (t.sources !== undefined) {
    if (!Array.isArray(t.sources)) errors.push('sources must be an array');
    else
      t.sources.forEach((s, i) => {
        if (!s || !isStr(s.title) || !isStr(s.url)) errors.push(`sources[${i}] needs title and url`);
        else if (!/^https?:\/\//.test(s.url)) warnings.push(`sources[${i}] url is not http(s)`);
      });
  } else {
    warnings.push('no sources array');
  }
  return { errors, warnings };
}

/**
 * Validate many files together (adds cross-file checks: unique topic ids and MCQ ids).
 * @param {{ file: string, data?: unknown, parseError?: string }[]} entries
 */
export function validateAll(entries) {
  const results = [];
  const mcqSeen = new Map();
  const topicSeen = new Map();
  for (const e of entries) {
    if (e.parseError) {
      results.push({ file: e.file, data: null, errors: [`invalid JSON: ${e.parseError}`], warnings: [] });
      continue;
    }
    const r = validateTopic(e.data, e.file);
    const d = /** @type {any} */ (e.data);
    if (d && isStr(d.id)) {
      if (topicSeen.has(d.id)) r.errors.push(`topic id "${d.id}" also used in ${topicSeen.get(d.id)}`);
      else topicSeen.set(d.id, e.file);
    }
    if (d && Array.isArray(d.mcqs)) {
      for (const m of d.mcqs) {
        if (!m || !isStr(m.id)) continue;
        if (mcqSeen.has(m.id)) r.errors.push(`duplicate MCQ id "${m.id}" (also in ${mcqSeen.get(m.id)})`);
        else mcqSeen.set(m.id, e.file);
      }
    }
    results.push({ file: e.file, data: e.data, ...r });
  }
  const errorCount = results.reduce((n, r) => n + r.errors.length, 0);
  const warningCount = results.reduce((n, r) => n + r.warnings.length, 0);
  return { results, errorCount, warningCount, ok: errorCount === 0 };
}

export const REPEAT_KINDS = ['static', 'update'];

/**
 * Validate content/meta/patterns.json ("Most asked" page).
 * @param {unknown} p parsed JSON
 * @param {string[]} [topicIds] known topic ids, to check each repeat's topic
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function validatePatterns(p, topicIds = []) {
  const errors = [];
  const warnings = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) {
    return { errors: ['patterns.json is not a JSON object'], warnings };
  }
  if (!isStr(p.asOf)) warnings.push('missing "asOf"');
  else if (!DATE_RE.test(p.asOf)) errors.push(`asOf "${p.asOf}" is not YYYY-MM-DD`);
  if (p.intro !== undefined && typeof p.intro !== 'string') errors.push('"intro" must be a string');
  if (p.notes !== undefined && typeof p.notes !== 'string') errors.push('"notes" must be a string (markdown)');
  if (!isStr(p.intro)) warnings.push('empty "intro"');
  if (!Array.isArray(p.repeats)) {
    errors.push('"repeats" must be an array');
  } else {
    if (p.repeats.length === 0) warnings.push('no repeats');
    const ranks = new Map();
    p.repeats.forEach((r, i) => {
      const where = `repeats[${i}]${r && isStr(r.theme) ? ` (${r.theme})` : ''}`;
      if (!r || typeof r !== 'object' || Array.isArray(r)) {
        errors.push(`${where} is not an object`);
        return;
      }
      if (!isStr(r.theme)) errors.push(`${where}: missing "theme"`);
      if (!isStr(r.detail)) warnings.push(`${where}: empty "detail"`);
      if (!REPEAT_KINDS.includes(r.kind)) errors.push(`${where}: kind must be "static" or "update"`);
      if (!isStr(r.topic)) errors.push(`${where}: missing "topic"`);
      else if (topicIds.length && !topicIds.includes(r.topic)) warnings.push(`${where}: topic "${r.topic}" is not a known topic id`);
      if (!(isStr(r.seen) || typeof r.seen === 'number')) warnings.push(`${where}: empty "seen"`);
      if (typeof r.rank !== 'number' || !Number.isFinite(r.rank)) errors.push(`${where}: rank must be a number`);
      else if (ranks.has(r.rank)) warnings.push(`${where}: rank ${r.rank} also used by repeats[${ranks.get(r.rank)}]`);
      else ranks.set(r.rank, i);
    });
  }
  if (p.sources !== undefined) {
    if (!Array.isArray(p.sources)) errors.push('"sources" must be an array');
    else
      p.sources.forEach((s, i) => {
        if (!s || !isStr(s.title) || !isStr(s.url)) errors.push(`sources[${i}] needs title and url`);
        else if (!/^https?:\/\//.test(s.url)) warnings.push(`sources[${i}] url is not http(s)`);
      });
  }
  return { errors, warnings };
}

/** GitHub-style heading slugs, as src/lib/text.ts makes them (with -1, -2 for repeats). */
export function headingSlugs(md) {
  const out = [];
  const used = new Map();
  let inFence = false;
  for (const line of String(md || '').replace(/\r\n/g, '\n').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[2]
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim();
    const base =
      text
        .toLowerCase()
        .replace(/[*_`~]/g, '')
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-') || 'section';
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    out.push(n ? `${base}-${n}` : base);
  }
  return out;
}

/**
 * Check content/meta/glossary.json. `topics` = parsed topic files (for topic and heading targets).
 * A broken glossary would hide the Key terms page and every term card without any error.
 */
export function validateGlossary(g, topics = []) {
  const errors = [];
  const warnings = [];
  if (!g || typeof g !== 'object' || Array.isArray(g)) {
    errors.push('top level must be an object { asOf, skip, entries }');
    return { errors, warnings };
  }
  if (!Array.isArray(g.entries) || g.entries.length === 0) errors.push('"entries" must be a non-empty array');
  if (g.skip !== undefined && !Array.isArray(g.skip)) errors.push('"skip" must be an array');
  const slugs = new Map(topics.filter((t) => t && t.id).map((t) => [t.id, new Set(headingSlugs(t.notes))]));
  const ids = new Set();
  const forms = new Map();
  for (const [i, e] of (Array.isArray(g.entries) ? g.entries : []).entries()) {
    const at = `entries[${i}]${e && e.id ? ` (${e.id})` : ''}`;
    if (!e || typeof e !== 'object') {
      errors.push(`${at}: not an object`);
      continue;
    }
    for (const k of ['id', 'term', 'meaning', 'topic']) {
      if (typeof e[k] !== 'string' || !e[k].trim()) errors.push(`${at}: missing "${k}"`);
    }
    if (e.id) {
      if (ids.has(e.id)) errors.push(`${at}: duplicate id`);
      ids.add(e.id);
    }
    if (!Array.isArray(e.match)) errors.push(`${at}: "match" must be an array`);
    else
      for (const f of e.match) {
        if (typeof f !== 'string' || !f.trim()) errors.push(`${at}: empty match form`);
        else if (forms.has(f)) errors.push(`${at}: match form "${f}" also in ${forms.get(f)}`);
        else forms.set(f, e.id);
      }
    if (e.src != null && !/^https:\/\//.test(e.src)) errors.push(`${at}: "src" must start with https://`);
    if (slugs.size && e.topic) {
      const s = slugs.get(e.topic);
      if (!s) errors.push(`${at}: unknown topic "${e.topic}"`);
      else if (e.heading && !s.has(e.heading)) errors.push(`${at}: no heading "${e.heading}" in ${e.topic}`);
    }
    if (typeof e.meaning === 'string' && e.meaning.split(/\s+/).length > 55) warnings.push(`${at}: meaning over 55 words`);
  }
  return { errors, warnings };
}

/**
 * Check content/meta/pattern-answers.json against the themes (patterns) and the site's question ids.
 */
export function validatePatternAnswers(a, patterns, topics = []) {
  const errors = [];
  const warnings = [];
  if (!a || typeof a !== 'object' || !Array.isArray(a.themes)) {
    errors.push('top level must be an object { asOf, themes: [] }');
    return { errors, warnings };
  }
  const themes = new Set((patterns?.repeats ?? []).map((r) => r.theme));
  const ids = new Set(topics.flatMap((t) => (t.mcqs ?? []).map((m) => m.id)));
  const seenThemes = new Set();
  const newIds = new Set();
  for (const [i, t] of a.themes.entries()) {
    const at = `themes[${i}]${t && t.rank ? ` (rank ${t.rank})` : ''}`;
    if (!t || typeof t.theme !== 'string') {
      errors.push(`${at}: missing "theme"`);
      continue;
    }
    if (themes.size && !themes.has(t.theme)) errors.push(`${at}: theme "${t.theme}" is not in patterns.json`);
    if (seenThemes.has(t.theme)) errors.push(`${at}: theme listed twice`);
    seenThemes.add(t.theme);
    const facts = Array.isArray(t.facts) ? t.facts : [];
    if (!facts.length) warnings.push(`${at}: no key answers`);
    for (const [j, f] of facts.entries()) {
      if (!f || typeof f.text !== 'string' || !f.text.trim()) errors.push(`${at}: facts[${j}] has no text`);
      else if (/[\u2013\u2014]/.test(f.text)) errors.push(`${at}: facts[${j}] has an en or em dash`);
      if (f && f.src != null && !/^https:\/\//.test(f.src)) errors.push(`${at}: facts[${j}].src must start with https://`);
    }
    for (const id of Array.isArray(t.mcqs) ? t.mcqs : []) {
      if (ids.size && !ids.has(id)) errors.push(`${at}: question id "${id}" does not exist`);
    }
    for (const [j, q] of (Array.isArray(t.newMcqs) ? t.newMcqs : []).entries()) {
      const qa = `${at}: newMcqs[${j}]${q && q.id ? ` (${q.id})` : ''}`;
      if (!q || typeof q.id !== 'string' || !q.id) {
        errors.push(`${qa}: missing id`);
        continue;
      }
      if (ids.has(q.id) || newIds.has(q.id)) errors.push(`${qa}: duplicate id`);
      newIds.add(q.id);
      if (typeof q.q !== 'string' || !q.q.trim()) errors.push(`${qa}: missing question`);
      if (!Array.isArray(q.options) || q.options.length !== 5) errors.push(`${qa}: needs 5 options`);
      else if (new Set(q.options.map((o) => String(o).trim().toLowerCase())).size !== q.options.length)
        errors.push(`${qa}: repeated option`);
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options?.length ?? 0)) errors.push(`${qa}: bad answer index`);
      if (typeof q.explain !== 'string' || !q.explain.trim()) errors.push(`${qa}: missing explanation`);
      if (!q.src || !/^https:\/\//.test(q.src)) errors.push(`${qa}: src must start with https://`);
    }
  }
  for (const th of themes) if (!seenThemes.has(th)) warnings.push(`theme "${th}" has no answers yet`);
  return { errors, warnings };
}
