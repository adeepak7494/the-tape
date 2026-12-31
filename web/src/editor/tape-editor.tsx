'use client';

import { Button, Checkbox, Group, Menu, Modal, Textarea, TextInput } from '@mantine/core';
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
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { $createChartNode, $createPaywallNode, ChartsContext, ChartNode, PaywallNode } from './nodes';
import { TAPE_NODES, TAPE_TRANSFORMERS } from './transformers';

export function TapeEditor({
  markdown,
  charts,
  onMarkdown,
  onLoaded,
  onChart,
}: {
  markdown: string;
  charts: Chart[];
  onMarkdown: (markdown: string) => void;
  onLoaded: (markdown: string) => void;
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
        <LoadPlugin markdown={initial.current} onLoaded={onLoaded} />
        <OnChangePlugin onChange={(state) => {
          state.read(() => {
            onMarkdown(currentMarkdown());
          });
        }} />
      </LexicalComposer>
    </ChartsContext.Provider>
  );
}

function currentMarkdown() {
  return $convertToMarkdownString(TAPE_TRANSFORMERS).replace(/\s+$/, '');
}

function LoadPlugin({ markdown, onLoaded }: { markdown: string; onLoaded: (markdown: string) => void }) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    editor.update(() => {
      $convertFromMarkdownString(markdown, TAPE_TRANSFORMERS);
    }, { onUpdate: () => editor.getEditorState().read(() => onLoaded(currentMarkdown())) });
  }, [editor, markdown, onLoaded]);
  return null;
}

function Tools({ charts, onChart }: { charts: Chart[]; onChart: (chart: Chart) => void }) {
  const [editor] = useLexicalComposerContext();
  const [hasPaywall, setHasPaywall] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  useEffect(() => editor.registerUpdateListener(({ editorState }) => {
    editorState.read(() => setHasPaywall($nodesOfType(PaywallNode).length > 0));
  }), [editor]);

  return (
    <div className="toolrow">
      <Button size="xs" variant="default" disabled={hasPaywall} onClick={() => insertPaywall(editor)}>
        {hasPaywall ? 'Paywall break added' : 'Insert paywall break'}
      </Button>
      <Menu position="bottom-start" shadow="md">
        <Menu.Target>
          <Button size="xs" variant="default">Insert chart ▾</Button>
        </Menu.Target>
        <Menu.Dropdown>
          {charts.length === 0 ? <Menu.Label>No charts yet</Menu.Label> : charts.map((chart) => (
            <Menu.Item key={chart.id} onClick={() => insertChart(editor, chart.id)}>{chart.title}</Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
      <Button size="xs" variant="default" onClick={() => setChartOpen(true)}>New chart from CSV</Button>
      <Modal opened={chartOpen} onClose={() => setChartOpen(false)} title="New chart" size="lg">
        <ChartForm onCancel={() => setChartOpen(false)} onChart={(chart) => { onChart(chart); insertChart(editor, chart.id); setChartOpen(false); }} />
      </Modal>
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

function ChartForm({ onChart, onCancel }: { onChart: (chart: Chart) => void; onCancel: () => void }) {
  const [error, setError] = useState('');
  const [id, setId] = useState('');
  const [idTouched, setIdTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The modal is a portal, so without this the event also submits the post form.
    event.stopPropagation();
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
      id,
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
  }

  return (
    <form onSubmit={onSubmit}>
      <TextInput name="title" label="Title" required data-autofocus onChange={(event) => { if (!idTouched) setId(slugify(event.target.value)); }} />
      <TextInput mt="sm" label="Id" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={id} onChange={(event) => { setIdTouched(true); setId(event.target.value); }} />
      <TextInput mt="sm" name="subtitle" label="Subtitle" />
      <Group mt="sm" grow>
        <TextInput name="xLabel" label="X label" />
        <TextInput name="yLabel" label="Y label" />
      </Group>
      <Checkbox mt="md" name="isSample" label="Sample data" defaultChecked />
      <TextInput mt="sm" name="source" label="Source" />
      <Textarea mt="sm" name="csv" label="CSV" required autosize minRows={6} placeholder={'Trade,Small,Large\n1,100,100'} styles={{ input: { fontFamily: 'ui-monospace, monospace' } }} />
      {error ? <p className="err" role="alert">{error}</p> : null}
      <Group mt="lg" gap="xs">
        <Button type="submit" loading={busy}>Save chart</Button>
        <Button variant="default" onClick={onCancel}>Cancel</Button>
      </Group>
    </form>
  );
}
