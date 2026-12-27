import type { EditorView } from '@codemirror/view';
import type { EditorInteractionRange } from '../../interaction';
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
  setTableColumnAlignment,
  type TableStructureTarget,
} from './tableStructureOps';

export type TableStructureOp =
  | 'alignCenter'
  | 'alignLeft'
  | 'alignNone'
  | 'alignRight'
  | 'deleteColumn'
  | 'deleteRow'
  | 'duplicateColumn'
  | 'duplicateRow'
  | 'insertColumnLeft'
  | 'insertColumnRight'
  | 'insertRowAbove'
  | 'insertRowBelow'
  | 'moveColumnLeft'
  | 'moveColumnRight'
  | 'moveRowDown'
  | 'moveRowUp';

export function runTableStructureOp(
  view: EditorView,
  op: TableStructureOp,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  switch (op) {
    case 'insertRowAbove':
      return insertTableRowAbove(view, range);
    case 'insertRowBelow':
      return insertTableRowBelow(view, range);
    case 'deleteRow':
      return deleteTableRow(view, range);
    case 'moveRowUp':
      return moveTableRowUp(view, range);
    case 'moveRowDown':
      return moveTableRowDown(view, range);
    case 'duplicateRow':
      return duplicateTableRow(view, range);
    case 'insertColumnLeft':
      return insertTableColumnLeft(view, range);
    case 'insertColumnRight':
      return insertTableColumnRight(view, range);
    case 'deleteColumn':
      return deleteTableColumn(view, range);
    case 'moveColumnLeft':
      return moveTableColumnLeft(view, range);
    case 'moveColumnRight':
      return moveTableColumnRight(view, range);
    case 'duplicateColumn':
      return duplicateTableColumn(view, range);
    case 'alignLeft':
      return setTableColumnAlignment(view, 'left', range);
    case 'alignCenter':
      return setTableColumnAlignment(view, 'center', range);
    case 'alignRight':
      return setTableColumnAlignment(view, 'right', range);
    case 'alignNone':
      return setTableColumnAlignment(view, 'none', range);
    default:
      return false;
  }
}
