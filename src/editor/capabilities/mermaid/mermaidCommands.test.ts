import { EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { describe, expect, it, vi } from 'vitest';
import { markdownLanguage } from '../../markdown/markdownLanguage';
import { mermaidPreviewExtension } from './mermaidPreviewExtension';
import { MermaidRenderScheduler } from './mermaidRenderScheduler';
import {
  copyMermaidSource,
  deleteMermaidBlock,
  editMermaidBlock,
  insertMermaidTemplate,
} from './mermaidCommands';
import {
  activeMermaidBlock,
  setActiveMermaidBlockEffect,
} from './mermaidEditingState';

describe('mermaidCommands', () => {
  it('inserts a flowchart template and enters source editing', () => {
    const { parent, view } = createView('before\n', 7);

    expect(insertMermaidTemplate(view, 'flowchart')).toBe(true);
    expect(view.state.doc.toString()).toContain('```mermaid');
    expect(view.state.doc.toString()).toContain('flowchart TD');
    expect(activeMermaidBlock(view.state)).not.toBeNull();
    expect(
      view.state.doc.sliceString(
        view.state.selection.main.from,
        view.state.selection.main.to,
      ),
    ).toContain('flowchart TD');

    view.destroy();
    parent.remove();
  });

  it('enters source editing when inserting a template into an empty document', () => {
    const { parent, view } = createView('', 0);

    expect(insertMermaidTemplate(view, 'flowchart')).toBe(true);
    expect(view.state.doc.toString()).toContain('flowchart TD');
    expect(activeMermaidBlock(view.state)).not.toBeNull();
    expect(parent.querySelector('.lm-mermaid-preview-editing')).not.toBeNull();

    view.destroy();
    parent.remove();
  });

  it('clears source editing when the whole document is replaced', () => {
    const doc = ['```mermaid', 'flowchart TD', '  A --> B', '```'].join('\n');
    const { parent, view } = createView(doc, 0);

    view.dispatch({
      effects: setActiveMermaidBlockEffect.of({ from: 0, to: doc.length }),
      selection: EditorSelection.range(11, 22),
    });
    expect(activeMermaidBlock(view.state)).not.toBeNull();

    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: 'plain text\n' },
    });
    expect(activeMermaidBlock(view.state)).toBeNull();

    view.destroy();
    parent.remove();
  });

  it('copies, edits, and deletes the targeted mermaid block', async () => {
    const doc = [
      'before',
      '',
      '```mermaid',
      'flowchart TD',
      '  A --> B',
      '```',
      '',
      'after',
    ].join('\n');
    const { parent, view } = createView(doc, doc.indexOf('after'));
    const from = doc.indexOf('```mermaid');
    const to = doc.indexOf('```', from + 3) + 3;
    const writeText = vi.fn().mockResolvedValue(undefined);

    expect(await copyMermaidSource(view, { from, to }, writeText)).toBe(true);
    expect(writeText).toHaveBeenCalledWith('flowchart TD\n  A --> B');

    expect(editMermaidBlock(view, { from, to })).toBe(true);
    expect(activeMermaidBlock(view.state)).toEqual({ from, to });

    expect(deleteMermaidBlock(view, { from, to })).toBe(true);
    expect(view.state.doc.toString()).not.toContain('```mermaid');
    expect(view.state.doc.toString()).toContain('before');
    expect(view.state.doc.toString()).toContain('after');

    view.destroy();
    parent.remove();
  });
});

function createView(doc: string, selection: number) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        markdownLanguage(),
        mermaidPreviewExtension({
          scheduler: new MermaidRenderScheduler({
            debounceMs: 0,
            render: vi.fn().mockResolvedValue('<svg></svg>'),
          }),
        }),
      ],
      selection: EditorSelection.cursor(selection),
    }),
  });
  return { parent, view };
}
