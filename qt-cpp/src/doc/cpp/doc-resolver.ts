// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { Location } from 'vscode';

import { type QchDirHandle } from 'qt-lib';
import { QtDocResolver, type QtDocTopic } from '../doc-resolver';
import { findDefinitionPath } from '../common/definition';
import { readSemanticTokenAt } from '../common/semantic-tokens';
import { type SourceCursor } from '../common/source-cursor';
import { type CppDocTopic } from './types';
import { findCppDocTopic } from './topic';
import { findCppQchEntry } from './qch-entry';

type CppTopic = CppDocTopic & QtDocTopic;

export class CppDocResolver extends QtDocResolver<CppTopic> {
  public override readonly languageId = 'cpp';

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findTopic(cursor: SourceCursor) {
    const { doc, pos } = cursor;
    const typePath = await findDefinitionPath(new Location(doc.uri, pos), 'typedef') ?? [];
    const semantic = await readSemanticTokenAt(doc.uri, pos);
    const topic = findCppDocTopic(semantic?.type ?? '', typePath, cursor.readWord());
    if (!topic) {
      return undefined;
    }

    const label = topic.kind === 'method' ? topic.name + '()' : topic.name;
    return { ...topic, label };
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findQchEntry(qch: QchDirHandle, topic: CppTopic) {
    return findCppQchEntry(qch, topic);
  }
}
