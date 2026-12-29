// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import * as path from 'path';
import { Uri, Position, TextDocument } from 'vscode';

import { fsFile, getCoreApi, createWrappedLogger, QchIndexEntry } from 'qt-lib';

import { findQtDocResolver } from './doc-resolvers';
import { type QtDocResolver, type QtDocTopic } from './doc-resolver';
import { type QtDocInfo, findCurrentQtFor } from './common/qt-info';
import { SourceCursor } from './common/source-cursor';

const logger = createWrappedLogger('qt-doc-cator');

export class QtDocPageLocator {
  private readonly _cursor: SourceCursor;
  private readonly _resolver: QtDocResolver | undefined;

  private _qt: QtDocInfo | undefined;
  private _topic: QtDocTopic | undefined;
  private _qchEntry: QchIndexEntry | undefined;
  private _pageUri: Uri | undefined;
  private _pageExists = false;

  constructor(doc: TextDocument, pos: Position) {
    this._resolver = findQtDocResolver(doc.languageId);
    this._cursor = new SourceCursor(doc, pos);
  }

  public get cursor() {
    return this._cursor;
  }

  public get topic() {
    return this._topic;
  }

  public get pageTitle() {
    return this._qchEntry?.title ?? '';
  }

  public async findPage() {
    try {
      await this._findQt();
      await this._findTopic();
      await this._findQchEntry();

      this._preparePageUri();

      if (this._pageUri && this._pageExists) {
        return this._pageUri;
      }
    } catch (e) {
      logger
        .text(String(e))
        .data('doc', this._cursor.doc.uri)
        .data('line', this._cursor.line)
        .data('word', this._cursor.readWord())
        .info();
    }

    return undefined;
  }

  private async _findQt() {
    this._qt = await findCurrentQtFor(this._cursor.doc);
  }

  private async _findTopic() {
    this._topic = await this._resolver?.findTopic(this._cursor);
  }

  private async _findQchEntry() {
    if (!this._resolver || !this._qt || !this._topic) {
      return;
    }

    const docsDir = this._qt.docsDir;
    const core = await getCoreApi();
    const qchDir = await core?.services.qch.openDir(docsDir);
    if (!qchDir) {
      throw new Error(`Cannot open the QCH directory: ${docsDir}`);
    }

    this._qchEntry = await this._resolver.findQchEntry(qchDir, this._topic);
  }

  private _preparePageUri() {
    if (!this._qt || !this._qchEntry) {
      return;
    }

    const absPath = path.join(this._qt.docsDir, this._qchEntry.filePathRel);
    const fragment = this._qchEntry.anchor ?? '';

    this._pageUri = Uri.file(absPath).with({ fragment });
    this._pageExists = fsFile(absPath).exists();
  }
}
