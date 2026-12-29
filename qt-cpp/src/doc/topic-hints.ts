
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Position as Pos,
  Location as Loc,
  LocationLink as LocLink,
  TextDocument as TextDoc,
  DocumentSymbol as DocSymbol,
} from 'vscode';
import {
  type SemanticTokenInfo,
  readSemanticTokenAt
} from './semantic-tokens';
import { SourceFileOutline } from './outline';

interface CursorTexts {
  line: string;
  word: string;
}

export interface TopicHints {
  cursor: CursorTexts;
  declPath: DocSymbol[];
  typePath: DocSymbol[];
  semantic: SemanticTokenInfo;
};

export async function buildTopicHints(doc: TextDoc, pos: Pos) {
  const r = doc.getWordRangeAtPosition(pos);
  const loc = new Loc(doc.uri, pos);

  const declPath = await findDefinitionPath(loc, 'def') ?? [];
  const typePath = await findDefinitionPath(loc, 'typedef') ?? [];
  const semantic = await readSemanticTokenAt(loc.uri, pos)
    ?? { type: '', modifiers: [] };

  return {
    cursor: {
      line: doc.lineAt(pos.line).text,
      word: r ? doc.getText(r) : ''
    },
    declPath,
    typePath,
    semantic
  } as TopicHints;
}

// symbol
async function findDefinitionPath(cursor: Loc, what: 'def' | 'typedef') {
  const def = await locateDefinition(cursor, what);
  if (!def) {
    return undefined;
  }

  const outline = await SourceFileOutline.build(def.uri);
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
