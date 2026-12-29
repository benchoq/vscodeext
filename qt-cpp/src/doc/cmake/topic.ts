// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { getCoreApi } from 'qt-lib';
import { type SourceCursor } from '../common/source-cursor';
import { type CMakeDocTopic } from './types';

// read a Qt imported target as one word, and anything else as a plain word:
// e.g. 'Qt6::Quick' -> 'Qt6::Quick' (not 'Qt6' or 'Quick')
//      'Qt::Core' -> 'Qt::Core'
//      'qt_add_qml_module' -> 'qt_add_qml_module'
//      '${QT_DEPLOY_PREFIX}' -> 'QT_DEPLOY_PREFIX'
const wordPattern = /Qt6?::\w+|\w+/;

export async function findCMakeDocTopic(cursor: SourceCursor) {
  const tm = (await getCoreApi())?.services.textmate;
  if (!tm) {
    return undefined;
  }

  const scopes = await tm.findScopesAt('source.cmake', cursor.doc, cursor.pos);
  return parseCMakeDocTopic(scopes, cursor.readWord(wordPattern));
}

// helpers
function parseCMakeDocTopic(tmScopes: string[], word: string): CMakeDocTopic | undefined {
  if (tmScopes.some((s) => s.startsWith('comment.'))) {
    return undefined;
  }

  if (word.startsWith('qt_') || word.startsWith('qt6_')) {
    const innermost = tmScopes.at(-1);
    return innermost === 'entity.name.function.cmake'
      ? { kind: 'command', name: word }
      : undefined;
  }

  if (/QT_[A-Z0-9_]+/.exec(word)) {
    return { kind: 'var-or-prop', name: word };
  }

  if (/QTP\d{4}/.exec(word)) {
    return { kind: 'policy', name: word };
  }

  if (/^Qt6?::\w+$/.exec(word)) {
    return { kind: 'module', name: word };
  }

  return undefined;
}
