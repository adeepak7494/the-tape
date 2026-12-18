import { createHeadlessEditor } from '@lexical/headless';
import { loadMarkdown, markdownFromEditor, TAPE_NODES } from '../src/editor/transformers';

const source = [
  'Most traders hunt for a better entry.',
  '',
  'Keep the loss survivable.',
  '',
  '{{chart:position-size-demo}}',
  '',
  '<!--more-->',
  '',
  '## The sizing worksheet',
  '',
  'The worksheet is subscriber-only.',
].join('\n');

const editor = createHeadlessEditor({
  namespace: 'TapeRoundtrip',
  nodes: TAPE_NODES,
  onError(error) {
    throw error;
  },
});

editor.update(() => {
  loadMarkdown(source);
}, { discrete: true });

const out = editor.getEditorState().read(() => markdownFromEditor());
const marker = out.indexOf('<!--more-->');
const chart = out.indexOf('{{chart:position-size-demo}}');
const previewWord = out.indexOf('survivable');
const paidWord = out.indexOf('subscriber-only');

if (marker < 0 || chart < 0 || previewWord < 0 || paidWord < 0) {
  throw new Error(`Round-trip dropped a marker:\n${out}`);
}
if (previewWord > marker || chart > marker || paidWord < marker) {
  throw new Error(`Round-trip reordered the paywall:\n${out}`);
}
if (out.split('<!--more-->').length !== 2) {
  throw new Error(`Expected one paywall break:\n${out}`);
}

console.log('Lexical markdown round-trip kept the paywall break and the chart token.');
