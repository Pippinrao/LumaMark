import type { useAppDocumentModel } from './useAppDocumentModel';
import type { useAppEditorCommands } from './useAppEditorCommands';
import { useAppCommandHandlers } from './useAppCommandHandlers';
import type { useReadingAppearanceModel } from './useReadingAppearanceModel';
import type { useSettingsModel } from './useSettingsModel';
import type { useStartupExperience } from './useStartupExperience';
import type { useUpdateModel } from './useUpdateModel';

type UseAppShellCommandHandlersOptions = {
  document: Pick<
    ReturnType<typeof useAppDocumentModel>,
    'exportModel' | 'fileWorkflow' | 'packageWorkflow'
  >;
  editor: Pick<
    ReturnType<typeof useAppEditorCommands>,
    | 'copy'
    | 'copyTable'
    | 'cut'
    | 'deleteImageReference'
    | 'deleteSelection'
    | 'deleteTable'
    | 'focusEditor'
    | 'getEditState'
    | 'insertLocalImages'
    | 'openSearch'
    | 'paste'
    | 'redo'
    | 'runFormat'
    | 'selectAll'
    | 'setDisplayMode'
    | 'toggleDisplayMode'
    | 'undo'
  >;
  editorAvailable: boolean;
  exitFocusMode: () => void;
  fileOpening: boolean;
  newDocument: () => void;
  openAbout: () => void;
  openCommandPalette: () => void;
  openFile: () => void;
  openSettings: () => void;
  openTableSizePicker: () => void;
  packageView: boolean;
  readingAppearance: Pick<
    ReturnType<typeof useReadingAppearanceModel>,
    'resetZoom'
  >;
  settings: Pick<
    ReturnType<typeof useSettingsModel>,
    | 'setLanguage'
    | 'setTheme'
    | 'toggleLanguage'
    | 'toggleTheme'
  >;
  startup: Pick<
    ReturnType<typeof useStartupExperience>,
    'openWorkspace'
  >;
  toggleFocusMode: () => void;
  toggleSidebar: () => void;
  updates: Pick<ReturnType<typeof useUpdateModel>, 'checkForUpdatesManually'>;
};

export function useAppShellCommandHandlers({
  document,
  editor,
  editorAvailable,
  exitFocusMode,
  fileOpening,
  newDocument,
  openAbout,
  openCommandPalette,
  openFile,
  openSettings,
  openTableSizePicker,
  packageView,
  readingAppearance,
  settings,
  startup,
  toggleFocusMode,
  toggleSidebar,
  updates,
}: UseAppShellCommandHandlersOptions) {
  return useAppCommandHandlers({
    copy: editor.copy,
    copyTable: editor.copyTable,
    cut: editor.cut,
    deleteImageReference: editor.deleteImageReference,
    deleteSelection: editor.deleteSelection,
    deleteTable: editor.deleteTable,
    editorAvailable,
    exitFocusMode,
    exportHtml: () => {
      document.exportModel.exportHtml();
    },
    exportPackage: () => {
      document.exportModel.exportPackage();
    },
    exportPdf: () => {
      document.exportModel.exportPdf();
    },
    fileOpening,
    focusEditor: editor.focusEditor,
    getEditState: editor.getEditState,
    insertImage: () => {
      void editor.insertLocalImages();
    },
    newDocument,
    openAbout,
    checkForUpdates: updates.checkForUpdatesManually,
    openCommandPalette,
    openFile,
    openSearch: editor.openSearch,
    openSettings,
    openTableSizePicker,
    openWorkspace: () => {
      void startup.openWorkspace();
    },
    packageView,
    paste: editor.paste,
    redo: editor.redo,
    resetZoom: readingAppearance.resetZoom,
    runFormat: editor.runFormat,
    save: () => {
      void document.fileWorkflow.save();
    },
    saveAs: () => {
      void document.fileWorkflow.saveAs();
    },
    selectAll: editor.selectAll,
    setLanguage: settings.setLanguage,
    setLivePreviewMode: () => editor.setDisplayMode('livePreview'),
    setReadingMode: () => editor.setDisplayMode('reading'),
    setSourceMode: () => editor.setDisplayMode('source'),
    setTheme: settings.setTheme,
    toggleDisplayMode: editor.toggleDisplayMode,
    toggleLanguage: settings.toggleLanguage,
    toggleFocusMode,
    toggleSidebar,
    toggleTheme: settings.toggleTheme,
    undo: editor.undo,
    unpackPackage: () => {
      void document.packageWorkflow.unpackPackage();
    },
  });
}
