import { EditorState } from '@codemirror/state';
import { EditorView, WidgetType } from '@codemirror/view';
import { i18n } from '../../../shared/i18n';
import type { EditorMediaPreviewRequestHandler } from '../../core/editorEvents';
import { writeEditorClipboardText } from '../../core/editorClipboard';
import { isEditorRenderLocked } from '../../core/editorRenderLock';
import { announceReadOnlyEditAttempt } from '../../core/readOnlyEditAttempt';
import type { AbsoluteMermaidBlock } from './mermaidBlockDetection';
import {
  setActiveMermaidBlockEffect,
} from './mermaidEditingState';
import {
  beginMermaidSourceEditing,
  exitMermaidSourceEditing,
  resolveCurrentMermaidBlock,
} from './mermaidInlineEditor';
import type { MermaidRenderScheduler } from './mermaidRenderScheduler';
import { formatMermaidError } from './formatMermaidError';
import { detectMermaidDiagramKind } from './mermaidTemplates';
import { safeMermaidConfig } from './mermaidRenderAdapter';
import { getMediaPreviewButtonLabel } from '../mediaPreviewButton';
import {
  BlockWidgetGeometryCache,
  BlockWidgetGeometryTracker,
  blockWidgetGeometryKey,
} from '../blockWidgetGeometry';
import {
  createMermaidWidgetDom,
  type MermaidWidgetDom,
} from './mermaidWidgetDom';

type MermaidBlockWidgetOptions = {
  config?: Record<string, unknown>;
  mermaidVersion?: string;
  onMediaPreviewRequest?: EditorMediaPreviewRequestHandler;
};

const MERMAID_LOADING_HEIGHT_ESTIMATE = 48;

export class MermaidBlockWidget extends WidgetType {
  private cancelRender: (() => void) | null = null;
  private readonly geometry: BlockWidgetGeometryTracker;
  private renderedSvg: string | null = null;

  constructor(
    private readonly block: AbsoluteMermaidBlock,
    private readonly scheduler: MermaidRenderScheduler,
    private readonly options: MermaidBlockWidgetOptions,
    private readonly theme: 'dark' | 'default',
    private readonly defaultMermaidVersion: string,
    private readonly editing = false,
    geometryCache = new BlockWidgetGeometryCache(),
    geometryKey = mermaidBlockGeometryKey(block),
    private readonly sourceControlsEnabled = true,
  ) {
    super();
    this.geometry = new BlockWidgetGeometryTracker(
      geometryCache,
      geometryKey,
      MERMAID_LOADING_HEIGHT_ESTIMATE,
    );
  }

  eq(widget: MermaidBlockWidget): boolean {
    return (
      widget.block.blockId === this.block.blockId &&
      widget.block.content === this.block.content &&
      widget.theme === this.theme &&
      widget.options.mermaidVersion === this.options.mermaidVersion &&
      widget.options.onMediaPreviewRequest === this.options.onMediaPreviewRequest &&
      widget.editing === this.editing &&
      widget.sourceControlsEnabled === this.sourceControlsEnabled
    );
  }

  get estimatedHeight(): number {
    return this.geometry.estimatedHeight;
  }

  toDOM(view: EditorView): HTMLElement {
    const diagramKind = detectMermaidDiagramKind(this.block.content);
    const dom: MermaidWidgetDom = createMermaidWidgetDom({
      diagramKind,
      editing: this.editing,
      expandLabel: getMediaPreviewButtonLabel(view.state),
      onCopySource: () => {
        void writeEditorClipboardText(this.block.content);
      },
      onCopySvg: () => {
        if (this.renderedSvg) {
          void writeEditorClipboardText(this.renderedSvg);
        }
      },
      onDelete: this.sourceControlsEnabled
        ? () => {
            this.deleteBlock(view, dom.wrapper);
          }
        : undefined,
      onEdit: this.sourceControlsEnabled
        ? () => {
            beginMermaidSourceEditing(view, dom.wrapper, this.block);
          }
        : undefined,
      onExpand: this.options.onMediaPreviewRequest
        ? () => {
            if (this.renderedSvg !== null) {
              this.options.onMediaPreviewRequest?.({
                kind: 'mermaid',
                svg: this.renderedSvg,
              });
            }
          }
        : undefined,
      onFinishEditing: () => {
        exitMermaidSourceEditing(view);
      },
    });
    dom.wrapper.dataset.diagramKind = diagramKind;

    if (this.editing) {
      dom.wrapper.classList.add('lm-mermaid-preview-editing');
    }

    this.geometry.mount(view, dom.wrapper);
    this.schedulePreviewRender(view, dom);

    return dom.wrapper;
  }

  destroy(dom: HTMLElement): void {
    this.geometry.unmount(dom);
    this.cancelRender?.();
    this.cancelRender = null;
    this.renderedSvg = null;
  }

  ignoreEvent(): boolean {
    return false;
  }

  private schedulePreviewRender(
    view: EditorView,
    dom: MermaidWidgetDom,
  ): void {
    if (this.block.content.trim() === '') {
      this.showEmptyPlaceholder(dom);
      return;
    }

    const idleWindow = view.dom.ownerDocument.defaultView;
    if (typeof idleWindow?.requestIdleCallback === 'function') {
      this.cancelRender?.();
      const idleId = idleWindow.requestIdleCallback(() => {
        this.requestPreviewRender(view, dom, this.block.content);
      }, { timeout: 200 });
      this.cancelRender = () => {
        idleWindow.cancelIdleCallback(idleId);
      };
      return;
    }

    this.requestPreviewRender(view, dom, this.block.content);
  }

  private showEmptyPlaceholder(dom: MermaidWidgetDom): void {
    this.cancelRender?.();
    this.cancelRender = null;
    this.renderedSvg = null;
    dom.expand?.setAttribute('hidden', '');
    dom.wrapper.classList.remove('lm-mermaid-preview-error');
    dom.wrapper.dataset.status = 'empty';
    dom.status.hidden = false;
    dom.status.className = 'lm-mermaid-status';
    dom.status.textContent = i18n.t('mermaid.emptyPreview');
    dom.svgContainer.replaceChildren();
    this.geometry.sync();
  }

  private requestPreviewRender(
    view: EditorView,
    dom: MermaidWidgetDom,
    source: string,
  ): void {
    this.cancelRender?.();
    this.cancelRender = this.scheduler.request({
      blockId: this.block.blockId,
      config: safeMermaidConfig(this.options.config, this.theme),
      jobOwner: view,
      mermaidVersion: this.options.mermaidVersion ?? this.defaultMermaidVersion,
      onError: (error) => {
        dom.expand?.setAttribute('hidden', '');
        dom.wrapper.classList.add('lm-mermaid-preview-error');
        dom.wrapper.dataset.status = 'error';
        dom.status.hidden = false;
        dom.status.className = 'lm-mermaid-error';
        const detail = formatMermaidError(error);
        dom.status.replaceChildren();
        const title = document.createElement('strong');
        title.textContent = i18n.t('mermaid.errorTitle');
        const summary = document.createElement('pre');
        summary.className = 'lm-mermaid-error-detail';
        summary.textContent = detail || i18n.t('mermaid.renderFailed');
        dom.status.append(title, summary);
        if (this.sourceControlsEnabled) {
          const edit = document.createElement('button');
          edit.type = 'button';
          edit.className = 'lm-mermaid-error-edit';
          edit.textContent = i18n.t('mermaid.editSource');
          edit.addEventListener('click', (event) => {
            event.preventDefault();
            beginMermaidSourceEditing(view, dom.wrapper, this.block);
          });
          dom.status.append(edit);
        }
        this.geometry.sync();
      },
      onLoading: () => {
        this.renderedSvg = null;
        dom.expand?.setAttribute('hidden', '');
        dom.wrapper.classList.remove('lm-mermaid-preview-error');
        dom.wrapper.dataset.status = 'loading';
        dom.status.hidden = false;
        dom.status.className = 'lm-mermaid-status';
        dom.status.textContent = i18n.t('mermaid.loading');
        dom.svgContainer.replaceChildren();
        this.geometry.sync();
      },
      onSuccess: ({ svg }) => {
        this.renderedSvg = svg;
        dom.expand?.removeAttribute('hidden');
        dom.wrapper.classList.remove('lm-mermaid-preview-error');
        dom.wrapper.dataset.status = 'success';
        dom.status.hidden = true;
        dom.status.textContent = '';
        dom.svgContainer.innerHTML = svg;
        this.geometry.sync();
      },
      source,
      theme: this.theme,
    }).cancel;
  }

  private deleteBlock(view: EditorView, widget: HTMLElement): void {
    if (isEditorRenderLocked(view.state)) {
      announceReadOnlyEditAttempt(view);
      return;
    }

    const block = resolveCurrentMermaidBlock(view, widget, this.block);
    if (!block) {
      return;
    }

    const range = deletionRangeForBlock(view.state, block);
    view.dispatch({
      changes: {
        from: range.from,
        to: range.to,
      },
      effects: setActiveMermaidBlockEffect.of(null),
      userEvent: 'delete.mermaid',
    });
    view.focus();
  }
}

export function mermaidBlockGeometryKey(block: AbsoluteMermaidBlock): string {
  return blockWidgetGeometryKey('mermaid', [block.content]);
}

function deletionRangeForBlock(
  state: EditorState,
  block: AbsoluteMermaidBlock,
): { from: number; to: number } {
  const before = block.from > 0
    ? state.doc.sliceString(block.from - 1, block.from)
    : '';
  const after = block.to < state.doc.length
    ? state.doc.sliceString(block.to, block.to + 1)
    : '';

  if (before === '\n') {
    return { from: block.from - 1, to: block.to };
  }

  if (after === '\n') {
    return { from: block.from, to: block.to + 1 };
  }

  return { from: block.from, to: block.to };
}
