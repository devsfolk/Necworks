import {unified, type Plugin} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type {Nodes, Root} from 'mdast';

function textOf(node: Nodes): string {
  if ('value' in node && typeof node.value === 'string') return node.value;
  if (node.type === 'image') return node.alt ?? '';
  return 'children' in node ? node.children.map(textOf).join('') : '';
}

function sections(root: Root, assign: boolean) {
  const counts = new Map<string, number>();
  const headings: Array<{id: string; text: string}> = [];
  function visit(node: Nodes) {
    if (node.type === 'heading' && node.depth === 2) {
      const text = textOf(node);
      const base = 'section-' + (text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'heading');
      const count = (counts.get(base) ?? 0) + 1;
      counts.set(base, count);
      const id = count === 1 ? base : `${base}-${count}`;
      headings.push({id, text});
      if (assign) node.data = {...node.data, hProperties: {...node.data?.hProperties, id}};
    }
    if ('children' in node) node.children.forEach(visit);
  }
  visit(root);
  return headings;
}

export function markdownHeadings(markdown: string) {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown);
  return sections(tree, false);
}

export const remarkSectionIds: Plugin<[], Root> = () => (tree) => { sections(tree, true); };
