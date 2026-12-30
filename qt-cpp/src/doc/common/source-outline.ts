// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  workspace,
  Uri,
  Disposable,
  TextDocument,
  Position as Pos,
  DocumentSymbol as DocSymbol,
} from 'vscode';

type Maybe<T> = Promise<T | undefined>;
const cache = new Map<string, Maybe<SourceOutline>>();
const MaxEntries = 50;

export function initSourceOutlineCache(): Disposable[] {
  const evict = (doc: TextDocument) => cache.delete(doc.uri.toString());
  return [
    workspace.onDidChangeTextDocument((e) => evict(e.document)),
    workspace.onDidCloseTextDocument(evict),
    { dispose: () => { cache.clear(); } }
  ];
}

export class SourceOutline {
  private constructor(private readonly _topLevels: DocSymbol[]) {}

  public pathTo(pos: Pos): DocSymbol[] {
    return findPathRecursively(this._topLevels, pos);
  }

  static async build(docUri: Uri): Maybe<SourceOutline> {
    const key = docUri.toString();
    const cached = cache.get(key);

    if (cached) {
      // mark as most recently used
      cache.delete(key);
      cache.set(key, cached);
      return cached;
    }

    const pending = SourceOutline._load(docUri);
    cache.set(key, pending);

    if (cache.size > MaxEntries) {
      const v = cache.keys().next().value;
      if (v) {
        cache.delete(v);
      }
    }

    // don't keep failed or empty results
    const discard = () => {
      if (cache.get(key) === pending) {
        cache.delete(key);
      }
    };

    pending.then((outline) => {
      if (!outline?._topLevels.length) {
        discard();
      }
    }, discard);

    return pending;
  }

  private static async _load(docUri: Uri) {
    const topLevels = await commands.executeCommand<DocSymbol[] | undefined>(
      'vscode.executeDocumentSymbolProvider',
      docUri
    );

    return topLevels ? new SourceOutline(topLevels) : undefined;
  }
}

// helpers
function findPathRecursively(symbols: DocSymbol[], pos: Pos): DocSymbol[] {
  const hit = symbols.find((s) => s.range.contains(pos));
  return hit
    ? [hit, ...findPathRecursively(hit.children, pos)]
    : [];
}
