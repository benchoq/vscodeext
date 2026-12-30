
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Location as Loc,
  LocationLink as LocLink,
  DocumentSymbol as Symbol,
} from 'vscode';
import { SourceOutline } from './source-outline';

type Maybe<T> = Promise<T | undefined>;
type ProviderKind = 'def' | 'decl' | 'typedef';
const providerCmds: Record<ProviderKind, string> = {
  def: 'vscode.executeDefinitionProvider',
  decl: 'vscode.executeDeclarationProvider',
  typedef: 'vscode.executeTypeDefinitionProvider'
};

// symbol
export async function findSymbolPath(loc: Loc): Maybe<Symbol[]> {
  const outline = await SourceOutline.build(loc.uri);
  return outline?.pathTo(loc.range.start);
}

export async function findSymbolPathVia(kind: ProviderKind, loc: Loc): Maybe<Symbol[]> {
  const symbolLoc = await execProvider(kind, loc);
  return symbolLoc ? findSymbolPath(symbolLoc) : undefined;
}

export async function execProvider(kind: ProviderKind, loc: Loc): Maybe<Loc> {
  const all = await commands.executeCommand<Loc[] | LocLink[] | undefined>(
    providerCmds[kind],
    loc.uri,
    loc.range.start
  );

  const first = all?.[0];
  if (!first) {
    return undefined;
  }

  return first instanceof Loc
    ? first
    : new Loc(
      first.targetUri,
      first.targetSelectionRange ?? first.targetRange
    );
}
