
// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Uri,
  Range,
  Position,
  SemanticTokens,
  SemanticTokensLegend
} from 'vscode';

export interface SemanticTokenInfo {
  type: string;
  modifiers: string[];
}

const cmdTokens = 'vscode.provideDocumentSemanticTokens';
const cmdLegend = 'vscode.provideDocumentSemanticTokensLegend';

export async function readSemanticTokenAt(uri: Uri, pos: Position) {
  const exec = <T>(cmd: string) => commands.executeCommand<T>(cmd, uri);

  const tokens = await exec<SemanticTokens | undefined>(cmdTokens);
  const legend = await exec<SemanticTokensLegend | undefined>(cmdLegend);
  if (!tokens || !legend) {
    return undefined;
  }

  const chunk = 5;
  const data = tokens.data;
  let start = new Position(0, 0);

  for (let i = 0; i < data.length; i += chunk) {
    const [dLine, dChar, length, type, mods] = data.subarray(i, i + chunk);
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
        return {
          type: foundType,
          modifiers: foundModifiers
        } as SemanticTokenInfo;
      }
    }
  }

  return undefined;
}
