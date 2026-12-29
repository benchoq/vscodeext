// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { Position, TextDocument } from 'vscode';

export class SourceCursor {
  constructor(
    public readonly doc: TextDocument,
    public readonly pos: Position
  ) {}

  public get line() {
    return this.doc.lineAt(this.pos.line).text;
  }

  public readWord(pattern?: RegExp) {
    const r = this.doc.getWordRangeAtPosition(this.pos, pattern);
    return r ? this.doc.getText(r) : '';
  }
}
