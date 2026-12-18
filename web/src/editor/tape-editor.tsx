'use client';

import { postJson } from '@/lib/http';
import { slugify } from '@/lib/format';
import type { Chart } from '@/lib/types';
import { $convertFromMarkdownString, $convertToMarkdownString } from '@lexical/markdown';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { MarkdownShortcutPlugin } from '@lexical/react/LexicalMarkdownShortcutPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { $getRoot, $getSelection, $isRangeSelection, $nodesOfType, type LexicalEditor } from 'lexical';
import { useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { $createChartNode, $createPaywallNode, ChartsContext, ChartNode, PaywallNode } from './nodes';
import { TAPE_NODES, TAPE_TRANSFORMERS } from './transformers';

export function TapeEditor({
  markdown,
  charts,
  onMarkdown,
  onChart,
}: {
  markdown: string;
  charts: Chart[];
  onMarkdown: (markdown: string) => void;
  onChart: (chart: Chart) => void;
}) {
  const initial = useRef(markdown);
  const config = useMemo(() => ({
    namespace: 'Tape',
    nodes: TAPE_NODES,
    onError(error: Error) {
      console.error(error);
    },
  }), []);

  return (
    <ChartsContext.Provider value={charts}>
      <LexicalComposer initialConfig={config}>
        <Tools charts={charts} onChart={onChart} />
        <div className="editor-surface">
          <RichTextPlugin
            contentEditable={<ContentEditable className="lexical-editor" />}
            placeholder={<div className="lexical-placeholder">Write the post…</div>}
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>
        <HistoryPlugin />
        <ListPlugin />
        <LinkPlugin />
        <MarkdownShortcutPlugin transformers={TAPE_TRANSFORMERS} />
        <LoadPlugin markdown={initial.current} />
        <OnChangePlugin onChange={(state) => {
          state.read(() => {
            onMarkdown($convertToMarkdownString(TAPE_TRANSFORMERS).replace(/\s+$/, ''));
          });
        }} />
      </LexicalComposer>
    </ChartsContext.Provider>
  );
}

function LoadPlugin({ markdown }: { markdown: string }) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    editor.update(() => {
      $convertFromMarkdownString(markdown, TAPE_TRANSFORMERS);
    });
  }, [editor, markdown]);
  return null;
}

function Tools({ charts, onChart }: { charts: Chart[]; onChart: (chart: Chart) => void }) {
  const [editor] = useLexicalComposerContext();
  const [hasPaywall, setHasPaywall] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => editor.registerUpdateListener(({ editorState }) => {
    editorState.read(() => setHasPaywall($nodesOfType(PaywallNode).length > 0));
  }), [editor]);

  return (
    <div className="toolrow">
      <button className="btn ghost" type="button" disabled={hasPaywall} onClick={() => insertPaywall(editor)}>
        {hasPaywall ? 'Paywall break added' : 'Insert paywall break'}
      </button>
      <select aria-label="Insert chart" defaultValue="" onChange={(event) => {
        const id = event.target.value;
        event.target.value = '';
        if (id) insertChart(editor, id);
      }}>
        <option value="">Insert chart</option>
        {charts.map((chart) => <option key={chart.id} value={chart.id}>{chart.title}</option>)}
      </select>
      <button className="btn ghost" type="button" onClick={() => dialog.current?.showModal()}>New chart from CSV</button>
      {mounted ? createPortal(<ChartDialog dialog={dialog} onChart={(chart) => { onChart(chart); insertChart(editor, chart.id); }} />, document.body) : null}
    </div>
  );
}

function insertPaywall(editor: LexicalEditor) {
  editor.update(() => {
    if ($nodesOfType(PaywallNode).length > 0) return;
    insertBlock($createPaywallNode());
  });
}

function insertChart(editor: LexicalEditor, id: string) {
  editor.update(() => insertBlock($createChartNode(id)));
}

function insertBlock(node: PaywallNode | ChartNode) {
  const selection = $getSelection();
  if ($isRangeSelection(selection)) {
    selection.insertNodes([node]);
    return;
  }
  $getRoot().append(node);
}

function ChartDialog({ dialog, onChart }: { dialog: RefObject<HTMLDialogElement | null>; onChart: (chart: Chart) => void }) {
  const [error, setError] = useState('');
  const [idTouched, setIdTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const isSample = data.get('isSample') === 'on';
    const source = String(data.get('source') ?? '');
    if (!isSample && !source.trim()) {
      setError('Real data needs a source.');
      return;
    }
    setBusy(true);
    const result = await postJson('/backend/editor/charts/csv', {
      id: String(data.get('id') ?? ''),
      title: String(data.get('title') ?? ''),
      subtitle: String(data.get('subtitle') ?? ''),
      xLabel: String(data.get('xLabel') ?? ''),
      yLabel: String(data.get('yLabel') ?? ''),
      isSample,
      source,
      csv: String(data.get('csv') ?? ''),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChart(result.body as unknown as Chart);
    event.currentTarget.reset();
    setIdTouched(false);
    dialog.current?.close();
  }

  return (
    <dialog className="chart-dialog editor-grid" ref={dialog}>
      <form onSubmit={onSubmit}>
        <h2 style={{ fontSize: 28, marginBottom: 12 }}>New chart</h2>
        <label htmlFor="chart-title">Title</label>
        <input id="chart-title" name="title" required onChange={(event) => {
          if (idTouched) return;
          const id = event.currentTarget.form?.elements.namedItem('id');
          if (id instanceof HTMLInputElement) id.value = slugify(event.target.value);
        }} />
        <label htmlFor="chart-id">Id</label>
        <input id="chart-id" name="id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={() => setIdTouched(true)} />
        <label htmlFor="chart-sub">Subtitle</label>
        <input id="chart-sub" name="subtitle" />
        <label htmlFor="chart-x">X label</label>
        <input id="chart-x" name="xLabel" />
        <label htmlFor="chart-y">Y label</label>
        <input id="chart-y" name="yLabel" />
        <label><input name="isSample" type="checkbox" defaultChecked style={{ marginRight: 8 }} />Sample data</label>
        <label htmlFor="chart-source">Source</label>
        <input id="chart-source" name="source" />
        <label htmlFor="chart-csv">CSV</label>
        <textarea id="chart-csv" name="csv" required rows={6} placeholder={'Trade,Small,Large\n1,100,100'} style={{ width: '100%', fontFamily: 'ui-monospace, monospace', fontSize: 14 }} />
        {error ? <p className="err">{error}</p> : null}
        <div className="actions">
          <button className="btn" type="submit" disabled={busy}>Save chart</button>
          <button className="btn ghost" type="button" onClick={() => dialog.current?.close()}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}
