import { describe, expect, it } from 'vitest';
import {
  detectMermaidDiagramKind,
  mermaidTemplateSource,
} from './mermaidTemplates';
import { formatMermaidError } from './formatMermaidError';
import { mermaidThemeVariables } from './mermaidTheme';

describe('mermaid templates and theme helpers', () => {
  it('returns a flowchart skeleton and detects diagram kinds', () => {
    expect(mermaidTemplateSource('flowchart')).toContain('flowchart TD');
    expect(detectMermaidDiagramKind('sequenceDiagram\nA->>B: Hi')).toBe(
      'sequence',
    );
  });

  it('strips stack noise from Mermaid parse errors', () => {
    expect(
      formatMermaidError(
        new Error('Parse error on line 2\nat foo (bar.js:1:1)\nExpecting XYZ'),
      ),
    ).toBe('Parse error on line 2\nExpecting XYZ');
  });

  it('provides distinct light and dark theme variables', () => {
    expect(mermaidThemeVariables('default').primaryColor).not.toBe(
      mermaidThemeVariables('dark').primaryColor,
    );
  });
});
