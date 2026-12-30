// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { SymbolKind, DocumentSymbol, Location, Position } from "vscode";
import { type SourceCursor } from "../common/source-cursor";
import { findSymbolPathVia, findSymbolPath, execProvider } from "../common/definition";
import { type CppDocTopic } from "./types";

const funcKinds = [SymbolKind.Method, SymbolKind.Function];
const classKinds = [SymbolKind.Class, SymbolKind.Struct];
const scopeKinds = [SymbolKind.Namespace, ...classKinds];

const macroAliases = new Map([
  ['emit', 'Q_EMIT'],
  ['slots', 'Q_SLOTS'],
  ['signals', 'Q_SIGNALS'],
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
  // finds a topic from the word alone, without asking the language server:
  // 'QString' -> keyword 'QString'
  // 'AlignLeft' in 'Qt::AlignLeft' -> keyword 'Qt::AlignLeft'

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
  // finds a topic from the declaration, the type, or the receiver of the word:
  // 'show' in 'label.show()' -> member 'show' of 'QLabel'
  // 'ReadOnly' in 'QFile::ReadOnly' -> keyword 'QIODeviceBase::ReadOnly'

  const { doc, pos } = cursor;
  const loc = new Location(doc.uri, pos);
  const { before, after } = splitLineAtWord(cursor);

  const decl = await execProvider('decl', loc);
  const isDecl = decl?.uri.toString() === doc.uri.toString() && decl.range.contains(pos);
  const isCall = !isDecl && /^\s*\(/.test(after);

  const declPath = decl ? await findSymbolPath(decl) ?? [] : [];
  const declTopic = topicFromDeclPath(declPath, word);
  if (declTopic) {
    return declTopic;
  }

  if (!isCall) {
    const typePath = await findSymbolPathVia('typedef', loc) ?? [];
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
function memberTopic(className: string, name: string): CppDocTopic {
  // a member looked up in the class members page:
  // ('QWidget', 'show') -> label 'show()'
  // ('QCoreApplication', 'instance') -> label 'instance()'

  return { kind: 'member', name, label: name + '()', className };
}

function keywordTopic(name: string, keyword = name, label = name): CppDocTopic {
  // a topic looked up by the QCH keyword:
  // ('QString') -> keyword 'QString', label 'QString'
  // ('qint64', '<QtTypes>::qint64') -> keyword '<QtTypes>::qint64', label 'qint64'

  return { kind: 'keyword', name, label, keyword };
}

function topicFromDeclPath(declPath: DocumentSymbol[], word: string) {
  // reads the symbol path of the declaration:
  // ['QWidget', 'show()'] -> member 'show' of 'QWidget'
  // ['QIODeviceBase', 'OpenModeFlag', 'ReadOnly'] -> keyword 'QIODeviceBase::ReadOnly'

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
  // splits the line around the word at the cursor:
  // 'label.show();' at 'show' -> { before: 'label.', after: '();' }
  // 'QLabel label(title);' at 'label' -> { before: 'QLabel ', after: '(title);' }

  const r = cursor.doc.getWordRangeAtPosition(cursor.pos);
  return {
    before: r ? cursor.line.slice(0, r.start.character) : '',
    after: r ? cursor.line.slice(r.end.character) : ''
  };
}

async function findReceiverClass(cursor: SourceCursor, before: string) {
  // finds the class of the receiver right before the word:
  // 'label.' -> type of 'label', e.g. 'QLabel'
  // 'QCoreApplication::' -> 'QCoreApplication'

  const m = /(\w+)\s*(\.|->|::)\s*$/.exec(before);
  const receiver = m?.[1];
  if (!m || !receiver) {
    return undefined;
  }

  if (m[2] === '::') {
    return receiver;
  }

  const { doc, pos } = cursor;
  const loc = new Location(doc.uri, new Position(pos.line, m.index));
  const typePath = await findSymbolPathVia('typedef', loc) ?? [];
  const last = typePath.at(-1);
  return last && classKinds.includes(last.kind) ? last.name : undefined;
}

function extractFuncName(signature: string) {
  // exec(int) -> exec
  // connect<Func1, Func2>(const typename QtPr…) -> connect

  return signature.split(/[<(]/)[0] ?? signature;
}
