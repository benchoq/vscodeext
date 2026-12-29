// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { SymbolKind, DocumentSymbol } from "vscode";
import { type CppDocTopic } from "./types";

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
      const namespaceTypeDef = typePath.at(-2);
      const enumTypeDef = typePath.at(-1);
      if (namespaceTypeDef?.kind === SymbolKind.Namespace && enumTypeDef?.kind === SymbolKind.Enum) {
        return {
          kind: 'enum-member',
          name: enumTypeDef.name,
          namespaceName: namespaceTypeDef.name
        } as CppDocTopic;
      }
      break;
  }

    default:
      break;
  }

  return undefined;
}

// helpers
function extractFuncName(signature: string) {
  // exec(int) -> exec
  // connect<Func1, Func2>(const typename QtPr…) -> connect

  return signature.split(/[<(]/)[0] ?? signature;
}
