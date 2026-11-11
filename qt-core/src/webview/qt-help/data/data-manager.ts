// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import _ from 'lodash';
import * as path from 'path';
import { Uri, ExtensionContext } from 'vscode';

import { coreAPI } from '@/extension';
import {
  getCurrentGlobalAdditionalQtPaths,
  getCurrentGlobalQtInstallationRoot
} from '@/installation-root';
import { fsFile } from '@/fs-utils';
import { DocRootInfo } from '@/webview/shared/qt-help';
import { findDocRoots } from './doc-discovery';
import { type DocRoot } from './doc-root';
import { DocRootCache } from './doc-root-cache';
import { HtmlFullTextIndex } from './text-search';

export class QtHelpDataManager {
  private readonly _docRoots: DocRootCache;
  private readonly _fullTextIndex = new HtmlFullTextIndex();
  private _fullTextIndexBuild: Promise<void> = Promise.resolve();
  private _selectedDocRoot: DocRootInfo | undefined;

  constructor(context: ExtensionContext) {
    const sqlDistPath = path.join(context.extensionPath, 'res/others');
    this._docRoots = new DocRootCache(sqlDistPath);
  }

  public get selectedDocRoot() {
    return this._selectedDocRoot;
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public readAllDocRoots() {
    if (!coreAPI) {
      return [];
    }

    return findDocRoots({
      purpose: 'qt-help',
      coreApi: coreAPI,
      insRoot: getCurrentGlobalQtInstallationRoot(),
      additionalQtpathsList: getCurrentGlobalAdditionalQtPaths()
    });
  }

  public selectDoc(p: DocRootInfo) {
    if (_.isEqual(this._selectedDocRoot, p)) {
      return;
    }

    this._selectedDocRoot = p;
    this._fullTextIndexBuild = this._fullTextIndex.build(p.fsPath);
  }

  // Runs 'fn' with any doc root, not only the selected one
  public async useDocRoot<T>(
    info: DocRootInfo,
    fn: (root: DocRoot) => T | Promise<T>
  ) {
    return this._docRoots.use(info, fn);
  }

  public getHomeUri() {
    const base = this._selectedDocRoot?.fsPath ?? '';
    const home = path.join(base, 'qtdoc/index.html');
    if (path.isAbsolute(home) && fsFile(home).exists()) {
      return Uri.file(home).toString();
    }

    return '';
  }

  public async readToc() {
    if (!this._selectedDocRoot) {
      return [];
    }

    return this._docRoots.use(this._selectedDocRoot, (r) => r.readToc());
  }

  public async readIndexes() {
    if (!this._selectedDocRoot) {
      return [];
    }

    return this._docRoots.use(this._selectedDocRoot, (r) => r.readIndexes());
  }

  public async searchFullText(keyword: string) {
    await this._fullTextIndexBuild;
    return this._fullTextIndex.search(keyword);
  }

  public dispose() {
    this._docRoots.dispose();
  }
}
