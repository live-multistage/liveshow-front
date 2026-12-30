import { useMemo } from 'react';
import Link from 'next/link';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { legalHeadings } from '../utils/legal-outline';
import styles from './LegalMarkdown.module.scss';

const LABEL = /^([^:]{3,75}:)(\s+[\s\S]*)$/;

/** "Nota fiscal: nome, e-mail…" reads as label + text. Not a character of the document changes. */
function Paragraph({ children }: { children?: React.ReactNode }) {
  const [first, ...rest] = Array.isArray(children) ? children : [children];
  const match = typeof first === 'string' ? LABEL.exec(first) : null;
  if (!match || (!match[2].trim() && !rest.length)) return <p>{children}</p>;

  return (
    <p className={styles.entry}>
      <strong>{match[1]}</strong>
      <span>
        {match[2]}
        {rest}
      </span>
    </p>
  );
}

const baseComponents: Components = {
  a: ({ href = '', children }) =>
    href.startsWith('/') && !href.startsWith('//') ? (
      <Link href={href} className={styles.link}>
        {children}
      </Link>
    ) : (
      <a href={href} className={styles.link} rel="noopener noreferrer" target="_blank">
        {children}
      </a>
    ),
  p: ({ children }) => <Paragraph>{children}</Paragraph>,
};

// Admin-authored markdown. skipHtml drops raw HTML; react-markdown's default
// urlTransform already strips javascript:/data: hrefs.
export function LegalMarkdown({ source }: { source: string }) {
  const components = useMemo<Components>(() => {
    const ids = new Map(legalHeadings(source).map((heading) => [heading.line, heading.id]));
    return {
      ...baseComponents,
      h2: ({ node, children }) => <h2 id={ids.get(node?.position?.start.line ?? 0)}>{children}</h2>,
    };
  }, [source]);

  return (
    <div className={styles.markdown}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
