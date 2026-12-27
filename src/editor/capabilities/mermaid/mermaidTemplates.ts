export type MermaidTemplateId =
  | 'class'
  | 'er'
  | 'flowchart'
  | 'gantt'
  | 'mindmap'
  | 'pie'
  | 'sequence'
  | 'state';

const TEMPLATES: Record<MermaidTemplateId, string> = {
  class: ['classDiagram', '  class Document {', '    +String title', '  }'].join(
    '\n',
  ),
  er: ['erDiagram', '  DOCUMENT ||--o{ SECTION : contains'].join('\n'),
  flowchart: ['flowchart TD', '  A[Start] --> B[End]'].join('\n'),
  gantt: [
    'gantt',
    '  title Plan',
    '  dateFormat YYYY-MM-DD',
    '  section Draft',
    '  Outline :a1, 2026-01-01, 3d',
  ].join('\n'),
  mindmap: ['mindmap', '  root((Topic))', '    Idea'].join('\n'),
  pie: ['pie title Share', '  "A" : 40', '  "B" : 60'].join('\n'),
  sequence: ['sequenceDiagram', '  Alice->>Bob: Hello'].join('\n'),
  state: ['stateDiagram-v2', '  [*] --> Draft', '  Draft --> Done'].join('\n'),
};

export function mermaidTemplateSource(template: MermaidTemplateId): string {
  return TEMPLATES[template];
}

export function detectMermaidDiagramKind(source: string): string {
  const first = source
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('%%'));
  const token = first?.split(/\s+/)[0]?.toLowerCase() ?? '';

  if (token.startsWith('flowchart') || token === 'graph') {
    return 'flowchart';
  }
  if (token.startsWith('sequence')) {
    return 'sequence';
  }
  if (token.startsWith('gantt')) {
    return 'gantt';
  }
  if (token.startsWith('class')) {
    return 'class';
  }
  if (token.startsWith('state')) {
    return 'state';
  }
  if (token.startsWith('er')) {
    return 'er';
  }
  if (token.startsWith('mindmap')) {
    return 'mindmap';
  }
  if (token.startsWith('pie')) {
    return 'pie';
  }
  return 'diagram';
}
