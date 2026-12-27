import { i18n } from '../../../shared/i18n';
import { createMediaPreviewButton } from '../mediaPreviewButton';

type IconNode = readonly [
  elementName: 'path',
  attributes: {
    d: string;
  },
][];

export type MermaidWidgetDom = {
  badge: HTMLElement;
  copySource: HTMLButtonElement | null;
  copySvg: HTMLButtonElement | null;
  editHeader: HTMLElement;
  expand: HTMLButtonElement | null;
  status: HTMLElement;
  svgContainer: HTMLElement;
  wrapper: HTMLElement;
};

const pencilIcon: IconNode = [
  [
    'path',
    {
      d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z',
    },
  ],
  ['path', { d: 'm15 5 4 4' }],
];
const trashIcon: IconNode = [
  ['path', { d: 'M10 11v6' }],
  ['path', { d: 'M14 11v6' }],
  ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' }],
  ['path', { d: 'M3 6h18' }],
  ['path', { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }],
];
const copyIcon: IconNode = [
  ['path', { d: 'M8 8h10v12H8z' }],
  ['path', { d: 'M6 16H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1' }],
];

export function createMermaidWidgetDom({
  diagramKind,
  editing,
  expandLabel,
  onCopySource,
  onCopySvg,
  onDelete,
  onEdit,
  onExpand,
  onFinishEditing,
}: {
  diagramKind?: string;
  editing?: boolean;
  expandLabel?: string;
  onCopySource?: () => void;
  onCopySvg?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onExpand?: () => void;
  onFinishEditing?: () => void;
}): MermaidWidgetDom {
  const wrapper = document.createElement('section');
  wrapper.className = 'lm-mermaid-preview';
  wrapper.dataset.status = 'loading';
  wrapper.tabIndex = 0;

  const badge = document.createElement('div');
  badge.className = 'lm-mermaid-badge';
  badge.textContent = mermaidBadgeLabel(diagramKind);
  wrapper.appendChild(badge);

  const editHeader = document.createElement('div');
  editHeader.className = 'lm-mermaid-edit-header';
  editHeader.hidden = !editing;
  const live = document.createElement('span');
  live.className = 'lm-mermaid-edit-status';
  const dot = document.createElement('span');
  dot.className = 'lm-mermaid-edit-status-dot';
  dot.setAttribute('aria-hidden', 'true');
  const liveLabel = document.createElement('span');
  liveLabel.className = 'lm-mermaid-edit-status-label';
  liveLabel.textContent = i18n.t('mermaid.livePreview');
  live.append(dot, liveLabel);
  const finish = document.createElement('button');
  finish.type = 'button';
  finish.className = 'lm-mermaid-finish-edit';
  finish.textContent = i18n.t('mermaid.finishEditing');
  finish.addEventListener('click', (event) => {
    event.preventDefault();
    onFinishEditing?.();
  });
  editHeader.append(live, finish);
  wrapper.appendChild(editHeader);

  const status = document.createElement('div');
  status.className = 'lm-mermaid-status';
  status.textContent = i18n.t('mermaid.loading');
  wrapper.appendChild(status);

  const actions = document.createElement('div');
  actions.className = 'lm-mermaid-actions';
  wrapper.appendChild(actions);

  const svgContainer = document.createElement('div');
  svgContainer.className = 'lm-mermaid-svg';
  wrapper.appendChild(svgContainer);

  const expand = onExpand
    ? createMediaPreviewButton(onExpand, expandLabel)
    : null;
  if (expand) {
    expand.hidden = true;
  }
  const copySource = onCopySource
    ? createIconButton('lm-mermaid-copy-source', 'mermaid.copySource', copyIcon, onCopySource)
    : null;
  const copySvg = onCopySvg
    ? createIconButton('lm-mermaid-copy-svg', 'mermaid.copySvg', copyIcon, onCopySvg)
    : null;
  actions.replaceChildren(
    ...(expand ? [expand] : []),
    ...(copySource ? [copySource] : []),
    ...(copySvg ? [copySvg] : []),
    ...(onEdit ? [createEditButton(onEdit)] : []),
    ...(onDelete ? [createDeleteButton(onDelete)] : []),
  );

  if (onEdit) {
    wrapper.addEventListener('dblclick', (event) => {
      if ((event.target as HTMLElement | null)?.closest('button')) {
        return;
      }
      event.preventDefault();
      onEdit();
    });
  }

  return {
    badge,
    copySource,
    copySvg,
    editHeader,
    expand,
    status,
    svgContainer,
    wrapper,
  };
}

export function relabelMermaidWidgets(root: ParentNode): void {
  for (const widget of root.querySelectorAll<HTMLElement>('.lm-mermaid-preview')) {
    const badge = widget.querySelector<HTMLElement>('.lm-mermaid-badge');
    if (badge) {
      badge.textContent = mermaidBadgeLabel(widget.dataset.diagramKind);
    }
    relabelButton(widget, '.lm-mermaid-edit-source', 'mermaid.editSource');
    relabelButton(widget, '.lm-mermaid-delete', 'mermaid.delete');
    relabelButton(widget, '.lm-mermaid-copy-source', 'mermaid.copySource');
    relabelButton(widget, '.lm-mermaid-copy-svg', 'mermaid.copySvg');
    const live = widget.querySelector('.lm-mermaid-edit-status-label');
    if (live) {
      live.textContent = i18n.t('mermaid.livePreview');
    }
    const errorTitle = widget.querySelector('.lm-mermaid-error strong');
    if (errorTitle) {
      errorTitle.textContent = i18n.t('mermaid.errorTitle');
    }
    const errorEdit = widget.querySelector('.lm-mermaid-error-edit');
    if (errorEdit) {
      errorEdit.textContent = i18n.t('mermaid.editSource');
    }
    const finish = widget.querySelector('.lm-mermaid-finish-edit');
    if (finish) {
      finish.textContent = i18n.t('mermaid.finishEditing');
    }
  }
}

function mermaidBadgeLabel(kind?: string): string {
  const key = kind ? `mermaid.kind.${kind}` : 'mermaid.kind.diagram';
  return `Mermaid · ${i18n.t(key)}`;
}

function relabelButton(
  root: ParentNode,
  selector: string,
  key: string,
): void {
  const button = root.querySelector<HTMLButtonElement>(selector);
  if (!button) {
    return;
  }
  const label = i18n.t(key);
  button.setAttribute('aria-label', label);
  button.title = label;
}

function createEditButton(onClick: () => void): HTMLButtonElement {
  return createIconButton(
    'lm-mermaid-edit-source',
    'mermaid.editSource',
    pencilIcon,
    onClick,
  );
}

function createDeleteButton(onClick: () => void): HTMLButtonElement {
  return createIconButton('lm-mermaid-delete', 'mermaid.delete', trashIcon, onClick);
}

function createIconButton(
  className: string,
  labelKey: string,
  icon: IconNode,
  onClick: () => void,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', i18n.t(labelKey));
  button.title = i18n.t(labelKey);
  button.appendChild(createIconSvg(icon));
  button.addEventListener('click', (event) => {
    event.preventDefault();
    onClick();
    if (className === 'lm-mermaid-copy-source' || className === 'lm-mermaid-copy-svg') {
      button.dataset.copied = 'true';
      window.setTimeout(() => {
        delete button.dataset.copied;
      }, 900);
    }
  });

  return button;
}

function createIconSvg(icon: IconNode): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('height', '16');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');

  for (const [elementName, attributes] of icon) {
    const element = document.createElementNS(
      'http://www.w3.org/2000/svg',
      elementName,
    );
    element.setAttribute('d', attributes.d);
    svg.appendChild(element);
  }

  return svg;
}
