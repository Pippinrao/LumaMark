import { EditorSelection, EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { describe, expect, it } from 'vitest';
import { markdownLanguage } from '../../markdown/markdownLanguage';
import {
  deleteTableColumn,
  deleteTableRow,
  duplicateTableColumn,
  duplicateTableRow,
  insertTableColumnLeft,
  insertTableColumnRight,
  insertTableRowAbove,
  insertTableRowBelow,
  moveTableColumnLeft,
  moveTableColumnRight,
  moveTableRowDown,
  moveTableRowUp,
  resolveTableStructureTarget,
  setTableColumnAlignment,
} from './tableStructureOps';

const SAMPLE = [
  'before',
  '',
  '| A | B |',
  '| --- | --- |',
  '| 1 | 2 |',
  '| 3 | 4 |',
  '',
  'after',
].join('\n');

describe('tableStructureOps', () => {
  it('resolves the header and data-cell coordinates from the selection', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(resolveTableStructureTarget(view.state)).toMatchObject({
      col: 0,
      row: 1,
    });

    view.destroy();
    parent.remove();
  });

  it('inserts an empty row below the current data row', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(insertTableRowBelow(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(
      [
        'before',
        '',
        '| A | B |',
        '| --- | --- |',
        '| 1 | 2 |',
        '|  |  |',
        '| 3 | 4 |',
        '',
        'after',
      ].join('\n'),
    );

    view.destroy();
    parent.remove();
  });

  it('inserts an empty row above the current data row', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('3'));

    expect(insertTableRowAbove(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('|  |  |\n| 3 | 4 |');

    view.destroy();
    parent.remove();
  });

  it('does not delete the header row', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('A'));

    expect(deleteTableRow(view)).toBe(false);
    expect(view.state.doc.toString()).toBe(SAMPLE);

    view.destroy();
    parent.remove();
  });

  it('deletes the current data row', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(deleteTableRow(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(
      [
        'before',
        '',
        '| A | B |',
        '| --- | --- |',
        '| 3 | 4 |',
        '',
        'after',
      ].join('\n'),
    );

    view.destroy();
    parent.remove();
  });

  it('moves a data row down', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(moveTableRowDown(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| 3 | 4 |\n| 1 | 2 |');

    view.destroy();
    parent.remove();
  });

  it('moves a data row up without crossing the header', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('3'));

    expect(moveTableRowUp(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| 3 | 4 |\n| 1 | 2 |');

    const headerView = createView(SAMPLE, SAMPLE.indexOf('A'));
    expect(moveTableRowUp(headerView.view)).toBe(false);
    headerView.view.destroy();
    headerView.parent.remove();

    view.destroy();
    parent.remove();
  });

  it('duplicates the current data row', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(duplicateTableRow(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| 1 | 2 |\n| 1 | 2 |');

    view.destroy();
    parent.remove();
  });

  it('inserts a column to the right of the current cell', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(insertTableColumnRight(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(
      [
        'before',
        '',
        '| A |  | B |',
        '| --- | --- | --- |',
        '| 1 |  | 2 |',
        '| 3 |  | 4 |',
        '',
        'after',
      ].join('\n'),
    );

    view.destroy();
    parent.remove();
  });

  it('inserts a column to the left of the current cell', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('B'));

    expect(insertTableColumnLeft(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| A |  | B |');

    view.destroy();
    parent.remove();
  });

  it('refuses to delete the last remaining column', () => {
    const source = ['| A |', '| --- |', '| 1 |'].join('\n');
    const { parent, view } = createView(source, source.indexOf('1'));

    expect(deleteTableColumn(view)).toBe(false);
    expect(view.state.doc.toString()).toBe(source);

    view.destroy();
    parent.remove();
  });

  it('deletes the current column', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('2'));

    expect(deleteTableColumn(view)).toBe(true);
    expect(view.state.doc.toString()).toBe(
      [
        'before',
        '',
        '| A |',
        '| --- |',
        '| 1 |',
        '| 3 |',
        '',
        'after',
      ].join('\n'),
    );

    view.destroy();
    parent.remove();
  });

  it('moves a column right', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'));

    expect(moveTableColumnRight(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| B | A |');
    expect(view.state.doc.toString()).toContain('| 2 | 1 |');

    view.destroy();
    parent.remove();
  });

  it('moves a column left', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('2'));

    expect(moveTableColumnLeft(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| B | A |');

    view.destroy();
    parent.remove();
  });

  it('duplicates the current column', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('A'));

    expect(duplicateTableColumn(view)).toBe(true);
    expect(view.state.doc.toString()).toContain('| A | A | B |');

    view.destroy();
    parent.remove();
  });

  it('sets the current column alignment without rewriting other columns', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('2'));

    expect(setTableColumnAlignment(view, 'center')).toBe(true);
    expect(view.state.doc.toString()).toContain('| --- | :---: |');

    view.destroy();
    parent.remove();
  });

  it('applies an explicit context range instead of the current selection', () => {
    const source = [
      '| A | B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '',
      '| X | Y |',
      '| --- | --- |',
      '| 3 | 4 |',
    ].join('\n');
    const { parent, view } = createView(source, source.indexOf('1'));
    const secondFrom = source.indexOf('| X | Y |');

    expect(
      insertTableRowBelow(view, {
        col: 0,
        from: secondFrom,
        row: 1,
        to: source.length,
      }),
    ).toBe(true);
    expect(view.state.doc.toString()).toContain('| 3 | 4 |\n|  |  |');
    expect(view.state.doc.toString()).toContain('| 1 | 2 |');

    view.destroy();
    parent.remove();
  });

  it('refuses structure edits while the editor is read-only', () => {
    const { parent, view } = createView(SAMPLE, SAMPLE.indexOf('1'), true);

    expect(insertTableRowBelow(view)).toBe(false);
    expect(view.state.doc.toString()).toBe(SAMPLE);

    view.destroy();
    parent.remove();
  });

  it('returns false when the selection is outside a table', () => {
    const { parent, view } = createView('plain text', 2);

    expect(insertTableRowBelow(view)).toBe(false);
    expect(resolveTableStructureTarget(view.state)).toBeNull();

    view.destroy();
    parent.remove();
  });
});

function createView(doc: string, selection: number, readOnly = false) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        markdownLanguage(),
        EditorState.readOnly.of(readOnly),
      ],
      selection: EditorSelection.cursor(selection),
    }),
  });

  return { parent, view };
}
