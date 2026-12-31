'use client';

import { ChartFigure } from '@/components/chart';
import type { Chart } from '@/lib/types';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $applyNodeReplacement,
  $getNodeByKey,
  DecoratorNode,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from 'lexical';
import { createContext, useContext, type JSX } from 'react';

export const ChartsContext = createContext<Chart[]>([]);

export type SerializedPaywallNode = Spread<{ type: 'paywall' }, SerializedLexicalNode>;

export class PaywallNode extends DecoratorNode<JSX.Element> {
  static getType(): string {
    return 'paywall';
  }

  static clone(node: PaywallNode): PaywallNode {
    return new PaywallNode(node.__key);
  }

  static importJSON(_serialized: SerializedPaywallNode): PaywallNode {
    return $createPaywallNode();
  }

  exportJSON(): SerializedPaywallNode {
    return { ...super.exportJSON(), type: 'paywall' };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const element = document.createElement('div');
    return element;
  }

  updateDOM(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): JSX.Element {
    return (
      <div className="paybreak">
        <span>Paywall break</span>
        <BlockControls nodeKey={this.__key} name="paywall break" />
      </div>
    );
  }

  isInline(): false {
    return false;
  }

  isIsolated(): true {
    return true;
  }
}

export function $createPaywallNode(): PaywallNode {
  return $applyNodeReplacement(new PaywallNode());
}

export function $isPaywallNode(node: LexicalNode | null | undefined): node is PaywallNode {
  return node instanceof PaywallNode;
}

export type SerializedChartNode = Spread<{ chartId: string; type: 'chart' }, SerializedLexicalNode>;

export class ChartNode extends DecoratorNode<JSX.Element> {
  __chartId: string;

  static getType(): string {
    return 'chart';
  }

  static clone(node: ChartNode): ChartNode {
    return new ChartNode(node.__chartId, node.__key);
  }

  static importJSON(serialized: SerializedChartNode): ChartNode {
    return $createChartNode(serialized.chartId);
  }

  constructor(chartId: string, key?: NodeKey) {
    super(key);
    this.__chartId = chartId;
  }

  exportJSON(): SerializedChartNode {
    return { ...super.exportJSON(), type: 'chart', chartId: this.__chartId };
  }

  createDOM(_config: EditorConfig): HTMLElement {
    return document.createElement('div');
  }

  updateDOM(): false {
    return false;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): JSX.Element {
    return (
      <div className="chart-block">
        <BlockControls nodeKey={this.__key} name="chart" />
        <ChartBlock id={this.__chartId} />
      </div>
    );
  }

  isInline(): false {
    return false;
  }

  isIsolated(): true {
    return true;
  }
}

// Decorator blocks can't be dragged or selected like text, so they carry their own buttons.
function BlockControls({ nodeKey, name }: { nodeKey: NodeKey; name: string }) {
  const [editor] = useLexicalComposerContext();
  const change = (apply: (node: LexicalNode) => void) => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node) apply(node);
    });
  };
  return (
    <span className="block-controls">
      <button type="button" aria-label={`Move ${name} up`} onClick={() => change((node) => node.getPreviousSibling()?.insertBefore(node))}>↑ Up</button>
      <button type="button" aria-label={`Move ${name} down`} onClick={() => change((node) => node.getNextSibling()?.insertAfter(node))}>↓ Down</button>
      <button type="button" aria-label={`Remove ${name}`} onClick={() => change((node) => node.remove())}>Remove</button>
    </span>
  );
}

function ChartBlock({ id }: { id: string }) {
  const charts = useContext(ChartsContext);
  const chart = charts.find((item) => item.id === id);
  if (!chart) return <p className="meta">Chart not found: {id}.</p>;
  return <ChartFigure chart={chart} />;
}

export function $createChartNode(chartId: string): ChartNode {
  return $applyNodeReplacement(new ChartNode(chartId));
}

export function $isChartNode(node: LexicalNode | null | undefined): node is ChartNode {
  return node instanceof ChartNode;
}
