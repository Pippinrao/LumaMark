import { describe, expect, it, vi } from 'vitest';
import { createUpdateStore } from './updateStore';
import type { UpdateCheckOutcome } from '../../services/updater/updaterService';

function availableOutcome(overrides?: {
  download?: Extract<UpdateCheckOutcome, { kind: 'available' }>['download'];
  install?: Extract<UpdateCheckOutcome, { kind: 'available' }>['install'];
}): Extract<UpdateCheckOutcome, { kind: 'available' }> {
  return {
    kind: 'available',
    version: '0.2.17',
    notes: 'Notes',
    download: overrides?.download ?? vi.fn(async () => ({ kind: 'downloaded' as const })),
    install: overrides?.install ?? vi.fn(async () => ({ kind: 'installed' as const })),
  };
}

describe('update store', () => {
  it('opens the dialog when an update is available during automatic checks', async () => {
    const check = vi.fn(async (): Promise<UpdateCheckOutcome> => availableOutcome());
    const store = createUpdateStore({
      check,
      currentVersion: '0.2.16',
    });

    await store.getState().checkForUpdates();

    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      notes: 'Notes',
      status: 'available',
      version: '0.2.17',
    });
  });

  it('does not open the dialog when an automatic check fails', async () => {
    const check = vi.fn(async (): Promise<UpdateCheckOutcome> => ({
      kind: 'failed',
      code: 'update.checkFailed',
      message: 'offline',
    }));
    const store = createUpdateStore({
      check,
      currentVersion: '0.2.16',
    });

    await store.getState().checkForUpdates();
    expect(store.getState()).toMatchObject({
      dialogOpen: false,
      status: 'error',
      errorCode: 'update.checkFailed',
      errorMessage: 'offline',
    });
  });

  it('opens the dialog when a manual check fails so the error stays visible', async () => {
    const check = vi.fn(async (): Promise<UpdateCheckOutcome> => ({
      kind: 'failed',
      code: 'update.checkFailed',
      message: 'offline',
    }));
    const store = createUpdateStore({
      check,
      currentVersion: '0.2.16',
    });

    await store.getState().checkForUpdates({ openDialog: true });
    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      status: 'error',
      errorCode: 'update.checkFailed',
      errorMessage: 'offline',
    });
  });

  it('does not open the dialog when a manual check reports the app is up to date', async () => {
    const check = vi.fn(async (): Promise<UpdateCheckOutcome> => ({
      kind: 'upToDate',
    }));
    const store = createUpdateStore({
      check,
      currentVersion: '0.3.72',
    });

    await store.getState().checkForUpdates({ openDialog: true });
    expect(store.getState()).toMatchObject({
      dialogOpen: false,
      status: 'upToDate',
    });
  });

  it('keeps the dialog hidden while a manual check is still running', async () => {
    let resolveCheck: (outcome: UpdateCheckOutcome) => void = () => {};
    const check = vi.fn(
      () =>
        new Promise<UpdateCheckOutcome>((resolve) => {
          resolveCheck = resolve;
        }),
    );
    const store = createUpdateStore({
      check,
      currentVersion: '0.3.72',
    });

    const pending = store.getState().checkForUpdates({ openDialog: true });
    expect(store.getState()).toMatchObject({
      dialogOpen: false,
      status: 'checking',
    });

    resolveCheck({ kind: 'upToDate' });
    await pending;
    expect(store.getState()).toMatchObject({
      dialogOpen: false,
      status: 'upToDate',
    });
  });

  it('opens the dialog when an update is available during a manual check', async () => {
    const store = createUpdateStore({
      check: vi.fn(async (): Promise<UpdateCheckOutcome> => availableOutcome()),
      currentVersion: '0.3.72',
    });

    await store.getState().checkForUpdates({ openDialog: true });
    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      status: 'available',
      version: '0.2.17',
    });
  });

  it('downloads in the background and reopens progress without checking again', async () => {
    let reportProgress:
      | ((progress: { contentLength: number | null; downloaded: number }) => void)
      | undefined;
    let finishDownload: (() => void) | undefined;
    const download = vi.fn(async (onProgress) => {
      reportProgress = onProgress;
      await new Promise<void>((resolve) => {
        finishDownload = resolve;
      });
      return { kind: 'downloaded' as const };
    });
    const install = vi.fn(async () => ({ kind: 'installed' as const }));
    const check = vi.fn(async (): Promise<UpdateCheckOutcome> =>
      availableOutcome({ download, install }),
    );
    const store = createUpdateStore({
      check,
      currentVersion: '0.2.16',
    });

    await store.getState().checkForUpdates({ openDialog: true });
    const downloadPromise = store.getState().installAvailableUpdate();

    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      status: 'downloading',
    });

    store.getState().closeDialog();
    reportProgress?.({ contentLength: 100, downloaded: 40 });

    expect(store.getState()).toMatchObject({
      dialogOpen: false,
      progress: { contentLength: 100, downloaded: 40 },
      status: 'downloading',
    });

    await store.getState().checkForUpdates({ openDialog: true });

    expect(check).toHaveBeenCalledOnce();
    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      progress: { contentLength: 100, downloaded: 40 },
      status: 'downloading',
    });

    finishDownload?.();
    await downloadPromise;

    expect(install).not.toHaveBeenCalled();
    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      status: 'readyToInstall',
    });
  });

  it('installs only after the downloaded update is confirmed', async () => {
    const download = vi.fn(async (onProgress) => {
      onProgress({ contentLength: 50, downloaded: 50 });
      return { kind: 'downloaded' as const };
    });
    const install = vi.fn(async () => ({ kind: 'installed' as const }));
    const store = createUpdateStore({
      check: vi.fn(async (): Promise<UpdateCheckOutcome> =>
        availableOutcome({ download, install }),
      ),
      currentVersion: '0.2.16',
    });

    await store.getState().checkForUpdates({ openDialog: true });
    await store.getState().installAvailableUpdate();
    expect(install).not.toHaveBeenCalled();
    expect(store.getState().status).toBe('readyToInstall');

    store.getState().closeDialog();
    await store.getState().checkForUpdates({ openDialog: true });
    await store.getState().installAvailableUpdate();

    expect(install).toHaveBeenCalledOnce();
    expect(store.getState()).toMatchObject({
      dialogOpen: true,
      status: 'installing',
    });
  });
});
