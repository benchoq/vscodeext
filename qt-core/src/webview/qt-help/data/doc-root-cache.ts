// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { type DocRootInfo } from '@/webview/shared/qt-help';
import { DocRoot } from './doc-root';

interface Entry {
  root: Promise<DocRoot>;
  users: number;
  evicted: boolean;
}

// The .qch files of a doc root are loaded into memory whole (about 100 MB for
// Qt 6.10), so only the doc roots used last are kept. An evicted doc root is
// disposed of once nobody uses it.
export class DocRootCache {
  // Keyed by 'DocRootInfo.fsPath', least recently used first
  private readonly _entries = new Map<string, Entry>();

  constructor(
    private readonly _sqlDistPath: string,
    private readonly _capacity = 2
  ) {}

  public async use<T>(
    info: DocRootInfo,
    fn: (root: DocRoot) => T | Promise<T>
  ): Promise<T> {
    const entry = this._acquire(info);

    try {
      const root = await entry.root.catch((e: unknown) => {
        // Do not keep a doc root that failed to load
        if (this._entries.get(info.fsPath) === entry) {
          this._entries.delete(info.fsPath);
        }

        throw e;
      });

      return await fn(root);
    } finally {
      entry.users--;
      this._disposeIfUnused(entry);
    }
  }

  public dispose() {
    for (const entry of this._entries.values()) {
      entry.evicted = true;
      this._disposeIfUnused(entry);
    }

    this._entries.clear();
  }

  private _acquire(info: DocRootInfo) {
    const key = info.fsPath;
    const entry = this._entries.get(key) ?? {
      root: DocRoot.load(info, this._sqlDistPath),
      users: 0,
      evicted: false
    };

    // Move to the end as the most recently used
    this._entries.delete(key);
    this._entries.set(key, entry);
    entry.users++;

    this._evictOverCapacity();
    return entry;
  }

  private _evictOverCapacity() {
    for (const [key, entry] of this._entries) {
      if (this._entries.size <= this._capacity) {
        break;
      }

      this._entries.delete(key);
      entry.evicted = true;
      this._disposeIfUnused(entry);
    }
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  private _disposeIfUnused(entry: Entry) {
    if (entry.evicted && entry.users === 0) {
      void entry.root.then(
        (root) => {
          root.dispose();
        },
        () => {
          // Failed to load, so there is nothing to dispose of
        }
      );
    }
  }
}
