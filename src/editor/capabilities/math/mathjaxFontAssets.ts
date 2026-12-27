const fontModules = import.meta.glob<string>(
  '../../../../node_modules/@mathjax/mathjax-newcm-font/chtml/woff2/*.woff2',
  {
    eager: true,
    import: 'default',
    query: '?url&no-inline',
  },
);

export const bundledNewcmFontUrls: Readonly<Record<string, string>> =
  Object.fromEntries(
    Object.entries(fontModules).map(([modulePath, url]) => [
      modulePath.slice(modulePath.lastIndexOf('/') + 1),
      url,
    ]),
  );

const bundledNewcmFontFileNames = new Map<string, string>(
  Object.entries(bundledNewcmFontUrls).flatMap(([fileName, url]) => {
    const bundledFileName = fontFileNameFromUrl(url);
    return bundledFileName === fileName
      ? [[fileName, fileName]]
      : [
          [fileName, fileName],
          [bundledFileName, fileName],
        ];
  }),
);

const preloadedNewcmFontBlobUrls = new Map<string, string>();
let bundledNewcmFontPreload: Promise<void> | undefined;

export function rewriteNewcmFontUrls(stylesheet: string): string {
  return rewriteStylesheetUrls(stylesheet, (fileName) => {
    const originalFileName = resolveNewcmFontFileName(fileName);
    return originalFileName
      ? bundledNewcmFontUrls[originalFileName]
      : undefined;
  });
}

export function applyPreloadedNewcmFontUrls(stylesheet: string): string {
  if (preloadedNewcmFontBlobUrls.size === 0) {
    return stylesheet;
  }

  return rewriteStylesheetUrls(stylesheet, (fileName) => {
    const originalFileName = resolveNewcmFontFileName(fileName) ?? fileName;
    return preloadedNewcmFontBlobUrls.get(originalFileName);
  });
}

export function preloadBundledNewcmFonts(): Promise<void> {
  bundledNewcmFontPreload ??= (async () => {
    if (typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') {
      return;
    }

    const loaded = new Map<string, string>();
    try {
      await Promise.all(
        Object.entries(bundledNewcmFontUrls).map(async ([fileName, url]) => {
          const response = await fetch(url);
          if (!response.ok) {
            throw new Error(`Failed to preload NewCM font: ${url}`);
          }
          const buffer = await response.arrayBuffer();
          loaded.set(
            fileName,
            URL.createObjectURL(new Blob([buffer], { type: 'font/woff2' })),
          );
        }),
      );
    } catch (error) {
      for (const blobUrl of loaded.values()) {
        URL.revokeObjectURL(blobUrl);
      }
      bundledNewcmFontPreload = undefined;
      throw error;
    }

    preloadedNewcmFontBlobUrls.clear();
    for (const [fileName, blobUrl] of loaded) {
      preloadedNewcmFontBlobUrls.set(fileName, blobUrl);
    }
  })();
  return bundledNewcmFontPreload;
}

function resolveNewcmFontFileName(fileName: string): string | undefined {
  const mapped = bundledNewcmFontFileNames.get(fileName);
  if (mapped) {
    return mapped;
  }

  const unhashedFileName = fileName.replace(
    /-[A-Za-z0-9_-]{8}(?=\.woff2$)/u,
    '',
  );
  return unhashedFileName !== fileName &&
    Object.hasOwn(bundledNewcmFontUrls, unhashedFileName)
    ? unhashedFileName
    : undefined;
}

function fontFileNameFromUrl(url: string): string {
  const separator = Math.max(url.lastIndexOf('/'), url.lastIndexOf('\\'));
  return url.slice(separator + 1).replace(/[?#].*$/u, '');
}

function rewriteStylesheetUrls(
  stylesheet: string,
  resolveUrl: (fileName: string) => string | undefined,
): string {
  let cursor = 0;
  let rewritten = '';

  while (cursor < stylesheet.length) {
    const start = stylesheet.indexOf('url(', cursor);
    if (start === -1) {
      rewritten += stylesheet.slice(cursor);
      break;
    }

    const end = stylesheet.indexOf(')', start + 4);
    if (end === -1) {
      rewritten += stylesheet.slice(cursor);
      break;
    }

    rewritten += stylesheet.slice(cursor, start);
    const rawUrl = stylesheet.slice(start + 4, end).trim();
    const firstCharacter = rawUrl.at(0);
    const unquotedUrl =
      (firstCharacter === '"' || firstCharacter === "'") &&
      rawUrl.at(-1) === firstCharacter
        ? rawUrl.slice(1, -1)
        : rawUrl;
    const fileName = fontFileNameFromUrl(unquotedUrl);
    const resolvedUrl = resolveUrl(fileName);

    rewritten += resolvedUrl
      ? `url("${resolvedUrl}")`
      : stylesheet.slice(start, end + 1);
    cursor = end + 1;
  }

  return rewritten;
}
