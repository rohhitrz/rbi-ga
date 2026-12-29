import { Fragment, useState, type ReactNode } from 'react';

const TOKEN = /(\*\*[^*\n]+?\*\*|`[^`\n]+`|\*[^*\s][^*\n]*?\*)/g;

/** A bold term hidden behind a blank until tapped (key-point self-test). */
function Cloze({ text }: { text: string }) {
  const [shown, setShown] = useState(false);
  if (shown) return <strong className="cloze-shown">{text}</strong>;
  const width = Math.min(Math.max(text.length, 3), 18);
  return (
    <button
      type="button"
      className="cloze"
      style={{ width: `${width * 0.62 + 1}em` }}
      onClick={() => setShown(true)}
      aria-label="Hidden term. Tap to show."
    />
  );
}

/** Lightweight inline markdown: **bold**, *italic*, `code`. Used for key points and options. */
export function Inline({ text, cloze }: { text: string; cloze?: boolean }) {
  const parts = text.split(TOKEN);
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        let node: ReactNode = p;
        if (p.startsWith('**') && p.endsWith('**') && p.length > 4)
          node = cloze ? <Cloze text={p.slice(2, -2)} /> : <strong>{p.slice(2, -2)}</strong>;
        else if (p.startsWith('`') && p.endsWith('`') && p.length > 2) node = <code>{p.slice(1, -1)}</code>;
        else if (p.startsWith('*') && p.endsWith('*') && p.length > 2) node = <em>{p.slice(1, -1)}</em>;
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </>
  );
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Plain text with search terms wrapped in <mark>. */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const t = terms.filter(Boolean);
  if (!t.length) return <>{text}</>;
  const re = new RegExp(`(${t.map(escapeRe).join('|')})`, 'gi');
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <mark key={i}>{p}</mark> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}
