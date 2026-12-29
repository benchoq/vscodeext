// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { type QchDirHandle } from 'qt-lib';
import { QtDocResolver, type QtDocTopic } from '../doc-resolver';
import { type SourceCursor } from '../common/source-cursor';
import { type CMakeDocTopic } from './types';
import { findCMakeDocTopic } from './topic';
import { findCMakeQchEntry } from './qch-entry';

type CMakeTopic = CMakeDocTopic & QtDocTopic;

export class CMakeDocResolver extends QtDocResolver<CMakeTopic> {
  public override readonly languageId = 'cmake';

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findTopic(cursor: SourceCursor) {
    const topic = await findCMakeDocTopic(cursor);
    if (!topic) {
      return undefined;
    }

    const label = topic.kind === 'command' ? topic.name + '()' : topic.name;
    return { ...topic, label };
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findQchEntry(qch: QchDirHandle, topic: CMakeTopic) {
    return findCMakeQchEntry(qch, topic);
  }
}
