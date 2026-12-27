import { EditorSelection } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { describe, expect, it } from 'vitest';
import { createEditorState } from '../../core/createEditorState';
import { editorRenderLockExtension } from '../../core/editorRenderLock';
import { i18n } from '../../../shared/i18n';
import { relabelTableControls } from './tableToolbarExtension';

const TABLE_DOC = [
  'before',
  '',
  '| A | B |',
  '| --- | --- |',
  '| 1 | 2 |',
  '',
  'after',
].join('\n');

describe('tableToolbarExtension', () => {
  it('does not show a floating bar while the table is inactive', async () => {
    const { parent, view } = createView(TABLE_DOC, 0);
    await settle();

    expect(parent.querySelector('.lm-table-floating-bar')).toBeNull();
    expect(parent.querySelector('.lm-table-toolbar')).toBeNull();

    view.destroy();
    parent.remove();
  });

  it('shows the floating bar when the selection is inside a table', async () => {
    const { parent, view } = createView(TABLE_DOC, TABLE_DOC.indexOf('1'));
    await settle();

    const bar = parent.querySelector<HTMLElement>('.lm-table-floating-bar');
    expect(bar).not.toBeNull();
    expect(bar?.dataset.lmWindowInteractive).toBe('true');
    expect(
      bar?.querySelector('[data-table-action="insert-row-below"]'),
    ).not.toBeNull();

    view.destroy();
    parent.remove();
  });

  it('inserts a row from the floating bar without leaving the table', async () => {
    const { parent, view } = createView(TABLE_DOC, TABLE_DOC.indexOf('1'));
    await settle();

    const button = parent.querySelector<HTMLButtonElement>(
      '[data-table-action="insert-row-below"]',
    );
    button?.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
    );
    button?.click();
    await settle();

    expect(view.state.doc.toString()).toContain('| 1 | 2 |\n|  |  |');

    view.destroy();
    parent.remove();
  });

  it('hides mutating table controls while reading mode is locked', async () => {
    const { parent, view } = createView(
      TABLE_DOC,
      TABLE_DOC.indexOf('1'),
      true,
    );
    await settle();

    expect(parent.querySelector('.lm-table-floating-bar')).toBeNull();

    view.destroy();
    parent.remove();
  });

  it('highlights the active column alignment on the floating bar', async () => {
    const aligned = [
      'before',
      '',
      '| A | B |',
      '| :---: | --- |',
      '| 1 | 2 |',
      '',
      'after',
    ].join('\n');
    const { parent, view } = createView(aligned, aligned.indexOf('1'));
    await settle();

    expect(
      parent
        .querySelector('[data-table-action="align-center"]')
        ?.getAttribute('data-active'),
    ).toBe('true');
    expect(
      parent
        .querySelector('[data-table-action="align-left"]')
        ?.getAttribute('data-active'),
    ).toBeNull();

    view.destroy();
    parent.remove();
  });

  it('relabels mounted table controls without rebuilding the bar', async () => {
    await i18n.changeLanguage('zh-CN');
    const { parent, view } = createView(TABLE_DOC, TABLE_DOC.indexOf('1'));
    await settle();

    const button = parent.querySelector<HTMLButtonElement>(
      '[data-table-action="insert-row-below"]',
    );
    expect(button?.getAttribute('aria-label')).toBe('在下方插入行');

    await i18n.changeLanguage('en');
    relabelTableControls(parent, 'en');

    expect(button?.isConnected).toBe(true);
    expect(button?.getAttribute('aria-label')).toBe('Insert row below');

    view.destroy();
    parent.remove();
  });
});

function createView(doc: string, selection: number, renderLocked = false) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    parent,
    state: createEditorState({
      displayMode: renderLocked ? 'reading' : 'livePreview',
      doc,
      extensions: [editorRenderLockExtension(renderLocked)],
    }),
  });
  view.dispatch({
    selection: EditorSelection.cursor(selection),
  });
  return { parent, view };
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}
