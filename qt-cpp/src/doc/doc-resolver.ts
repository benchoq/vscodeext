// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { type QchDirHandle, type QchIndexEntry as QchEntry } from 'qt-lib';
import { type SourceCursor } from './common/source-cursor';

export interface QtDocTopic {
  readonly name: string;
  readonly label: string;
}

type Maybe<T> = Promise<T | undefined>;

export abstract class QtDocResolver<T extends QtDocTopic = QtDocTopic> {
  public abstract readonly languageId: string;

  public abstract findTopic(cursor: SourceCursor): Maybe<T>;
  public abstract findQchEntry(dir: QchDirHandle, topic: T): Maybe<QchEntry>;
}
