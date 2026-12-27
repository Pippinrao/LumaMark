import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createCommandShortcutLabels } from '../../features/commands/commandShortcuts';
import { useMediaViewer } from '../../features/media-viewer/useMediaViewer';
import { useWorkspaceWorkflow } from '../../features/workspace/useWorkspaceWorkflow';
import { toAppShellModel } from './toAppShellModel';
import { useAppCommandModels } from './useAppCommandModels';
import { useAppCommandPayloadHandlers } from './useAppCommandPayloadHandlers';
import { useAppDocumentModel } from './useAppDocumentModel';
import { useAppEditorCommands } from './useAppEditorCommands';
import { useCommandPaletteModel } from './useCommandPaletteModel';
import { useEditorContextMenu } from './useEditorContextMenu';
import { useFileTreeContextMenu } from './useFileTreeContextMenu';
import { useFocusMode } from './useFocusMode';
import { useMenuDialogFocus } from './useMenuDialogFocus';
import { useReadingAppearanceModel } from './useReadingAppearanceModel';
import { useSettingsModel } from './useSettingsModel';
import { useAppWindowControls } from './useAppWindowControls';
import { useAppShellStartup } from './useAppShellStartup';
import { useUpdateModel } from './useUpdateModel';
import { useAppShellCommandHandlers } from './useAppShellCommandHandlers';
import { useAppEditorNavigation } from './useAppEditorNavigation';
import { useDocumentCloseController } from '../../features/file-actions/useDocumentCloseController';
import { useAppStore } from '../stores/appStore';

export function useAppShellModel() {
  const { t } = useTranslation();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [tableSizePickerOpen, setTableSizePickerOpen] = useState(false);
  const updates = useUpdateModel();
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const commandPalette = useCommandPaletteModel(runPaletteInvocation);
  const openPalette = commandPalette.openPalette;
  const editor = useAppEditorCommands();
  const [editorEditState, setEditorEditState] = useState(() =>
    editor.getEditState(),
  );
  const refreshEditorEditState = useCallback(() => {
    setEditorEditState(editor.getEditState());
  }, [editor]);
  const openCommandPalette = useCallback(() => {
    refreshEditorEditState();
    openPalette();
  }, [openPalette, refreshEditorEditState]);
  const mediaViewer = useMediaViewer(editor.focusEditor);
  const settings = useSettingsModel();
  const setEditorDisplayMode = editor.setDisplayMode;
  const applyDefaultDisplayMode = useCallback(() => {
    setEditorDisplayMode(settings.defaultDisplayMode);
  }, [setEditorDisplayMode, settings.defaultDisplayMode]);
  const document = useAppDocumentModel(
    editor.documentPortRef,
    editor.editorReady,
    editor.refreshLocalImage,
    applyDefaultDisplayMode,
  );
  const navigation = useAppEditorNavigation(document, editor);
  const readingAppearance = useReadingAppearanceModel(editor.focusEditor);
  const { openAbout, openSettings, restoreDialogFocus } = useMenuDialogFocus({
    setAboutOpen,
    setSettingsOpen: settings.setSettingsOpen,
  });
  const documentClose = useDocumentCloseController({
    currentFilePath: document.currentFile?.path ?? null,
    flushAutosave: document.autosave.flush,
    getSession: () => {
      const state = useAppStore.getState();
      return {
        dirty: state.dirty,
        hasPersistedPath: state.currentFile !== null,
        revision: state.dirtyRevision,
      };
    },
    readDocumentText: () => editor.documentPortRef.current?.getText() ?? '',
    save: document.fileWorkflow.save,
  });
  const windowControls = useAppWindowControls(
    settings.flushPendingWrites,
    settings.setSettingsOpen,
    undefined,
    documentClose.prepareClose,
  );
  const workspace = useWorkspaceWorkflow({
    openDocumentPath: document.fileWorkflow.openPath,
    status: document.status,
  });
  const { desktopOpenRequests, newDocumentConfirmation, startup } =
    useAppShellStartup({
      document,
      editor,
      workspace,
    });
  const shortcuts = useMemo(
    () => createCommandShortcutLabels(globalThis.navigator.userAgent),
    [],
  );
  const { exitFocusMode, focusMode, toggleFocusMode } = useFocusMode({
    focusEditor: editor.focusEditor,
    initialFocusMode: settings.focusModeOnStartup,
    setSidebarOpen,
    sidebarOpen,
  });
  const commandHandlers = useAppShellCommandHandlers({
    document,
    editor,
    editorAvailable: !startup.visible,
    exitFocusMode,
    fileOpening: document.fileWorkflow.fileOpening,
    newDocument: startup.visible
      ? startup.newDocument
      : newDocumentConfirmation.requestNewDocument,
    openAbout,
    openCommandPalette,
    openFile: newDocumentConfirmation.requestOpenFile,
    openSettings,
    openTableSizePicker: () => setTableSizePickerOpen(true),
    packageView: document.packageSession !== null,
    readingAppearance,
    settings,
    startup,
    toggleFocusMode,
    toggleSidebar,
    updates,
  });
  const editorContextMenu = useEditorContextMenu({
    editorAvailable: !startup.visible,
    getEditState: editor.getEditState,
    insertMermaidTemplate: editor.insertMermaidTemplate,
    navigateLinkHref: navigation.navigateLinkHref,
    runMermaidBlockAction: editor.runMermaidBlockAction,
    runTableStructure: editor.runTableStructure,
    shortcuts,
  });
  const fileTreeContextMenu = useFileTreeContextMenu({
    focusEditor: editor.focusEditor,
    openCreatedFile: document.fileWorkflow.openPathAfterDiscard,
    requestUnsavedAction: newDocumentConfirmation.requestAction,
    markOpenDocumentRemoved: document.fileWorkflow.markOpenDocumentRemoved,
    retargetOpenDocument: document.fileWorkflow.retargetOpenDocument,
    workspace,
  });
  const payloadHandlers = useAppCommandPayloadHandlers(
    editorContextMenu.payloadHandlers,
    fileTreeContextMenu.payloadHandlers,
    newDocumentConfirmation.requestOpenRecentFile,
    document.fileWorkflow.fileOpening,
  );
  const commandModels = useAppCommandModels({
    editorDisplayMode: editor.editorDisplayMode,
    editorAvailable: !startup.visible,
    editorState: editorEditState,
    fileOpening: document.fileWorkflow.fileOpening,
    focusMode,
    handlers: commandHandlers,
    language: settings.language,
    packageView: document.packageSession !== null,
    payloadHandlers,
    recentFiles: document.recentFiles,
    shortcuts,
    sidebarOpen,
    t,
    theme: settings.theme,
  });
  function runPaletteInvocation(
    invocation: Parameters<typeof commandModels.runMenuInvocation>[0],
  ) {
    commandModels.runMenuInvocation(invocation);
  }

  return toAppShellModel({
    aboutOpen,
    tableSizePickerOpen,
    setTableSizePickerOpen,
    commandModels,
    commandPalette,
    desktopOpenRequests,
    document,
    documentClose,
    editor,
    editorContextMenu,
    fileTreeContextMenu,
    focusMode,
    mediaViewer,
    navigation,
    newDocumentConfirmation,
    readingAppearance,
    refreshEditorEditState,
    restoreDialogFocus,
    setAboutOpen,
    setSidebarOpen,
    settings,
    sidebarOpen,
    startup,
    t,
    toggleFocusMode,
    updates,
    windowControls,
    workspace,
  });
}
