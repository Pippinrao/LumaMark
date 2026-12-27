import { syntaxTree } from '@codemirror/language';
import { EditorSelection, type EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { EditorInteractionRange } from '../../interaction';

export type TableColumnAlignment = 'center' | 'left' | 'none' | 'right';

export type TableStructureTarget = EditorInteractionRange & {
  readonly col: number;
  readonly row: number;
};

type ParsedTable = {
  alignments: TableColumnAlignment[];
  from: number;
  rows: string[][];
  to: number;
};

export function resolveTableStructureTarget(
  state: EditorState,
  range?: EditorInteractionRange & Partial<Pick<TableStructureTarget, 'col' | 'row'>>,
): TableStructureTarget | null {
  const table = findTable(state, range);
  if (!table) {
    return null;
  }

  if (
    typeof range?.row === 'number' &&
    typeof range.col === 'number' &&
    range.row >= 0 &&
    range.col >= 0
  ) {
    return {
      col: Math.min(range.col, table.rows[0]!.length - 1),
      from: table.from,
      row: Math.min(range.row, table.rows.length - 1),
      to: table.to,
    };
  }

  const head = Math.max(table.from, Math.min(state.selection.main.head, table.to));
  const cell = cellAtPosition(state, table, head);
  return {
    col: cell.col,
    from: table.from,
    row: cell.row,
    to: table.to,
  };
}

export function insertTableRowAbove(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.row === 0) {
      table.rows.splice(1, 0, emptyRow(table.rows[0]!.length));
      return { col: target.col, row: 1 };
    }

    table.rows.splice(target.row, 0, emptyRow(table.rows[0]!.length));
    return { col: target.col, row: target.row };
  });
}

export function insertTableRowBelow(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    const insertAt = target.row === 0 ? 1 : target.row + 1;
    table.rows.splice(insertAt, 0, emptyRow(table.rows[0]!.length));
    return { col: target.col, row: insertAt };
  });
}

export function deleteTableRow(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.row === 0 || table.rows.length <= 1) {
      return null;
    }

    table.rows.splice(target.row, 1);
    const nextRow = Math.min(target.row, table.rows.length - 1);
    return { col: target.col, row: nextRow };
  });
}

export function moveTableRowUp(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.row <= 1) {
      return null;
    }

    swap(table.rows, target.row, target.row - 1);
    return { col: target.col, row: target.row - 1 };
  });
}

export function moveTableRowDown(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.row === 0 || target.row >= table.rows.length - 1) {
      return null;
    }

    swap(table.rows, target.row, target.row + 1);
    return { col: target.col, row: target.row + 1 };
  });
}

export function duplicateTableRow(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.row === 0) {
      return null;
    }

    table.rows.splice(target.row + 1, 0, [...table.rows[target.row]!]);
    return { col: target.col, row: target.row + 1 };
  });
}

export function insertTableColumnLeft(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    insertColumn(table, target.col);
    return { col: target.col, row: target.row };
  });
}

export function insertTableColumnRight(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    insertColumn(table, target.col + 1);
    return { col: target.col + 1, row: target.row };
  });
}

export function deleteTableColumn(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (table.rows[0]!.length <= 1) {
      return null;
    }

    for (const row of table.rows) {
      row.splice(target.col, 1);
    }
    table.alignments.splice(target.col, 1);
    return {
      col: Math.min(target.col, table.rows[0]!.length - 1),
      row: target.row,
    };
  });
}

export function moveTableColumnLeft(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.col <= 0) {
      return null;
    }

    moveColumn(table, target.col, target.col - 1);
    return { col: target.col - 1, row: target.row };
  });
}

export function moveTableColumnRight(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    if (target.col >= table.rows[0]!.length - 1) {
      return null;
    }

    moveColumn(table, target.col, target.col + 1);
    return { col: target.col + 1, row: target.row };
  });
}

export function duplicateTableColumn(
  view: EditorView,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    for (const row of table.rows) {
      row.splice(target.col + 1, 0, row[target.col] ?? '');
    }
    table.alignments.splice(
      target.col + 1,
      0,
      table.alignments[target.col] ?? 'none',
    );
    return { col: target.col + 1, row: target.row };
  });
}

export function setTableColumnAlignment(
  view: EditorView,
  alignment: TableColumnAlignment,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  return mutateTable(view, range, (table, target) => {
    table.alignments[target.col] = alignment;
    return { col: target.col, row: target.row };
  });
}

export function canDeleteTableRow(
  state: EditorState,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  const target = resolveTableStructureTarget(state, range);
  const table = target ? parseTable(state, target) : null;
  return Boolean(target && table && target.row > 0 && table.rows.length > 1);
}

export function canDeleteTableColumn(
  state: EditorState,
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  const target = resolveTableStructureTarget(state, range);
  const table = target ? parseTable(state, target) : null;
  return Boolean(table && table.rows[0]!.length > 1);
}

export function canMoveTableRow(
  state: EditorState,
  direction: 'down' | 'up',
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  const target = resolveTableStructureTarget(state, range);
  const table = target ? parseTable(state, target) : null;
  if (!target || !table || target.row === 0) {
    return false;
  }

  return direction === 'up'
    ? target.row > 1
    : target.row < table.rows.length - 1;
}

export function canMoveTableColumn(
  state: EditorState,
  direction: 'left' | 'right',
  range?: TableStructureTarget | EditorInteractionRange,
): boolean {
  const target = resolveTableStructureTarget(state, range);
  const table = target ? parseTable(state, target) : null;
  if (!target || !table) {
    return false;
  }

  return direction === 'left'
    ? target.col > 0
    : target.col < table.rows[0]!.length - 1;
}

function mutateTable(
  view: EditorView,
  range: TableStructureTarget | EditorInteractionRange | undefined,
  mutate: (
    table: ParsedTable,
    target: TableStructureTarget,
  ) => { col: number; row: number } | null,
): boolean {
  if (view.state.readOnly) {
    return false;
  }

  const target = resolveTableStructureTarget(view.state, range);
  const table = target ? parseTable(view.state, target) : null;
  if (!target || !table) {
    return false;
  }

  const next = mutate(table, target);
  if (!next) {
    return false;
  }

  const serialized = serializeTable(table);
  view.dispatch({
    changes: {
      from: table.from,
      insert: serialized,
      to: table.to,
    },
    selection: EditorSelection.cursor(
      table.from + caretOffsetForCell(serialized, next.row, next.col),
    ),
    userEvent: 'input.table.structure',
  });
  view.focus();
  return true;
}

function findTable(
  state: EditorState,
  range?: EditorInteractionRange,
): ParsedTable | null {
  if (range) {
    let matched: ParsedTable | null = null;
    syntaxTree(state).iterate({
      from: range.from,
      to: range.to,
      enter(node) {
        if (
          !matched &&
          node.name === 'Table' &&
          node.from === range.from &&
          node.to === range.to
        ) {
          matched = parseTable(state, { from: node.from, to: node.to });
        }
      },
    });
    if (matched) {
      return matched;
    }
  }

  const head = state.selection.main.head;
  let table: ParsedTable | null = null;
  syntaxTree(state).iterate({
    enter(node) {
      if (table || node.name !== 'Table') {
        return;
      }

      if (head >= node.from && head <= node.to) {
        table = parseTable(state, { from: node.from, to: node.to });
      }
    },
  });
  return table;
}

function parseTable(
  state: EditorState,
  range: EditorInteractionRange,
): ParsedTable | null {
  const text = state.doc.sliceString(range.from, range.to);
  const lines = text.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    return null;
  }

  const header = splitRow(lines[0]!);
  const alignments = splitRow(lines[1]!).map(parseAlignment);
  if (header.length === 0 || alignments.length === 0) {
    return null;
  }

  const columnCount = Math.max(header.length, alignments.length);
  const rows = [
    padRow(header, columnCount),
    ...lines.slice(2).map((line) => padRow(splitRow(line), columnCount)),
  ];

  return {
    alignments: padAlignments(alignments, columnCount),
    from: range.from,
    rows,
    to: range.to,
  };
}

function cellAtPosition(
  state: EditorState,
  table: ParsedTable,
  position: number,
): { col: number; row: number } {
  const line = state.doc.lineAt(position);
  const tableStartLine = state.doc.lineAt(table.from).number;
  const relativeLine = line.number - tableStartLine;
  const row = relativeLine <= 0 ? 0 : Math.max(1, relativeLine - 1);
  const cells = splitRow(line.text);
  let col = 0;
  let cursor = line.from;
  const leadingPipe = line.text.trimStart().startsWith('|');
  if (leadingPipe) {
    cursor += line.text.indexOf('|') + 1;
  }

  for (let index = 0; index < cells.length; index += 1) {
    const cellText = cells[index] ?? '';
    const cellStart = line.text.indexOf(cellText, cursor - line.from);
    const from = cellStart >= 0 ? line.from + cellStart : cursor;
    const to = from + cellText.length;
    if (position <= to || index === cells.length - 1) {
      col = index;
      break;
    }
    cursor = to + 1;
  }

  return {
    col: Math.min(col, (table.rows[0]?.length ?? 1) - 1),
    row: Math.min(row, table.rows.length - 1),
  };
}

function splitRow(line: string): string[] {
  const trimmed = line.trim();
  const inner = trimmed.startsWith('|') ? trimmed.slice(1) : trimmed;
  const withoutTrailing = inner.endsWith('|') ? inner.slice(0, -1) : inner;
  const cells: string[] = [];
  let current = '';
  let escaped = false;

  for (const char of withoutTrailing) {
    if (escaped) {
      current += char;
      escaped = false;
      continue;
    }
    if (char === '\\') {
      current += char;
      escaped = true;
      continue;
    }
    if (char === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function parseAlignment(cell: string): TableColumnAlignment {
  const value = cell.trim();
  const left = value.startsWith(':');
  const right = value.endsWith(':');
  if (left && right) {
    return 'center';
  }
  if (right) {
    return 'right';
  }
  if (left) {
    return 'left';
  }
  return 'none';
}

function serializeAlignment(alignment: TableColumnAlignment): string {
  switch (alignment) {
    case 'center':
      return ':---:';
    case 'left':
      return ':---';
    case 'right':
      return '---:';
    default:
      return '---';
  }
}

function serializeTable(table: ParsedTable): string {
  const header = `| ${table.rows[0]!.map((cell) => cell).join(' | ')} |`;
  const alignment = `| ${table.alignments.map(serializeAlignment).join(' | ')} |`;
  const body = table.rows
    .slice(1)
    .map((row) => `| ${row.join(' | ')} |`);
  return [header, alignment, ...body].join('\n');
}

function caretOffsetForCell(serialized: string, row: number, col: number): number {
  const lines = serialized.split('\n');
  const lineIndex = row === 0 ? 0 : row + 1;
  let offset = 0;
  for (let index = 0; index < lineIndex; index += 1) {
    offset += (lines[index]?.length ?? 0) + 1;
  }

  const line = lines[lineIndex] ?? '';
  const cells = splitRow(line);
  const target = cells[Math.min(col, cells.length - 1)] ?? '';
  const cellIndex = line.indexOf(target);
  return offset + Math.max(1, cellIndex >= 0 ? cellIndex : 1);
}

function emptyRow(columnCount: number): string[] {
  return Array.from({ length: columnCount }, () => '');
}

function padRow(row: string[], columnCount: number): string[] {
  const next = [...row];
  while (next.length < columnCount) {
    next.push('');
  }
  return next.slice(0, columnCount);
}

function padAlignments(
  alignments: TableColumnAlignment[],
  columnCount: number,
): TableColumnAlignment[] {
  const next = [...alignments];
  while (next.length < columnCount) {
    next.push('none');
  }
  return next.slice(0, columnCount);
}

function insertColumn(table: ParsedTable, index: number): void {
  for (const row of table.rows) {
    row.splice(index, 0, '');
  }
  table.alignments.splice(index, 0, 'none');
}

function moveColumn(table: ParsedTable, from: number, to: number): void {
  for (const row of table.rows) {
    const [cell] = row.splice(from, 1);
    row.splice(to, 0, cell ?? '');
  }
  const [alignment] = table.alignments.splice(from, 1);
  table.alignments.splice(to, 0, alignment ?? 'none');
}

function swap<T>(items: T[], left: number, right: number): void {
  const current = items[left]!;
  items[left] = items[right]!;
  items[right] = current;
}
