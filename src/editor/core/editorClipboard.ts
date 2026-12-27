export type EditorClipboardWriter = (text: string) => Promise<void>;

let clipboardWriter: EditorClipboardWriter | null = null;

export function setEditorClipboardWriter(
  writer: EditorClipboardWriter | null,
): void {
  clipboardWriter = writer;
}

export async function writeEditorClipboardText(text: string): Promise<void> {
  if (!clipboardWriter) {
    throw new Error('The text clipboard is unavailable.');
  }

  await clipboardWriter(text);
}
