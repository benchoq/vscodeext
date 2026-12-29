// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { SymbolKind, DocumentSymbol, Location, Position } from "vscode";
import { type SourceCursor } from "../common/source-cursor";
import { findDefinitionPath } from "../common/definition";
import { type CppDocTopic } from "./types";

const scopeKinds = [SymbolKind.Namespace, SymbolKind.Class, SymbolKind.Struct];

export function findCppQtMemberTopic(cursor: SourceCursor, word: string): CppDocTopic | undefined {
  const qualified = word === 'Qt' ? '' : cursor.readWord(/Qt::\w+/);
  return qualified ? { kind: 'qt-member', name: qualified } : undefined;
}

const macroAliases = new Map([
  ['signals', 'Q_SIGNALS'],
  ['slots', 'Q_SLOTS'],
  ['emit', 'Q_EMIT']
]);

export function findCppMacroTopic(word: string): CppDocTopic | undefined {
  const alias = macroAliases.get(word);
  if (alias) {
    return { kind: 'macro', name: alias };
  }

  return /^(Q|QT|QML)_[A-Z0-9_]+$/.test(word) ? { kind: 'macro', name: word } : undefined;
}

export function findCppClassTopic(word: string): CppDocTopic | undefined {
  return /^Q[A-Z]\w*$/.test(word) ? { kind: 'type', name: word } : undefined;
}

export function findCppTypedefTopic(word: string): CppDocTopic | undefined {
  const isTypedef = /^(qu?int(8|16|32|64|128|ptr)|qreal|qsizetype|qptrdiff|qu?longlong)$/.test(word);
  return isTypedef ? { kind: 'typedef', name: word } : undefined;
}

export function findCppFunctionTopic(word: string): CppDocTopic | undefined {
  const isFunc = /^(q[A-Z]\w*|qobject_cast|qvariant_cast)$/.test(word);
  return isFunc ? { kind: 'function', name: word } : undefined;
}

export function findCppDocTopic(semanticType: string, typePath: DocumentSymbol[], word: string) {
  switch (semanticType.toLowerCase()) {
    case 'type': {
      // "def": [],
      // "typeDef": [
      //   {
      //     "name": "QQmlApplicationEngine",
      //     "kind": "Class"
      //   }
      // ],
      // "semantic": {
      //   "type": "type",
      //   "modifiers": []
      // }
      const lastType = typePath.at(-1);
      if (lastType?.kind === SymbolKind.Class) {
        return {
          kind: 'type',
          name: lastType.name
        } as CppDocTopic;
      }

      if (word.startsWith('Q')) {
        return {
          kind: 'type',
          name: word
        } as CppDocTopic
      }

      break;
    }

    case 'variable': {
      //   "def": [
      //     {
      //       "name": "main(int, char * [])",
      //       "kind": "Function"
      //     }
      //   ],
      //   "typeDef": [
      //     {
      //       "name": "QGuiApplication",
      //       "kind": "Class"
      //     }
      //   ],
      //   "semantic": {
      //     "type": "variable",
      //     "modifiers": [
      //       "local"
      //     ]
      //   }
      // }
      const lastType = typePath.at(-1);
      if (lastType?.kind === SymbolKind.Class) {
        return {
          kind: 'type',
          name: lastType.name
        } as CppDocTopic;
      }
      break;
    }

    case 'method': {
    //   "def": [
    //     {
    //       "name": "QGuiApplication",
    //       "kind": "Class"
    //     },
    //     {
    //       "name": "exec()",
    //       "kind": "Method"
    //     }
    //   ],
    //   "typeDef": [
    //     {
    //       "name": "QGuiApplication",
    //       "kind": "Class"
    //     },
    //     {
    //       "name": "exec()",
    //       "kind": "Method"
    //     }
    //   ],
    //   "semantic": {
    //     "type": "method",
    //     "modifiers": [
    //       "static"
    //     ]
    //   }
    // }
    const classTypeDef = typePath.at(-2);
    const methodTypeDef = typePath.at(-1);
    if (classTypeDef?.kind === SymbolKind.Class && methodTypeDef?.kind === SymbolKind.Method) {
      return {
        kind: 'method',
        name: extractFuncName(methodTypeDef.name),
        protoType: methodTypeDef.name,
        className: classTypeDef.name
      } as CppDocTopic;
    }
    break;
  }

  case 'enummember': {
      // "def": [],
      // "typeDef": [
      //   {
      //     "name": "Qt",
      //     "kind": "Namespace"
      //   },
      //   {
      //     "name": "ConnectionType",
      //     "kind": "Enum"
      //   }
      // ],
      // "semantic": {
      //   "type": "enumMember",
      //   "modifiers": []
      // }
      const scopeTypeDef = typePath.at(-2);
      const enumTypeDef = typePath.at(-1);
      if (scopeTypeDef && scopeKinds.includes(scopeTypeDef.kind) && enumTypeDef?.kind === SymbolKind.Enum) {
        return {
          kind: 'enum-member',
          name: `${scopeTypeDef.name}::${word}`,
          namespaceName: scopeTypeDef.name
        } as CppDocTopic;
      }
      break;
  }

    default:
      break;
  }

  return undefined;
}

export async function findCppReceiverMethodTopic(cursor: SourceCursor, word: string) {
  const className = await findReceiverClass(cursor);
  if (!className) {
    return undefined;
  }

  return { kind: 'method', name: word, protoType: '', className } as CppDocTopic;
}

export async function findCppEnumMemberTopic(cursor: SourceCursor, word: string) {
  const { doc, pos } = cursor;
  const declPath = await findDefinitionPath(new Location(doc.uri, pos), 'def') ?? [];
  const enumIndex = declPath.map((s) => s.kind).lastIndexOf(SymbolKind.Enum);
  const scope = enumIndex > 0 ? declPath[enumIndex - 1] : undefined;
  if (!scope || !scopeKinds.includes(scope.kind)) {
    return undefined;
  }

  return { kind: 'enum-member', name: `${scope.name}::${word}`, namespaceName: scope.name } as CppDocTopic;
}

export async function findCppReceiverEnumTopic(cursor: SourceCursor, word: string) {
  const className = await findReceiverClass(cursor);
  if (!className) {
    return undefined;
  }

  return { kind: 'enum-member', name: `${className}::${word}`, namespaceName: className } as CppDocTopic;
}

// helpers
async function findReceiverClass(cursor: SourceCursor) {
  const { doc, pos } = cursor;
  const range = doc.getWordRangeAtPosition(pos);
  if (!range) {
    return undefined;
  }

  const before = cursor.line.slice(0, range.start.character);
  const m = /(\w+)\s*(\.|->|::)\s*$/.exec(before);
  const receiver = m?.[1];
  if (!m || !receiver) {
    return undefined;
  }

  if (m[2] === '::') {
    return receiver;
  }

  const at = new Location(doc.uri, new Position(pos.line, m.index));
  const typePath = await findDefinitionPath(at, 'typedef') ?? [];
  const last = typePath.at(-1);
  return last?.kind === SymbolKind.Class ? last.name : undefined;
}

function extractFuncName(signature: string) {
  // exec(int) -> exec
  // connect<Func1, Func2>(const typename QtPr…) -> connect

  return signature.split(/[<(]/)[0] ?? signature;
}
