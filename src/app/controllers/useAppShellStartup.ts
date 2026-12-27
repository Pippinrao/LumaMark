import type { useWorkspaceWorkflow } from '../../features/workspace/useWorkspaceWorkflow';
import { useStartupStore } from '../../features/startup/startupStore';
import type { useAppDocumentModel } from './useAppDocumentModel';
import type { useAppEditorCommands } from './useAppEditorCommands';
import { useDesktopOpenRequests } from './useDesktopOpenRequests';
import { useNewDocumentConfirmation } from './useNewDocumentConfirmation';
import { useStartupExperience } from './useStartupExperience';

type UseAppShellStartupOptions = {
  document: Pick<
    ReturnType<typeof useAppDocumentModel>,
    | 'currentFile'
    | 'dirty'
    | 'fileWorkflow'
    | 'packageSession'
    | 'recoveryDraft'
  >;
  editor: Pick<
    ReturnType<typeof useAppEditorCommands>,
    'editorReady' | 'focusEditor'
  >;
  workspace: ReturnType<typeof useWorkspaceWorkflow>;
};

export function useAppShellStartup({
  document,
  editor,
  workspace,
}: UseAppShellStartupOptions) {
  const desktopOpenRequests = useDesktopOpenRequests({
    dirty: document.dirty,
    editorReady: editor.editorReady,
    onOpened: (path) => {
      useStartupStore.getState().setLastSession({ kind: 'file', path });
      useStartupStore.getState().setStartScreenOpen(false);
    },
    openPath: document.fileWorkflow.openPath,
    openPathAfterDiscard: document.fileWorkflow.openPathAfterDiscard,
    recoveryChecked: document.recoveryDraft.recoveryChecked,
    recoveryPending: Boolean(document.recoveryDraft.pendingRecoveryDraft),
  });
  const startup = useStartupExperience({
    currentFilePath: document.currentFile?.path ?? null,
    currentPackagePath: document.packageSession?.zipPath ?? null,
    dirty: document.dirty,
    desktopOpenRequests,
    editorReady: editor.editorReady,
    focusEditor: editor.focusEditor,
    fileWorkflow: document.fileWorkflow,
    recoveryDraft: document.recoveryDraft,
    workspace,
  });
  const newDocumentConfirmation = useNewDocumentConfirmation({
    createNewDocument: document.fileWorkflow.createNewDocument,
    dirty: document.dirty,
    focusEditor: editor.focusEditor,
    openFile: startup.openFile,
    openFileAfterDiscard: startup.openFileAfterDiscard,
    openRecentFile: startup.openRecentFile,
    openRecentFileAfterDiscard: startup.openRecentFileAfterDiscard,
    startupVisible: startup.visible,
  });

  return {
    desktopOpenRequests,
    newDocumentConfirmation,
    startup,
  };
}
