
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Location as Loc,
  LocationLink as LocLink
} from 'vscode';
import { SourceOutline } from './source-outline';

// symbol
export async function findDefinitionPath(cursor: Loc, what: 'def' | 'typedef') {
  const def = await locateDefinition(cursor, what);
  if (!def) {
    return undefined;
  }

  const outline = await SourceOutline.build(def.uri);
  return outline?.pathTo(def.range.start);
}

// internal
async function locateDefinition(cursor: Loc, what: 'def' | 'typedef') {
  const cmd = what === 'def'
    ? 'vscode.executeDefinitionProvider'
    : 'vscode.executeTypeDefinitionProvider';

  const all = await commands.executeCommand<Loc[] | LocLink[] | undefined>(
    cmd,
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
