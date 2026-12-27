import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  createFileTreeContextMenuModels,
  type FileTreeContextTarget,
} from '../../features/commands/createCommandModels';
import type {
  CommandMenuNode,
  CommandPayloadHandlerMap,
} from '../../features/commands/commandTypes';
import { areWatchedPathsEqual } from '../../features/file-actions/useExternalFileWatch';
import {
  runRetargetOpenDocumentMutation,
  type RetargetOpenDocument,
  type RetargetOpenDocumentCall,
  type RetargetOpenDocumentOutcome,
} from '../../features/file-actions/useFileWorkflow';
import type { FileTreeMutationRequest } from '../../features/file-tree/FileTreeMutationDialog';
import type { WorkspaceWorkflow } from '../../features/workspace/useWorkspaceWorkflow';
import { writeClipboardText } from '../../services/clipboard/clipboardTextClient';
import { revealPathInOs } from '../../services/opener/openerCommands';
import type { CommandError } from '../../services/tauri/invokeCommand';
import { useAppStore } from '../stores/appStore';

type UseFileTreeContextMenuOptions = {
  focusEditor?: () => void;
  markOpenDocumentRemoved: (path: string) => void;
  openCreatedFile?: (path: string) => Promise<unknown>;
  requestUnsavedAction?: (action: () => void) => void;
  retargetOpenDocument: RetargetOpenDocument;
  workspace: WorkspaceWorkflow;
};

export type FileTreeContextPayloadHandlers = Pick<
  CommandPayloadHandlerMap,
  | 'fileTreeCopyPath'
  | 'fileTreeCreateDirectory'
  | 'fileTreeCreateFile'
  | 'fileTreeDelete'
  | 'fileTreeRename'
  | 'fileTreeReveal'
>;

export function useFileTreeContextMenu({
  focusEditor,
  markOpenDocumentRemoved,
  openCreatedFile,
  requestUnsavedAction,
  retargetOpenDocument,
  workspace,
}: UseFileTreeContextMenuOptions) {
  const { t } = useTranslation();
  const [mutationRequest, setMutationRequest] =
    useState<FileTreeMutationRequest | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);
  const mutationInFlightRef = useRef(false);
  const returnFocusPathRef = useRef<string | null>(null);
  const focusEditorAfterCreateRef = useRef(false);

  const reportError = useCallback(
    (code: string, messageKey: string) => {
      useAppStore.getState().setLastFileError({
        code,
        message: t(messageKey),
        recoverable: true,
      });
    },
    [t],
  );

  const onCopyPath = useCallback(
    (path: string) => {
      void writeFileTreeClipboardText(path, () => {
        reportError('workspace.copy_path_failed', 'fileTreeError.copyPathFailed');
      });
    },
    [reportError],
  );

  const onReveal = useCallback(
    (path: string) => {
      void revealPathInOs(path, {
        documentPath: useAppStore.getState().currentFile?.path ?? null,
        workspaceRoot: workspace.root?.path ?? null,
      }).then((result) => {
        if (!result.ok) {
          reportError(result.error.code, 'fileTreeError.revealFailed');
        }
      });
    },
    [reportError, workspace.root?.path],
  );

  const onCreateFile = useCallback(
    (parentPath: string) => {
      returnFocusPathRef.current = parentPath;
      setMutationRequest({
        defaultValue: t('contextMenu.defaultFileName'),
        mode: 'createFile',
        parentPath,
      });
    },
    [t],
  );

  const onCreateDirectory = useCallback(
    (parentPath: string) => {
      returnFocusPathRef.current = parentPath;
      setMutationRequest({
        defaultValue: t('contextMenu.defaultFolderName'),
        mode: 'createDirectory',
        parentPath,
      });
    },
    [t],
  );

  const onRename = useCallback(
    (
      path: string,
      currentName: string,
      entryKind: 'directory' | 'file',
    ) => {
      returnFocusPathRef.current = path;
      setMutationRequest({
        defaultValue: currentName,
        entryKind,
        mode: 'rename',
        path,
      });
    },
    [],
  );

  const onDelete = useCallback(
    (
      path: string,
      name: string,
      entryKind: 'directory' | 'file',
    ) => {
      returnFocusPathRef.current = parentPathOf(path) ?? workspace.root?.path ?? null;
      setMutationRequest({ entryKind, mode: 'delete', name, path });
    },
    [workspace.root?.path],
  );

  const payloadHandlers = useMemo<FileTreeContextPayloadHandlers>(
    () => ({
      fileTreeCopyPath: ({ path }) => onCopyPath(path),
      fileTreeCreateDirectory: ({ parentPath }) =>
        onCreateDirectory(parentPath),
      fileTreeCreateFile: ({ parentPath }) => onCreateFile(parentPath),
      fileTreeDelete: ({ entryKind, name, path }) =>
        onDelete(path, name, entryKind),
      fileTreeRename: ({ entryKind, name, path }) =>
        onRename(path, name, entryKind),
      fileTreeReveal: ({ path }) => onReveal(path),
    }),
    [
      onCopyPath,
      onCreateDirectory,
      onCreateFile,
      onDelete,
      onRename,
      onReveal,
    ],
  );

  const confirmMutation = useCallback(
    async (name: string | undefined) => {
      const request = mutationRequest;
      if (!request || mutationInFlightRef.current) {
        return;
      }

      const trimmedName = name?.trim();
      if (request.mode !== 'delete' && !trimmedName) {
        return;
      }

      if (
        request.mode === 'rename' &&
        trimmedName === request.defaultValue
      ) {
        setMutationRequest(null);
        return;
      }

      mutationInFlightRef.current = true;
      setMutationBusy(true);
      let succeeded = false;

      try {
        if (request.mode === 'createFile') {
          const parentPath = request.parentPath;
          const fileName = trimmedName!;
          const createAndOpen = async () => {
            const result = await workspace.createFile(parentPath, fileName);
            if (!result.ok) {
              reportError(
                result.error.code,
                workspaceErrorKey(result.error.code),
              );
              return false;
            }
            const openFile = openCreatedFile ?? workspace.openFile;
            await openFile(result.data.path);
            // Opening the new file owns focus; closing the dialog must not steal it
            // back from the editor by focusing a newly-created tree row.
            returnFocusPathRef.current = null;
            focusEditorAfterCreateRef.current = true;
            return true;
          };

          if (
            useAppStore.getState().dirty &&
            requestUnsavedAction
          ) {
            returnFocusPathRef.current = null;
            succeeded = true;
            requestUnsavedAction(() => {
              void createAndOpen().then((opened) => {
                if (opened) {
                  focusEditor?.();
                }
              });
            });
            return;
          }

          succeeded = await createAndOpen();
          return;
        }

        if (request.mode === 'createDirectory') {
          const result = await workspace.createDirectory(
            request.parentPath,
            trimmedName!,
          );
          if (!result.ok) {
            reportError(result.error.code, workspaceErrorKey(result.error.code));
            return;
          }
          succeeded = true;
          returnFocusPathRef.current = result.data.path;
          return;
        }

        if (request.mode === 'rename') {
          const performRename = async (
            retargetWithinBarrier: RetargetOpenDocumentCall,
          ) => {
            const result = await workspace.renameEntry(
              request.path,
              trimmedName!,
            );
            if (!result.ok) {
              reportError(
                result.error.code,
                workspaceErrorKey(result.error.code),
              );
              return;
            }

            const currentFile = useAppStore.getState().currentFile;
            const retargetedPath = currentFile
              ? request.entryKind === 'directory'
                ? replacePathPrefix(
                    currentFile.path,
                    request.path,
                    result.data.path,
                  )
                : areWatchedPathsEqual(currentFile.path, request.path)
                  ? result.data.path
                  : null
              : null;
            if (retargetedPath) {
              let retargeted: RetargetOpenDocumentOutcome;
              try {
                retargeted = await retargetWithinBarrier(retargetedPath);
              } catch (cause) {
                retargeted = {
                  error: unexpectedCommandError(
                    'document_claim.retarget_failed',
                    'The renamed document could not be retargeted.',
                    cause,
                  ),
                  status: 'failed',
                };
              }
              if (retargeted.status === 'indeterminate') {
                succeeded = true;
                returnFocusPathRef.current = result.data.path;
                return;
              }
              if (retargeted.status === 'failed') {
                let rolledBack: Awaited<
                  ReturnType<WorkspaceWorkflow['renameEntry']>
                >;
                try {
                  rolledBack = await workspace.renameEntry(
                    result.data.path,
                    request.defaultValue,
                  );
                } catch (cause) {
                  rolledBack = {
                    error: unexpectedCommandError(
                      'workspace.rename_failed',
                      'The rename could not be rolled back.',
                      cause,
                    ),
                    ok: false,
                  };
                }
                if (rolledBack.ok) {
                  useAppStore.getState().setLastFileError(retargeted.error);
                  returnFocusPathRef.current = rolledBack.data.path;
                  return;
                }

                let failClosed: RetargetOpenDocumentOutcome;
                try {
                  failClosed = await retargetWithinBarrier(retargetedPath, {
                    expectedCurrentPath: currentFile!.path,
                    failClosedError: retargeted.error,
                  });
                } catch (cause) {
                  failClosed = {
                    error: unexpectedCommandError(
                      'document_claim.fail_closed_failed',
                      'The actual renamed path could not be adopted safely.',
                      cause,
                    ),
                    status: 'failed',
                  };
                }

                if (failClosed.status === 'failed') {
                  useAppStore.getState().setLastFileError(failClosed.error);
                } else if (failClosed.status !== 'failClosed') {
                  useAppStore.getState().setLastFileError(
                    unexpectedCommandError(
                      'document_claim.fail_closed_failed',
                      'The actual renamed path could not be adopted safely.',
                      failClosed,
                    ),
                  );
                } else {
                  reportError(
                    rolledBack.error.code,
                    workspaceErrorKey(rolledBack.error.code),
                  );
                }
                succeeded = true;
                returnFocusPathRef.current = result.data.path;
                return;
              }
            }
            succeeded = true;
            returnFocusPathRef.current = result.data.path;
          };

          await runRetargetOpenDocumentMutation(
            retargetOpenDocument,
            performRename,
          );
          return;
        }

        if (request.mode === 'delete') {
          const result = await workspace.deleteEntry(request.path);
          if (!result.ok) {
            reportError(result.error.code, workspaceErrorKey(result.error.code));
            return;
          }

          const currentFile = useAppStore.getState().currentFile;
          if (
            currentFile &&
            (request.entryKind === 'directory'
              ? pathIsEqualOrDescendant(currentFile.path, request.path)
              : areWatchedPathsEqual(currentFile.path, request.path))
          ) {
            markOpenDocumentRemoved(currentFile.path);
          }
          succeeded = true;
        }
      } finally {
        mutationInFlightRef.current = false;
        setMutationBusy(false);
        if (succeeded) {
          setMutationRequest(null);
        }
      }
    },
    [
      focusEditor,
      markOpenDocumentRemoved,
      mutationRequest,
      openCreatedFile,
      reportError,
      requestUnsavedAction,
      retargetOpenDocument,
      workspace,
    ],
  );

  const returnMutationFocus = useCallback(() => {
    if (focusEditorAfterCreateRef.current) {
      focusEditorAfterCreateRef.current = false;
      focusEditor?.();
      return;
    }

    const path = returnFocusPathRef.current;
    if (!path || typeof document === 'undefined') {
      return;
    }

    const target = Array.from(
      document.querySelectorAll<HTMLElement>('[data-file-tree-path]'),
    ).find((element) => element.dataset.fileTreePath === path);
    target?.focus({ preventScroll: true });
  }, [focusEditor]);

  const getContextMenuNodes = useCallback(
    (target: FileTreeContextTarget): CommandMenuNode[] =>
      createFileTreeContextMenuModels({
        t,
        target,
      }),
    [t],
  );

  return {
    getContextMenuNodes,
    payloadHandlers,
    mutationDialog: {
      busy: mutationBusy,
      cancel: () => {
        if (!mutationInFlightRef.current) {
          setMutationRequest(null);
        }
      },
      confirm: confirmMutation,
      request: mutationRequest,
      returnFocus: returnMutationFocus,
    },
  };
}

async function writeFileTreeClipboardText(
  text: string,
  onFailure: () => void,
): Promise<void> {
  try {
    await writeClipboardText(text);
  } catch {
    onFailure();
  }
}

function workspaceErrorKey(code: string): string {
  switch (code) {
    case 'file.already_exists':
      return 'fileTreeError.alreadyExists';
    case 'file.invalid_path':
      return 'fileError.invalidPath';
    case 'workspace.trash_unavailable':
      return 'fileTreeError.trashUnavailable';
    case 'workspace.invalid_entry_name':
      return 'fileTreeError.invalidName';
    default:
      return 'fileError.operationFailed';
  }
}

function unexpectedCommandError(
  code: string,
  fallbackMessage: string,
  cause: unknown,
): CommandError {
  const message =
    typeof cause === 'object' &&
    cause !== null &&
    'message' in cause &&
    typeof cause.message === 'string'
      ? cause.message
      : fallbackMessage;

  return { code, details: cause, message, recoverable: true };
}

function parentPathOf(path: string): string | null {
  const separatorIndex = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  return separatorIndex > 0 ? path.slice(0, separatorIndex) : null;
}

function pathIsEqualOrDescendant(path: string, parentPath: string): boolean {
  const normalizedPath = normalizePath(path);
  const normalizedParent = normalizePath(parentPath);
  const comparablePath = comparablePathForPlatform(normalizedPath);
  const comparableParent = comparablePathForPlatform(normalizedParent);

  return (
    comparablePath === comparableParent ||
    comparablePath.startsWith(`${comparableParent}/`)
  );
}

function replacePathPrefix(
  path: string,
  previousPrefix: string,
  nextPrefix: string,
): string | null {
  const normalizedPath = normalizePath(path);
  const normalizedPrevious = normalizePath(previousPrefix);

  if (!pathIsEqualOrDescendant(normalizedPath, normalizedPrevious)) {
    return null;
  }

  const suffix = normalizedPath.slice(normalizedPrevious.length).replace(/^\/+/, '');
  if (!suffix) {
    return nextPrefix;
  }

  const separator = nextPrefix.includes('\\') && !nextPrefix.includes('/') ? '\\' : '/';
  return `${nextPrefix.replace(/[\\/]+$/, '')}${separator}${suffix.replaceAll(
    '/',
    separator,
  )}`;
}

function normalizePath(path: string): string {
  return path.replaceAll('\\', '/').replace(/\/+$/, '');
}

function comparablePathForPlatform(path: string): string {
  return /^[a-z]:\//i.test(path) || path.startsWith('//')
    ? path.toLocaleLowerCase('en-US')
    : path;
}
