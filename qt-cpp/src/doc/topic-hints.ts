
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Uri,
  Range,
  // SymbolKind,
  Position as Pos,
  Location as Loc,
  LocationLink as LocLink,
  TextDocument as TextDoc,
  DocumentSymbol as DocSymbol,
  SemanticTokens,
  SemanticTokensLegend
} from 'vscode';

export interface TopicHintsData {
  doc: {
    line: string;
    word: string;
  },

  declPath: DocSymbol[];
  typePath: DocSymbol[];
  semanticTokens: {
    type: string;
    modifiers: string[];
  }
};

// export class TopicHints {
//   constructor(private readonly _data: TopicHintsData) {}

//   public toString() {
//     const brief = (s: DocSymbol): object => ({
//       name: s.name,
//       kind: SymbolKind[s.kind],
//       tags: s.tags,
//     });

//     return JSON.stringify({
//       def: this._data.declPath.map(brief),
//       typeDef: this._data.typePath.map(brief),
//       semantic: this._data.semanticTokens
//     }, null, 2);
//   }
// }

export async function buildTopicHints(doc: TextDoc, pos: Pos) {
  const loc = new Loc(doc.uri, pos);

  const def = await findDefinitionPath(loc, 'def');
  const typeDef = await findDefinitionPath(loc, 'typedef');
  const semantic = await readTokenAt(loc.uri, pos);

  const r = doc.getWordRangeAtPosition(pos);

  return {
    doc: {
      line: doc.lineAt(pos.line).text,
      word: r ? doc.getText(r) : ''
    },
    declPath: def ?? [],
    typePath: typeDef ?? [],
    semanticTokens: {
      type: semantic?.foundType ?? '',
      modifiers: semantic?.foundModifiers ?? []
    }
  } as TopicHintsData;
}

// symbol
async function findDefinitionPath(cursor: Loc, what: 'def' | 'typedef') {
  const def = await locateDefinition(cursor, what);
  if (!def) {
    return undefined;
  }

  const tree = await readSymbolTree(def.uri) ?? [];
  return treePathAt(tree, def.range.start);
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

async function readSymbolTree(uri: Uri) {
  return await commands.executeCommand<DocSymbol[] | undefined>(
    'vscode.executeDocumentSymbolProvider',
    uri
  );
}

function treePathAt(symbols: DocSymbol[], pos: Pos): DocSymbol[] {
  const hit = symbols.find((s) => s.range.contains(pos));
  return hit ? [hit, ...treePathAt(hit.children, pos)] : [];
}

// semantic tokens

export async function readTokenAt(uri: Uri, pos: Pos) {
  const exec = <T>(cmd: string) => commands.executeCommand<T>(cmd, uri);

  const cmdTokens = 'vscode.provideDocumentSemanticTokens';
  const cmdLegend = 'vscode.provideDocumentSemanticTokensLegend';
  const tokens = await exec<SemanticTokens | undefined>(cmdTokens);
  const legend = await exec<SemanticTokensLegend | undefined>(cmdLegend);
  if (!tokens || !legend) {
    return undefined;
  }

  const d = tokens.data;
  let start = new Pos(0, 0);

  for (let i = 0; i < d.length; i += 5) {
    const [dLine, dChar, length, type, mods] = d.subarray(i, i + 5);
    if (dLine === undefined || dChar === undefined || length === undefined
      || type === undefined || mods === undefined) {
      break;
    }

    start = (dLine === 0)
      ? start.translate(0, dChar)
      : start.with(start.line + dLine, dChar);

    const r = new Range(start, start.translate(0, length));

    if (r.contains(pos)) {
      const foundType = legend.tokenTypes[type];
      const foundModifiers = legend.tokenModifiers
        .filter((_, b) => mods & (1 << b));

      if (foundType) {
        return { foundType, foundModifiers };
      }
    }
  }

  return undefined;
}
