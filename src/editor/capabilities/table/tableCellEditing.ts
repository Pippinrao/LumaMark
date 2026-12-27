import { syntaxTree } from '@codemirror/language';
import { EditorSelection, Prec, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { deleteTableRow, insertTableRowBelow } from './tableStructureOps';

const TRAILING_INLINE_MARKS = new Set([
  'CodeMark',
  'EmphasisMark',
  'StrikethroughMark',
]);

export function moveToTableCellVisualLineEnd(view: EditorView): boolean {
  const selection = view.state.selection.main;

  if (!selection.empty) {
    return false;
  }

  const lineBlock = view.lineBlockAt(selection.head);
  let nativeVisualEnd = view.moveToLineBoundary(selection, true).head;
  if (
    nativeVisualEnd === selection.head &&
    nativeVisualEnd !== lineBlock.to
  ) {
    nativeVisualEnd = view.moveToLineBoundary(selection, true, false).head;
  }

  const line = view.state.doc.lineAt(selection.head);
  let visualEnd = nativeVisualEnd;

  if (nativeVisualEnd === line.to) {
    syntaxTree(view.state).iterate({
      from: line.from,
      to: line.to,
      enter(node) {
        if (node.to === line.to && TRAILING_INLINE_MARKS.has(node.name)) {
          visualEnd = Math.min(visualEnd, node.from);
        }
      },
    });

    if (selection.head >= visualEnd) {
      visualEnd = line.to;
    }
  }

  if (visualEnd !== selection.head) {
    view.dispatch({
      scrollIntoView: true,
      // Prefer the visible side when visualEnd sits on a CSS-hidden trailing mark.
      selection: EditorSelection.cursor(visualEnd, -1),
      userEvent: 'select',
    });
  }

  return true;
}

export function insertTableRowBelowFromCellEditor(view: EditorView): boolean {
  return runTableStructureOnRoot(view, insertTableRowBelow);
}

export function deleteTableRowFromCellEditor(view: EditorView): boolean {
  return runTableStructureOnRoot(view, deleteTableRow);
}

export function tableCellEditingExtension(): Extension {
  return Prec.highest(
    keymap.of([
      {
        key: 'End',
        run: moveToTableCellVisualLineEnd,
      },
      {
        key: 'Mod-Enter',
        run: insertTableRowBelowFromCellEditor,
      },
      {
        key: 'Mod-Shift-Backspace',
        run: deleteTableRowFromCellEditor,
      },
    ]),
  );
}

function runTableStructureOnRoot(
  nested: EditorView,
  run: (root: EditorView) => boolean,
): boolean {
  const rootDom = nested.dom.parentElement?.closest('.cm-editor');
  if (!(rootDom instanceof HTMLElement) || rootDom === nested.dom) {
    return false;
  }

  const root = EditorView.findFromDOM(rootDom);
  if (!root || root.state.readOnly) {
    return false;
  }

  return run(root);
}
