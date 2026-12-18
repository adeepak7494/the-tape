import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { ChartFigure } from './chart';
import type { Chart } from '@/lib/types';

marked.use({ gfm: true });

export function renderMarkdown(source: string): string {
  const raw = marked.parse(source, { async: false }) as string;
  return sanitizeHtml(raw, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'span']),
    allowedAttributes: {
      a: ['href', 'name', 'target', 'rel'],
      img: ['src', 'alt', 'title'],
      th: ['align'],
      td: ['align'],
    },
  });
}

type Block = { type: 'md'; text: string } | { type: 'chart'; id: string };

export function splitBlocks(markdown: string): Block[] {
  const pattern = /\{\{chart:([a-z0-9-]+)\}\}/g;
  const blocks: Block[] = [];
  let last = 0;
  for (const match of markdown.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) blocks.push({ type: 'md', text: markdown.slice(last, index) });
    blocks.push({ type: 'chart', id: match[1] });
    last = index + match[0].length;
  }
  if (last < markdown.length) blocks.push({ type: 'md', text: markdown.slice(last) });
  return blocks.filter((block) => block.type === 'chart' || block.text.trim());
}

export function MarkdownBody({ markdown, charts, fade = false }: { markdown: string; charts: Chart[]; fade?: boolean }) {
  const byId = new Map(charts.map((chart) => [chart.id, chart]));
  return (
    <div className={fade ? 'body fade' : 'body'}>
      {splitBlocks(markdown).map((block, index) =>
        block.type === 'md' ? (
          <div key={index} dangerouslySetInnerHTML={{ __html: renderMarkdown(block.text) }} />
        ) : byId.get(block.id) ? (
          <ChartFigure key={block.id} chart={byId.get(block.id)!} />
        ) : (
          <p key={block.id} className="meta">Chart not found: {block.id}.</p>
        ),
      )}
    </div>
  );
}
