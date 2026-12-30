import { Children, isValidElement, memo, useMemo, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { extractHeadings, softBreaks } from '../lib/text';
import { rehypeTerms, TermLink } from './Terms';

interface Props {
  children: string;
  /** Turn single newlines into line breaks (question/explanation text). */
  breaks?: boolean;
  className?: string;
  /** Give ## / ### headings ids (for a table of contents). */
  anchors?: boolean;
  /** Mark glossary terms (first use per section) with tap cards. Never for questions. */
  terms?: boolean;
}

const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?';
const DATE_LEAD = new RegExp(`^(${MONTH} \\d{1,2}(?:[–-]\\d{1,2})?, \\d{4}|\\d{1,2} ${MONTH} \\d{4})(\\s*:)?(?=\\s)`);

/** News lines start with a date ("Dec 5, 2026: ..."): show that date in muted text. */
export function withDateLead(children: ReactNode): ReactNode {
  const arr = Children.toArray(children);
  const first = arr[0];
  // "**Dec 5, 2026**: ..." -> the bold date is shown muted instead.
  if (isValidElement<{ children?: ReactNode }>(first) && first.type === 'strong' && typeof first.props.children === 'string') {
    const text = first.props.children;
    const dm = DATE_LEAD.exec(text + ' ');
    if (dm && dm[0].length >= text.trim().length) {
      return [
        <span key="date" className="date-lead">
          {text}
        </span>,
        ...arr.slice(1),
      ];
    }
    return children;
  }
  if (typeof first !== 'string') return children;
  const m = DATE_LEAD.exec(first);
  if (!m) return children;
  return [
    <span key="date" className="date-lead">
      {m[0]}
    </span>,
    first.slice(m[0].length),
    ...arr.slice(1),
  ];
}

type HeadingProps = { node?: { position?: { start: { line: number } } }; children?: ReactNode };

function MdImpl({ children, breaks, className, anchors, terms }: Props) {
  const source = breaks ? softBreaks(children) : children;
  const components = useMemo<Components>(() => {
    const byLine = new Map<number, string>();
    if (anchors) extractHeadings(source).forEach((h) => byLine.set(h.line, h.slug));
    const heading = (Tag: 'h2' | 'h3' | 'h4') =>
      function H({ node, children: c }: HeadingProps) {
        const id = node?.position ? byLine.get(node.position.start.line) : undefined;
        return <Tag id={id ? `h-${id}` : undefined}>{c}</Tag>;
      };
    return {
      table: ({ children: c }) => (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table (scrolls sideways)">
          <table>{c}</table>
        </div>
      ),
      a: ({ href, children: c }) => {
        const external = !!href && /^https?:\/\//.test(href);
        return external ? (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {c}
          </a>
        ) : (
          <a href={href}>{c}</a>
        );
      },
      h1: heading('h2'),
      h2: heading('h2'),
      h3: heading('h3'),
      h4: heading('h4'),
      img: ({ alt }) => <span>{alt}</span>,
      li: ({ children: c }) => <li>{withDateLead(c)}</li>,
      p: ({ children: c }) => <p>{withDateLead(c)}</p>,
      gterm: ({ children: c, ...rest }: { children?: ReactNode; 'data-term'?: string }) => (
        <TermLink id={rest['data-term'] ?? ''}>{c}</TermLink>
      ),
    } as Components;
  }, [source, anchors]);

  return (
    <div className={className ? `md ${className}` : 'md'}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={terms ? [rehypeTerms] : undefined} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}

export const Md = memo(MdImpl);
