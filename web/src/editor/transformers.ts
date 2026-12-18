import { CodeNode } from '@lexical/code';
import { LinkNode } from '@lexical/link';
import { ListItemNode, ListNode } from '@lexical/list';
import { $convertFromMarkdownString, $convertToMarkdownString, TRANSFORMERS, type ElementTransformer, type Transformer } from '@lexical/markdown';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { $createChartNode, $createPaywallNode, $isChartNode, $isPaywallNode, ChartNode, PaywallNode } from './nodes';

const PAYWALL: ElementTransformer = {
  dependencies: [PaywallNode],
  export: (node) => ($isPaywallNode(node) ? '<!--more-->' : null),
  regExp: /^<!--more-->\s?$/,
  replace: (parentNode) => {
    parentNode.replace($createPaywallNode());
  },
  triggerOnEnter: true,
  type: 'element',
};

const CHART: ElementTransformer = {
  dependencies: [ChartNode],
  export: (node) => ($isChartNode(node) ? `{{chart:${node.__chartId}}}` : null),
  regExp: /^\{\{chart:([a-z0-9-]+)\}\}\s?$/,
  replace: (parentNode, _children, match) => {
    const id = match[1];
    if (!id) return false;
    parentNode.replace($createChartNode(id));
  },
  triggerOnEnter: true,
  type: 'element',
};

export const TAPE_TRANSFORMERS: Transformer[] = [PAYWALL, CHART, ...TRANSFORMERS];

export const TAPE_NODES = [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode, CodeNode, PaywallNode, ChartNode];

export function markdownFromEditor(): string {
  return $convertToMarkdownString(TAPE_TRANSFORMERS).replace(/\s+$/, '');
}

export function loadMarkdown(markdown: string) {
  $convertFromMarkdownString(markdown, TAPE_TRANSFORMERS);
}
