// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

interface QtLoadArgs {
  qt: {
    entryFunction: unknown;
    containerElements: HTMLElement[];
  },
  arguments?: string[],
  locateFile?: (p: unknown) => string,
  preRun?: [(module: {
    FS: {
      mkdir(path: string): void;
      writeFile(path: string, data: string | Uint8Array): void;
    }
  }) => void]
};

interface QtWindow {
  qtLoad: (_: QtLoadArgs) => Promise<void>,
  qtprofiler_entry: unknown;
}

export async function load(
  ui: HTMLElement,
  dist: string,
  trace: { bytes: Uint8Array } | { files: { path: string; bytes: Uint8Array }[] },
  fileName: string
) {
  const tracePath = `/traces/${fileName}`;
  await loadScript(`${dist}/qtloader.js`);
  await loadScript(`${dist}/qtprofiler.js`);

  const w = window as unknown as QtWindow;
  await w.qtLoad({
    qt: {
      containerElements: [ui],
      entryFunction: w.qtprofiler_entry,
    },
    arguments: ['--embedded', tracePath],
    locateFile: (p) => `${dist}/${p}`,
    preRun: [module => {
      module.FS.mkdir('/traces');
      if ('bytes' in trace) {
        module.FS.writeFile(tracePath, trace.bytes);
        return;
      }

      // A trace folder: recreate it, subfolders included, and open the folder.
      module.FS.mkdir(tracePath);
      for (const f of trace.files) {
        const parts = f.path.split('/');
        let dir = tracePath;
        for (const part of parts.slice(0, -1)) {
          dir = `${dir}/${part}`;
          try { module.FS.mkdir(dir); } catch { /* exists */ }
        }
        module.FS.writeFile(`${tracePath}/${f.path}`, f.bytes);
      }
    }]
  });
}

async function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = reject;
    document.head.append(s);
  });
}
