import {
  ViewPlugin,
  type EditorView,
  type PluginValue,
  type ViewUpdate,
} from '@codemirror/view';
import type { Extension } from '@codemirror/state';
import { i18n } from '../../../shared/i18n';

const MENU_LABEL_KEYS: Record<string, string> = {
  'Add column after': 'table.insertColumnRight',
  'Add column before': 'table.insertColumnLeft',
  'Add row above': 'table.insertRowAbove',
  'Add row below': 'table.insertRowBelow',
  'Align center': 'table.alignCenter',
  'Align left': 'table.alignLeft',
  'Align none': 'table.alignNone',
  'Align right': 'table.alignRight',
  'Clear column': 'table.clearColumn',
  'Clear row': 'table.clearRow',
  'Delete column': 'table.deleteColumn',
  'Delete row': 'table.deleteRow',
  'Duplicate column': 'table.duplicateColumn',
  'Duplicate row': 'table.duplicateRow',
  'Move column left': 'table.moveColumnLeft',
  'Move column right': 'table.moveColumnRight',
  'Move row down': 'table.moveRowDown',
  'Move row up': 'table.moveRowUp',
  'Sort by column (A-Z)': 'table.sortColumnAsc',
  'Sort by column (Z-A)': 'table.sortColumnDesc',
  'Sort by row (A-Z)': 'table.sortRowAsc',
  'Sort by row (Z-A)': 'table.sortRowDesc',
};

const ACTION_BY_LABEL: Record<string, string> = {
  'Add column after': 'insert-column-right',
  'Add column before': 'insert-column-left',
  'Add row above': 'insert-row-above',
  'Add row below': 'insert-row-below',
  'Align center': 'align-center',
  'Align left': 'align-left',
  'Align none': 'align-none',
  'Align right': 'align-right',
  'Clear column': 'clear-column',
  'Clear row': 'clear-row',
  'Delete column': 'delete-column',
  'Delete row': 'delete-row',
  'Duplicate column': 'duplicate-column',
  'Duplicate row': 'duplicate-row',
  'Move column left': 'move-column-left',
  'Move column right': 'move-column-right',
  'Move row down': 'move-row-down',
  'Move row up': 'move-row-up',
  'Sort by column (A-Z)': 'sort-column-asc',
  'Sort by column (Z-A)': 'sort-column-desc',
  'Sort by row (A-Z)': 'sort-row-asc',
  'Sort by row (Z-A)': 'sort-row-desc',
};

export function relabelTableHandleMenus(root: ParentNode): void {
  for (const item of root.querySelectorAll<HTMLElement>('.tbl-menu-item')) {
    const textNode =
      item.querySelector<HTMLElement>('.tbl-menu-item-text') ?? item;
    const current = textNode.textContent?.trim() ?? '';
    const english =
      item.dataset.tblEnglishLabel ??
      (MENU_LABEL_KEYS[current] ? current : undefined);
    if (!english) {
      continue;
    }

    item.dataset.tblEnglishLabel = english;
    item.dataset.tblAction = ACTION_BY_LABEL[english] ?? english;
    const key = MENU_LABEL_KEYS[english];
    if (!key) {
      continue;
    }

    const next = i18n.t(key);
    if (textNode.textContent !== next) {
      textNode.textContent = next;
    }
  }
}

export function tableHandleMenuI18nExtension(): Extension {
  return ViewPlugin.fromClass(
    class implements PluginValue {
      private readonly observer: MutationObserver;

      constructor(view: EditorView) {
        this.observer = new MutationObserver(() => {
          relabelTableHandleMenus(view.dom.ownerDocument);
        });
        this.observer.observe(view.dom.ownerDocument.body, {
          childList: true,
          subtree: true,
        });
        relabelTableHandleMenus(view.dom.ownerDocument);
      }

      update(update: ViewUpdate): void {
        if (update.docChanged || update.selectionSet) {
          relabelTableHandleMenus(update.view.dom.ownerDocument);
        }
      }

      destroy(): void {
        this.observer.disconnect();
      }
    },
  );
}

export function relabelTableMenus(root: ParentNode): void {
  relabelTableHandleMenus(root);
}
