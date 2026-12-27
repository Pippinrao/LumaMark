import { useCallback, type RefObject } from 'react';
import type {
  EditorCommandPort,
  EditorEditState,
} from '../../editor/commands/editorCommandPort';

export const unavailableEditorEditState: EditorEditState = {
  canFormat: false,
  canInsert: false,
  canRedo: false,
  canUndo: false,
  clipboardReadAvailable: false,
  clipboardWriteAvailable: false,
  composing: false,
  eligibleFindSelection: false,
  readOnly: true,
  selectionCount: 1,
  selectionEmpty: true,
  selectionLength: 0,
};

export function useAppEditorCapabilityCommands(
  commandPortRef: RefObject<EditorCommandPort | null>,
) {
  const insertTable = useCallback((size?: { cols: number; rows: number }) => {
    return commandPortRef.current?.insertTable(size) ?? false;
  }, [commandPortRef]);

  const insertMermaidTemplate = useCallback(
    (
      template:
        | 'class'
        | 'er'
        | 'flowchart'
        | 'gantt'
        | 'mindmap'
        | 'pie'
        | 'sequence'
        | 'state',
    ) => commandPortRef.current?.insertMermaidTemplate(template) ?? false,
    [commandPortRef],
  );

  const runTableStructure = useCallback(
    (
      range: { col?: number; from: number; row?: number; to: number },
      op: Parameters<EditorCommandPort['runTableStructure']>[1],
    ) => commandPortRef.current?.runTableStructure(range, op) ?? false,
    [commandPortRef],
  );

  const runMermaidBlockAction = useCallback(
    (
      range: { from: number; to: number },
      op: Parameters<EditorCommandPort['runMermaidBlockAction']>[1],
    ) => commandPortRef.current?.runMermaidBlockAction(range, op) ?? false,
    [commandPortRef],
  );

  return {
    insertMermaidTemplate,
    insertTable,
    runMermaidBlockAction,
    runTableStructure,
  };
}
