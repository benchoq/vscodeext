// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { type QchDirHandle } from 'qt-lib';
import { QtDocResolver } from '../doc-resolver';
import { type SourceCursor } from '../common/source-cursor';
import { type CppDocTopic } from './types';
import { findCppKeywordTopic, findCppSymbolTopic } from './topic';
import { findCppQchEntry } from './qch-entry';

export class CppDocResolver extends QtDocResolver<CppDocTopic> {
  public override readonly languageId = 'cpp';

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findTopic(cursor: SourceCursor) {
    const word = cursor.readWord();
    return findCppKeywordTopic(cursor, word) ?? await findCppSymbolTopic(cursor, word);
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findQchEntry(qch: QchDirHandle, topic: CppDocTopic) {
    return findCppQchEntry(qch, topic);
  }
}
