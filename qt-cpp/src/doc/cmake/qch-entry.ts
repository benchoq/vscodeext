// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { type QchIndexQuery, type QchDirHandle } from 'qt-lib';
import { type CMakeDocTopic } from './types';

export async function findCMakeQchEntry(qch: QchDirHandle, topic: CMakeDocTopic) {
  const queries: QchIndexQuery[] = [];

  if (topic.kind === 'module') {
    const name = topic.name.split('::').at(-1)?.toLowerCase() ?? '';
    queries.push(
      { fileNameLike: `qt${name}-index.html`, anchor: 'none' },
      { fileNameLike: `qt${name}-module.html`, anchor: 'none' }
    );
  } else {
    queries.push({ keyword: topic.name });
  }

  for (const q of queries) {
    const e = (await qch.findIndex(q, 1))[0];
    if (e) {
      return e;
    }
  }

  return undefined;
}
