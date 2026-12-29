
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Uri,
  Position as Pos,
  DocumentSymbol as DocSymbol
} from 'vscode';

export class SourceFileOutline {
  private constructor(private readonly _topLevels: DocSymbol[]) {}

  public pathTo(pos: Pos): DocSymbol[] {
    return findPathRecursively(this._topLevels, pos);
  }

  static async build(docUri: Uri) {
    const topLevels = await commands.executeCommand<DocSymbol[] | undefined>(
      'vscode.executeDocumentSymbolProvider',
      docUri
    );

    return topLevels ? new SourceFileOutline(topLevels) : undefined;
  }
}

// helpers
function findPathRecursively(symbols: DocSymbol[], pos: Pos): DocSymbol[] {
  const hit = symbols.find((s) => s.range.contains(pos));
  return hit
    ? [hit, ...findPathRecursively(hit.children, pos)]
    : [];
}
