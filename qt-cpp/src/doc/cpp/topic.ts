// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { SymbolKind, DocumentSymbol, Location, Position } from "vscode";
import { type SourceCursor } from "../common/source-cursor";
import { findDefinitionPath, findSymbolPath, locateDefinition } from "../common/definition";
import { type CppDocTopic } from "./types";

const classKinds = [SymbolKind.Class, SymbolKind.Struct];
const scopeKinds = [SymbolKind.Namespace, ...classKinds];
const funcKinds = [SymbolKind.Method, SymbolKind.Function];

const macroAliases = new Map([
  ['signals', 'Q_SIGNALS'],
  ['slots', 'Q_SLOTS'],
  ['emit', 'Q_EMIT']
]);

const keywordRules = [
  {
    pattern: /^(Q|QT|QML)_[A-Z0-9_]+$/,
    toTopic: (w: string) => keywordTopic(w)
  },
  {
    pattern: /^Q[A-Z]\w*$/,
    toTopic: (w: string) => keywordTopic(w)
  },
  {
    pattern: /^(qu?int(8|16|32|64|128|ptr)|qreal|qsizetype|qptrdiff|qu?longlong)$/,
    toTopic: (w: string) => keywordTopic(w, `<QtTypes>::${w}`)
  },
  {
    pattern: /^(q[A-Z]\w*|q\w+_cast)$/,
    toTopic: (w: string) => keywordTopic(w, w, w + '()')
  }
];

export function findCppKeywordTopic(cursor: SourceCursor, word: string) {
  const qualified = word === 'Qt' ? '' : cursor.readWord(/Qt::\w+/);
  if (qualified) {
    return keywordTopic(qualified);
  }

  const alias = macroAliases.get(word);
  if (alias) {
    return keywordTopic(alias);
  }

  return keywordRules.find((r) => r.pattern.test(word))?.toTopic(word);
}

export async function findCppSymbolTopic(cursor: SourceCursor, word: string) {
  const { doc, pos } = cursor;
  const loc = new Location(doc.uri, pos);
  const { before, after } = splitLineAtWord(cursor);

  const decl = await locateDefinition(loc, 'decl');
  const isDecl = decl?.uri.toString() === doc.uri.toString() && decl.range.contains(pos);
  const isCall = !isDecl && /^\s*\(/.test(after);

  const declPath = decl ? await findSymbolPath(decl) ?? [] : [];
  const declTopic = topicFromDeclPath(declPath, word);
  if (declTopic) {
    return declTopic;
  }

  if (!isCall) {
    const typePath = await findDefinitionPath(loc, 'typedef') ?? [];
    const lastType = typePath.at(-1);
    if (lastType && classKinds.includes(lastType.kind)) {
      return keywordTopic(lastType.name);
    }
  }

  const className = await findReceiverClass(cursor, before);
  if (!className) {
    return undefined;
  }

  return isCall ? memberTopic(className, word) : keywordTopic(`${className}::${word}`);
}

// helpers
function keywordTopic(name: string, keyword = name, label = name): CppDocTopic {
  return { kind: 'keyword', name, label, keyword };
}

function memberTopic(className: string, name: string): CppDocTopic {
  return { kind: 'member', name, label: name + '()', className };
}

function topicFromDeclPath(declPath: DocumentSymbol[], word: string) {
  const last = declPath.at(-1);
  const parent = declPath.at(-2);
  const isFunc = last && funcKinds.includes(last.kind) && extractFuncName(last.name) === word;
  if (isFunc && parent && classKinds.includes(parent.kind)) {
    return memberTopic(parent.name, word);
  }

  const enumIndex = declPath.map((s) => s.kind).lastIndexOf(SymbolKind.Enum);
  const scope = enumIndex > 0 ? declPath[enumIndex - 1] : undefined;
  if (scope && scopeKinds.includes(scope.kind)) {
    return keywordTopic(`${scope.name}::${word}`);
  }

  return undefined;
}

function splitLineAtWord(cursor: SourceCursor) {
  const r = cursor.doc.getWordRangeAtPosition(cursor.pos);
  return {
    before: r ? cursor.line.slice(0, r.start.character) : '',
    after: r ? cursor.line.slice(r.end.character) : ''
  };
}

async function findReceiverClass(cursor: SourceCursor, before: string) {
  const m = /(\w+)\s*(\.|->|::)\s*$/.exec(before);
  const receiver = m?.[1];
  if (!m || !receiver) {
    return undefined;
  }

  if (m[2] === '::') {
    return receiver;
  }

  const { doc, pos } = cursor;
  const at = new Location(doc.uri, new Position(pos.line, m.index));
  const typePath = await findDefinitionPath(at, 'typedef') ?? [];
  const last = typePath.at(-1);
  return last && classKinds.includes(last.kind) ? last.name : undefined;
}

function extractFuncName(signature: string) {
  // exec(int) -> exec
  // connect<Func1, Func2>(const typename QtPr…) -> connect

  return signature.split(/[<(]/)[0] ?? signature;
}
