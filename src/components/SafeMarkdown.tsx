import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize, {defaultSchema} from 'rehype-sanitize';
import {markdownHeadings, remarkSectionIds} from '@/lib/markdown';

export function SafeMarkdown({text, contentsLabel}: {text: string; contentsLabel: string}) {
  const headings = markdownHeadings(text);
  return <div className="public-markdown">
    {headings.length > 0 && <nav className="document-toc" aria-label={contentsLabel}>
      <h2>{contentsLabel}</h2>
      <ul>{headings.map(({id, text: heading}) => <li key={id}><a href={`#${id}`}>{heading}</a></li>)}</ul>
    </nav>}
    <ReactMarkdown skipHtml components={{img: () => null}} remarkPlugins={[remarkGfm, remarkSectionIds]}
      rehypePlugins={[[rehypeSanitize, {...defaultSchema, clobberPrefix: ''}]]}>{text}</ReactMarkdown>
  </div>;
}
