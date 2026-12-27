import { StateField, type EditorState, type Extension } from '@codemirror/state';
import {
  EditorView,
  showTooltip,
  type Tooltip,
} from '@codemirror/view';
import { i18n, type AppLanguage } from '../../../shared/i18n';
import { relabelTableHandleMenus } from './tableHandleMenuI18n';
import { writeEditorClipboardText } from '../../core/editorClipboard';
import { isEditorRenderLocked } from '../../core/editorRenderLock';
import {
  copyCurrentMarkdownTable,
  deleteCurrentMarkdownTable,
} from './tableCommands';
import {
  canDeleteTableColumn,
  canDeleteTableRow,
  canMoveTableColumn,
  canMoveTableRow,
  deleteTableColumn,
  deleteTableRow,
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
  type TableColumnAlignment,
} from './tableStructureOps';

type TableToolbarAction =
  | 'align-center'
  | 'align-left'
  | 'align-right'
  | 'copy-table'
  | 'delete-column'
  | 'delete-row'
  | 'delete-table'
  | 'insert-column-left'
  | 'insert-column-right'
  | 'insert-row-above'
  | 'insert-row-below'
  | 'move-column-left'
  | 'move-column-right'
  | 'move-row-down'
  | 'move-row-up';

const ACTION_LABEL_KEYS: Record<TableToolbarAction, string> = {
  'align-center': 'table.alignCenter',
  'align-left': 'table.alignLeft',
  'align-right': 'table.alignRight',
  'copy-table': 'table.copyTable',
  'delete-column': 'table.deleteColumn',
  'delete-row': 'table.deleteRow',
  'delete-table': 'table.deleteTable',
  'insert-column-left': 'table.insertColumnLeft',
  'insert-column-right': 'table.insertColumnRight',
  'insert-row-above': 'table.insertRowAbove',
  'insert-row-below': 'table.insertRowBelow',
  'move-column-left': 'table.moveColumnLeft',
  'move-column-right': 'table.moveColumnRight',
  'move-row-down': 'table.moveRowDown',
  'move-row-up': 'table.moveRowUp',
};

const ACTION_ICONS: Record<TableToolbarAction, string> = {
  'align-center': 'M4 6h16M7 12h10M4 18h16',
  'align-left': 'M4 6h16M4 12h10M4 18h16',
  'align-right': 'M4 6h16M10 12h10M4 18h16',
  'copy-table': 'M8 8h10v10H8zM6 16H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  'delete-column': 'M8 6v12M16 6v12M5 12h14',
  'delete-row': 'M6 8h12M6 16h12M12 5v14',
  'delete-table': 'M5 7h14M9 7V5h6v2M8 7v12h8V7',
  'insert-column-left': 'M12 5v14M5 12h6M16 8v8',
  'insert-column-right': 'M12 5v14M13 12h6M8 8v8',
  'insert-row-above': 'M5 12h14M12 5v6M8 16h8',
  'insert-row-below': 'M5 12h14M12 13v6M8 8h8',
  'move-column-left': 'M14 6l-6 6 6 6',
  'move-column-right': 'M10 6l6 6-6 6',
  'move-row-down': 'M6 10l6 6 6-6',
  'move-row-up': 'M6 14l6-6 6 6',
};

export function tableToolbarExtension(): Extension {
  return [
    tableToolbarField,
    showTooltip.computeN([tableToolbarField], (state) => {
      const tooltip = state.field(tableToolbarField);
      return tooltip ? [tooltip] : [];
    }),
  ];
}

export function relabelTableControls(
  root: ParentNode,
  language: AppLanguage,
): void {
  void language;
  for (const button of root.querySelectorAll<HTMLButtonElement>(
    '.lm-table-floating-bar [data-table-action]',
  )) {
    const action = button.dataset.tableAction as TableToolbarAction | undefined;
    if (!action || !(action in ACTION_LABEL_KEYS)) {
      continue;
    }

    const label = i18n.t(ACTION_LABEL_KEYS[action]);
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  relabelTableHandleMenus(root);
}

const tableToolbarField = StateField.define<Tooltip | null>({
  create: (state) => createTableTooltip(state),
  update(value, transaction) {
    if (
      !transaction.docChanged &&
      transaction.startState.selection.eq(transaction.state.selection)
    ) {
      return value;
    }

    return createTableTooltip(transaction.state);
  },
});

function createTableTooltip(state: EditorState): Tooltip | null {
  if (isEditorRenderLocked(state) || state.readOnly) {
    return null;
  }

  const target = resolveTableStructureTarget(state);
  if (!target) {
    return null;
  }

  return {
    above: true,
    create(view) {
      return {
        dom: createToolbarDom(view),
      };
    },
    pos: target.from,
  };
}

function createToolbarDom(view: EditorView): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'lm-table-floating-bar';
  bar.dataset.lmWindowInteractive = 'true';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', i18n.t('table.toolbar'));

  const groups: TableToolbarAction[][] = [
    [
      'insert-row-above',
      'insert-row-below',
      'move-row-up',
      'move-row-down',
      'delete-row',
    ],
    [
      'insert-column-left',
      'insert-column-right',
      'move-column-left',
      'move-column-right',
      'delete-column',
    ],
    ['align-left', 'align-center', 'align-right'],
    ['copy-table', 'delete-table'],
  ];

  for (const [index, group] of groups.entries()) {
    if (index > 0) {
      const separator = document.createElement('span');
      separator.className = 'lm-table-floating-bar-separator';
      separator.setAttribute('aria-hidden', 'true');
      bar.appendChild(separator);
    }

    for (const action of group) {
      bar.appendChild(createActionButton(view, action));
    }
  }

  relabelTableControls(bar, currentLanguage());
  highlightActiveAlignment(bar, view.state);
  return bar;
}

function highlightActiveAlignment(
  bar: HTMLElement,
  state: EditorState,
): void {
  const alignment = currentTableAlignment(state);
  for (const action of ['align-left', 'align-center', 'align-right'] as const) {
    const button = bar.querySelector<HTMLButtonElement>(
      `[data-table-action="${action}"]`,
    );
    if (!button) {
      continue;
    }
    if (
      (action === 'align-left' && alignment === 'left') ||
      (action === 'align-center' && alignment === 'center') ||
      (action === 'align-right' && alignment === 'right')
    ) {
      button.dataset.active = 'true';
    } else {
      delete button.dataset.active;
    }
  }
}

function createActionButton(
  view: EditorView,
  action: TableToolbarAction,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lm-table-floating-bar-button';
  button.dataset.tableAction = action;
  button.disabled = isActionDisabled(view.state, action);
  button.appendChild(createIcon(ACTION_ICONS[action]));
  button.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });
  button.addEventListener('click', (event) => {
    event.preventDefault();
    runToolbarAction(view, action);
  });
  return button;
}

function isActionDisabled(
  state: EditorState,
  action: TableToolbarAction,
): boolean {
  switch (action) {
    case 'delete-row':
      return !canDeleteTableRow(state);
    case 'delete-column':
      return !canDeleteTableColumn(state);
    case 'move-row-up':
      return !canMoveTableRow(state, 'up');
    case 'move-row-down':
      return !canMoveTableRow(state, 'down');
    case 'move-column-left':
      return !canMoveTableColumn(state, 'left');
    case 'move-column-right':
      return !canMoveTableColumn(state, 'right');
    default:
      return false;
  }
}

function runToolbarAction(view: EditorView, action: TableToolbarAction): void {
  switch (action) {
    case 'insert-row-above':
      insertTableRowAbove(view);
      return;
    case 'insert-row-below':
      insertTableRowBelow(view);
      return;
    case 'move-row-up':
      moveTableRowUp(view);
      return;
    case 'move-row-down':
      moveTableRowDown(view);
      return;
    case 'delete-row':
      deleteTableRow(view);
      return;
    case 'insert-column-left':
      insertTableColumnLeft(view);
      return;
    case 'insert-column-right':
      insertTableColumnRight(view);
      return;
    case 'move-column-left':
      moveTableColumnLeft(view);
      return;
    case 'move-column-right':
      moveTableColumnRight(view);
      return;
    case 'delete-column':
      deleteTableColumn(view);
      return;
    case 'align-left':
      setTableColumnAlignment(view, 'left');
      return;
    case 'align-center':
      setTableColumnAlignment(view, 'center');
      return;
    case 'align-right':
      setTableColumnAlignment(view, 'right');
      return;
    case 'copy-table':
      void copyCurrentMarkdownTable(view, undefined, writeEditorClipboardText);
      return;
    case 'delete-table':
      deleteCurrentMarkdownTable(view);
      return;
    default:
      return;
  }
}

function createIcon(path: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('height', '14');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '14');
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  node.setAttribute('d', path);
  svg.appendChild(node);
  return svg;
}

function currentLanguage(): AppLanguage {
  return i18n.language === 'en' ? 'en' : 'zh-CN';
}

export function currentTableAlignment(
  state: EditorState,
): TableColumnAlignment | null {
  const target = resolveTableStructureTarget(state);
  if (!target) {
    return null;
  }

  const line = state.doc.lineAt(
    Math.min(target.to, state.doc.lineAt(target.from).to + 1),
  );
  const cells = line.text.split('|').map((cell) => cell.trim()).filter(Boolean);
  const marker = cells[target.col] ?? '';
  if (marker.startsWith(':') && marker.endsWith(':')) {
    return 'center';
  }
  if (marker.endsWith(':')) {
    return 'right';
  }
  if (marker.startsWith(':')) {
    return 'left';
  }
  return 'none';
}
