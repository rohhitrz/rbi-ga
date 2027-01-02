import { useEffect, useState, type ReactNode } from 'react';
import { Inline } from './Inline';
import { Md } from './Md';
import type { Part, Row } from '../lib/story';

const cell = (r: Row, i: number) => r.cells[i] ?? '';
/** "a; b; c" as separate points, each starting with a capital. */
const points = (s: string) =>
  s
    .split(/\s*;\s*/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1));

function Figure({ type, title, children }: { type: string; title: string; children: ReactNode }) {
  return (
    <figure className={`fig fig-${type}`}>
      {title && (
        <figcaption>
          <Inline text={title} />
        </figcaption>
      )}
      {children}
    </figure>
  );
}

function Steps({ rows, live = -1 }: { rows: Row[]; live?: number }) {
  return (
    <ol className="fig-steps">
      {rows.map((r, i) => (
        <li key={i} className={live === i ? 'live' : undefined}>
          <span className="fig-name">
            <Inline text={cell(r, 0)} />
          </span>
          {cell(r, 1) && (
            <span className="fig-note">
              <Inline text={cell(r, 1)} />
            </span>
          )}
          {cell(r, 2) && (
            <span className="fig-tag num">
              <Inline text={cell(r, 2)} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Steps that light up one after another on a tap. All of them are readable without it. */
function Play({ title, rows }: { title: string; rows: Row[] }) {
  const [live, setLive] = useState(-1);
  useEffect(() => {
    if (live < 0) return;
    const t = window.setTimeout(() => setLive(live + 1 < rows.length ? live + 1 : -1), 1400);
    return () => window.clearTimeout(t);
  }, [live, rows.length]);
  return (
    <Figure type="play" title={title}>
      <Steps rows={rows} live={live} />
      <button type="button" className="btn fig-btn" onClick={() => setLive(live < 0 ? 0 : -1)}>
        {live < 0 ? 'Chala kar dekhiye' : 'Rokiye'}
      </button>
    </Figure>
  );
}

/** Two buttons, two chains: what happens when something goes up, and when it goes down. */
function Switch({ title, rows }: { title: string; rows: Row[] }) {
  const [on, setOn] = useState(0);
  return (
    <Figure type="switch" title={title}>
      <div className="fig-choices" role="group" aria-label={title || undefined}>
        {rows.map((r, i) => (
          <button key={i} type="button" className={i === on ? 'btn on' : 'btn'} aria-pressed={i === on} onClick={() => setOn(i)}>
            {cell(r, 0)}
          </button>
        ))}
      </div>
      <ol className="fig-steps" key={on} aria-live="polite">
        {points(cell(rows[on], 1)).map((p, i) => (
          <li key={i} style={{ animationDelay: `${i * 0.35}s` }}>
            <span className="fig-name">
              <Inline text={p} />
            </span>
          </li>
        ))}
      </ol>
    </Figure>
  );
}

function Tree({ title, rows }: { title: string; rows: Row[] }) {
  const [root, ...rest] = rows;
  const branches: { row: Row; kids: Row[] }[] = [];
  for (const r of rest) {
    if (r.depth === 2 && branches.length) branches[branches.length - 1].kids.push(r);
    else branches.push({ row: r, kids: [] });
  }
  return (
    <Figure type="tree" title={title}>
      <div className={branches.length <= 4 ? 'tree wide' : 'tree'} style={{ ['--n' as string]: branches.length }}>
        <p className="tree-root">
          <Inline text={cell(root, 0)} />
          {cell(root, 1) && (
            <span className="fig-note">
              <Inline text={cell(root, 1)} />
            </span>
          )}
        </p>
        <ul>
          {branches.map(({ row, kids }, i) => (
            <li key={i}>
              <div className="tree-box">
                <span className="fig-name">
                  <Inline text={cell(row, 0)} />
                </span>
                {cell(row, 1) && (
                  <span className="fig-note">
                    <Inline text={cell(row, 1)} />
                  </span>
                )}
                {kids.length > 0 && (
                  <ul className="tree-kids">
                    {kids.map((k, j) => (
                      <li key={j}>
                        <span className="fig-name">
                          <Inline text={cell(k, 0)} />
                        </span>
                        {cell(k, 1) && (
                          <span className="fig-note">
                            <Inline text={cell(k, 1)} />
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Figure>
  );
}

function Parts({ title, rows }: { title: string; rows: Row[] }) {
  const nums = rows.map((r) => Number(/\d[\d,]*(\.\d+)?/.exec(cell(r, 1))?.[0].replace(/,/g, '') ?? 0));
  const max = Math.max(...nums, 1);
  return (
    <Figure type="parts" title={title}>
      <ul>
        {rows.map((r, i) => (
          <li key={i}>
            <span className="parts-top">
              <span className="fig-name">
                <Inline text={cell(r, 0)} />
              </span>
              <b className="num">{cell(r, 1)}</b>
            </span>
            <span className="parts-bar" aria-hidden="true">
              <span style={{ width: `${Math.max(1.5, (nums[i] / max) * 100)}%` }} />
            </span>
            {cell(r, 2) && (
              <span className="fig-note">
                <Inline text={cell(r, 2)} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </Figure>
  );
}

/** A short name taken apart word by word. A last "- = | ..." line says what it comes to. */
export function Term({ title, rows }: { title: string; rows: Row[] }) {
  const [short, full] = title.split(/\s+=\s+/);
  return (
    <section className="term-box" aria-label={short}>
      <p className="term-name">
        <b>{short}</b> {full && <span>{full}</span>}
      </p>
      <dl>
        {rows
          .filter((r) => cell(r, 0) !== '=')
          .map((r, i) => (
            <div key={i}>
              <dt>{cell(r, 0)}</dt>
              <dd>
                <Inline text={cell(r, 1)} />
              </dd>
            </div>
          ))}
      </dl>
      {rows
        .filter((r) => cell(r, 0) === '=')
        .map((r, i) => (
          <p key={i} className="term-sum">
            <Inline text={cell(r, 1)} />
          </p>
        ))}
    </section>
  );
}

/** One piece of a story: text, a drawing or a box. */
export function StoryPart({ part }: { part: Part }) {
  if (part.kind === 'md') return <Md className="story-text">{part.text}</Md>;
  if (part.kind === 'text') {
    if (part.type === 'ask')
      return (
        <details className="ask">
          <summary>
            <span className="ask-kicker">Pehle khud sochiye</span>
            <span className="ask-q">
              <Inline text={part.title} />
            </span>
          </summary>
          <Md>{part.text}</Md>
        </details>
      );
    return (
      <aside className="trick">
        <p className="trick-title">
          Trick: <Inline text={part.title} />
        </p>
        <Md>{part.text}</Md>
      </aside>
    );
  }
  const { type, title, rows } = part;
  if (!rows.length) return null;
  switch (type) {
    case 'flow':
      return (
        <Figure type="flow" title={title}>
          <Steps rows={rows} />
        </Figure>
      );
    case 'play':
      return <Play title={title} rows={rows} />;
    case 'switch':
      return <Switch title={title} rows={rows} />;
    case 'tree':
      return <Tree title={title} rows={rows} />;
    case 'term':
      return <Term title={title} rows={rows} />;
    case 'parts':
      return <Parts title={title} rows={rows} />;
    case 'time':
      return (
        <Figure type="time" title={title}>
          <ol>
            {rows.map((r, i) => (
              <li key={i}>
                <b className="num">{cell(r, 0)}</b>
                <span>
                  <Inline text={cell(r, 1)} />
                </span>
              </li>
            ))}
          </ol>
        </Figure>
      );
    case 'vs':
      return (
        <Figure type="vs" title={title}>
          <div className="vs-cols">
            {rows.map((r, i) => (
              <div key={i} className="vs-col">
                <p className="fig-name">
                  <Inline text={cell(r, 0)} />
                </p>
                <ul>
                  {points(cell(r, 1)).map((p, j) => (
                    <li key={j}>
                      <Inline text={p} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Figure>
      );
    case 'levels':
      return (
        <Figure type="levels" title={title}>
          <ol>
            {rows.map((r, i) => (
              <li key={i}>
                <b className="num">{cell(r, 1)}</b>
                <span>
                  <span className="fig-name">
                    <Inline text={cell(r, 0)} />
                  </span>
                  {cell(r, 2) && (
                    <span className="fig-note">
                      <Inline text={cell(r, 2)} />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </Figure>
      );
    case 'exam':
      return (
        <section className="exam-box" aria-labelledby="st-exam">
          <h2 id="st-exam">{title || 'Bas itna yaad kar lijiye'}</h2>
          <ol>
            {rows.map((r, i) => (
              <li key={i}>
                <Inline text={r.cells.join(' | ')} />
              </li>
            ))}
          </ol>
        </section>
      );
    case 'recap':
      return (
        <section className="recap" aria-labelledby="st-recap">
          <h2 id="st-recap">{title || 'Ab aap batayiye'}</h2>
          <p className="muted small">Jawab sochiye, phir sawaal par tap kijiye.</p>
          {rows.map((r, i) => (
            <details key={i} className="recap-q">
              <summary>
                <span className="num">{i + 1}.</span>{' '}
                <span>
                  <Inline text={cell(r, 0)} />
                </span>
              </summary>
              <p>
                <Inline text={r.cells.slice(1).join(' | ')} />
              </p>
            </details>
          ))}
        </section>
      );
    case 'forms':
      return (
        <section className="forms-box" aria-labelledby="st-forms">
          <h2 id="st-forms">{title || 'Is kahani ke full form'}</h2>
          <dl>
            {rows.map((r, i) => (
              <div key={i}>
                <dt>{cell(r, 0)}</dt>
                <dd>
                  <b>
                    <Inline text={cell(r, 1)} />
                  </b>
                  {cell(r, 2) && (
                    <span className="fig-note">
                      <Inline text={cell(r, 2)} />
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      );
  }
}
