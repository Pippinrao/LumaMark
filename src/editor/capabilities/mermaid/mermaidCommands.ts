import { EditorSelection } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { EditorInteractionRange } from '../../interaction';
import { collectMermaidBlocksInRanges } from './mermaidBlockDetection';
import { setActiveMermaidBlockEffect } from './mermaidEditingState';
import {
  mermaidTemplateSource,
  type MermaidTemplateId,
} from './mermaidTemplates';

export function insertMermaidTemplate(
  view: EditorView,
  template: MermaidTemplateId = 'flowchart',
): boolean {
  if (view.state.readOnly) {
    return false;
  }

  const source = mermaidTemplateSource(template);
  const block = ['```mermaid', source, '```'].join('\n');
  const { from, to } = view.state.selection.main;
  const prefix = needsLeadingBreak(view, from) ? '\n\n' : '';
  const suffix = needsTrailingBreak(view, to) ? '\n\n' : '\n';
  const insert = `${prefix}${block}${suffix}`;
  const contentFrom = from + prefix.length + '```mermaid\n'.length;

  view.dispatch({
    changes: { from, insert, to },
    effects: setActiveMermaidBlockEffect.of({
      from: from + prefix.length,
      to: from + prefix.length + block.length,
    }),
    selection: EditorSelection.range(
      contentFrom,
      contentFrom + source.length,
    ),
    userEvent: 'input.mermaid.insert',
  });
  view.focus();
  return true;
}

export async function copyMermaidSource(
  view: EditorView,
  range: EditorInteractionRange,
  writeClipboardText: ((text: string) => Promise<void>) | null,
): Promise<boolean> {
  const block = resolveMermaidBlock(view, range);
  if (!block || !writeClipboardText) {
    return false;
  }

  await writeClipboardText(block.content);
  return true;
}

export function deleteMermaidBlock(
  view: EditorView,
  range: EditorInteractionRange,
): boolean {
  if (view.state.readOnly) {
    return false;
  }

  const block = resolveMermaidBlock(view, range);
  if (!block) {
    return false;
  }

  view.dispatch({
    changes: { from: block.from, to: block.to },
    effects: setActiveMermaidBlockEffect.of(null),
    userEvent: 'delete.mermaid',
  });
  view.focus();
  return true;
}

export function editMermaidBlock(
  view: EditorView,
  range: EditorInteractionRange,
): boolean {
  if (view.state.readOnly) {
    return false;
  }

  const block = resolveMermaidBlock(view, range);
  if (!block) {
    return false;
  }

  view.dispatch({
    effects: setActiveMermaidBlockEffect.of({
      from: block.from,
      to: block.to,
    }),
    selection: EditorSelection.range(block.contentFrom, block.contentTo),
  });
  view.focus();
  return true;
}

export function mermaidSvgFromRange(
  view: EditorView,
  range: EditorInteractionRange,
): string | null {
  const widgets = view.dom.querySelectorAll<HTMLElement>('.lm-mermaid-preview');
  for (const widget of widgets) {
    try {
      const position = view.posAtDOM(widget);
      if (position >= range.from && position <= range.to) {
        return widget.querySelector('.lm-mermaid-svg')?.innerHTML ?? null;
      }
    } catch {
      continue;
    }
  }

  return null;
}

function resolveMermaidBlock(
  view: EditorView,
  range: EditorInteractionRange,
) {
  return collectMermaidBlocksInRanges(view.state, [range]).find(
    (block) => block.from === range.from && block.to === range.to,
  ) ?? collectMermaidBlocksInRanges(view.state, [range])[0] ?? null;
}

function needsLeadingBreak(view: EditorView, from: number): boolean {
  if (from === 0) {
    return false;
  }

  return view.state.doc.sliceString(from - 1, from) !== '\n';
}

function needsTrailingBreak(view: EditorView, to: number): boolean {
  if (to >= view.state.doc.length) {
    return true;
  }

  return view.state.doc.sliceString(to, to + 1) !== '\n';
}
