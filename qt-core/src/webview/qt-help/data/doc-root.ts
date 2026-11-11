// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import * as path from 'path';
import { Uri } from 'vscode';

import { fsDir } from '@/fs-utils';
import { type DocPageRef, type DocRootInfo } from '@/webview/shared/qt-help';
import { QchReader } from './qch-reader';

// The .qch files of one doc root, such as 'Docs/Qt-6.10.1'
export class DocRoot {
  private constructor(
    public readonly info: DocRootInfo,
    private readonly _readers: QchReader[]
  ) {}

  public static async load(info: DocRootInfo, sqlDistPath: string) {
    const qchFiles = fsDir(info.fsPath).findFiles('*.qch');
    const readers = await Promise.all(
      qchFiles.map(async (filePath) => QchReader.create(sqlDistPath, filePath))
    );

    return new DocRoot(info, readers);
  }

  public dispose() {
    for (const r of this._readers) {
      r.close();
    }
  }

  public readToc() {
    return this._readers.flatMap((r) => r.readToc());
  }

  public readIndexes() {
    return this._readers.flatMap((r) => r.readIndexes());
  }

  public findQmlTypePage(typeName: string) {
    const ref = this._readers.flatMap((r) => r.findQmlTypeDocs(typeName))[0];
    return ref && this._toUri(ref);
  }

  public findQmlModulePage(moduleName: string) {
    const ref = this._readers.flatMap((r) =>
      r.findQmlModuleDocs(moduleName)
    )[0];
    return ref && this._toUri(ref);
  }

  public findIndexEntry(name: string) {
    const ref = this._readers.flatMap((r) => r.findIndexEntries(name))[0];
    return ref && this._toUri(ref);
  }

  private _toUri(ref: DocPageRef) {
    const filePath = path.join(this.info.fsPath, ref.filePathRel);
    return Uri.file(filePath).with({ fragment: ref.anchor ?? '' });
  }
}
