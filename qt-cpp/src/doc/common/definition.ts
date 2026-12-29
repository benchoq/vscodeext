
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Location as Loc,
  LocationLink as LocLink
} from 'vscode';
import { SourceOutline } from './source-outline';

type DefinitionKind = 'def' | 'decl' | 'typedef';

const providerCmds: Record<DefinitionKind, string> = {
  def: 'vscode.executeDefinitionProvider',
  decl: 'vscode.executeDeclarationProvider',
  typedef: 'vscode.executeTypeDefinitionProvider'
};

// symbol
export async function findDefinitionPath(cursor: Loc, what: DefinitionKind) {
  const def = await locateDefinition(cursor, what);
  return def ? findSymbolPath(def) : undefined;
}

export async function findSymbolPath(loc: Loc) {
  const outline = await SourceOutline.build(loc.uri);
  return outline?.pathTo(loc.range.start);
}

export async function locateDefinition(cursor: Loc, what: DefinitionKind) {
  const all = await commands.executeCommand<Loc[] | LocLink[] | undefined>(
    providerCmds[what],
    cursor.uri,
    cursor.range.start
  );

  const loc = all?.[0];
  if (!loc) {
    return undefined;
  }

  return loc instanceof Loc
    ? loc
    : new Loc(
      loc.targetUri,
      loc.targetSelectionRange ?? loc.targetRange
    );
}
