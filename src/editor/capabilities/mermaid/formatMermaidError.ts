export function formatMermaidError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Mermaid render failed';

  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith('at ') &&
        !/^https?:\/\//.test(line),
    )
    .slice(0, 6)
    .join('\n');
}
