// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import * as path from 'path';
import {
  workspace,
  Uri,
  Position,
  TextDocument,
  WorkspaceFolder
} from 'vscode';

import {
  fsFile,
  getCoreApi,
  createWrappedLogger,
  CoreKey,
  CoreAPI,
  QchIndexEntry,
  QtInfo,
  QtWorkspaceFeatures
} from 'qt-lib';

import { lookupQchEntry } from './qch-lookup';
import { type CppDocTopic } from './topic';
import { TopicHintsData, buildTopicHints } from './topic-hints';
import { buildTopic } from './topic-builder';
// import { parseQmlDocTopic } from './topic-parser.mts';

const logger = createWrappedLogger('qml-doc-finder');

export interface CppDocFindOutput {
  docUri: Uri;
  title: string;
}

export class CppDocFinder {
  public readonly line: string;
  public readonly word: string;

  private _qt: { version: string; docsDir: string } | undefined;
  private _topicHints: TopicHintsData | undefined;

  // private _scopes: string[] = [];
  private _docTopic: CppDocTopic | undefined;
  private _qchEntry: QchIndexEntry | undefined;
  private _docUri: Uri | undefined;
  private _docExists = false;

  constructor(
    public readonly doc: TextDocument,
    public readonly pos: Position
  ) {
    const r = doc.getWordRangeAtPosition(pos);

    this.line = doc.lineAt(pos.line).text;
    this.word = r ? doc.getText(r) : '';
  }

  public get topic() {
    return this._docTopic;
  }

  public async find() {
    try {
      await this._readQtInfo();

      this._topicHints = await buildTopicHints(this.doc, this.pos);
      this._docTopic = buildTopic(this._topicHints);

      // await this._readQtInfo();
      // await this._readTmScopesAndParse();
      await this._lookupQchEntry();

      this._prepareDocUri();

      if (this._docUri && this._docExists) {
        return {
          docUri: this._docUri,
          title: this._qchEntry?.title ?? ''
        } as CppDocFindOutput;
      }
    } catch (e) {
      logger
        .text(String(e))
        .data('doc', this.doc.uri)
        .data('line', this.line)
        .data('word', this.word)
        .info();
    }

    return undefined;
  }

  private async _readQtInfo() {
    this._qt = await findCurrentQtFor(this.doc);
  }

  // private async _readTmScopesAndParse() {
  //   const tm = (await getCoreApi())?.services.textmate;
  //   if (!tm) {
  //     return;
  //   }

  //   this._scopes = await tm.findScopesAt('source.qml', this.doc, this.pos);
  //   // this._docTopic = parseQmlDocTopic(this._scopes);
  // }

  private async _lookupQchEntry() {
    if (!this._qt || !this._docTopic) {
      return;
    }

    this._qchEntry = await lookupQchEntry(this._qt.docsDir, this._docTopic);
  }

  private _prepareDocUri() {
    if (!this._qt || !this._qchEntry) {
      return;
    }

    const absPath = path.join(this._qt.docsDir, this._qchEntry.filePathRel);
    const fragment = this._qchEntry.anchor ?? '';

    this._docUri = Uri.file(absPath).with({ fragment });
    this._docExists = fsFile(absPath).exists();
  }
}

// helpers
async function findCurrentQtFor(doc: TextDocument) {
  const api = await getCoreApi();
  if (!api) {
    return undefined;
  }

  const folder = workspace.getWorkspaceFolder(doc.uri);
  if (folder) {
    return toQtDocInfo(getSelectedQtInfo(api, folder));
  }

  const qtInfos = (workspace.workspaceFolders ?? [])
    .map((f) => getSelectedQtInfo(api, f))
    .filter((info): info is QtInfo => info !== undefined);

  const owner = qtInfos.find((info) => isQtHeaderOf(info, doc.uri.fsPath));
  if (owner) {
    return toQtDocInfo(owner);
  }

  const candidates = qtInfos.map(toQtDocInfo).filter((qt) => qt !== undefined);
  const docsDirs = new Set(candidates.map((qt) => qt.docsDir));
  return docsDirs.size === 1 ? candidates[0] : undefined;
}

function getSelectedQtInfo(api: CoreAPI, folder: WorkspaceFolder) {
  const qtworkspace = api.getValue<QtWorkspaceFeatures>(
    folder,
    CoreKey.WORKSPACE_FEATURES
  );

  if (qtworkspace?.projectTypes.cmake !== true) {
    return undefined;
  }

  const selectedQtPaths = api.getValue<string>(
    folder,
    CoreKey.SELECTED_QT_PATHS
  );

  if (!selectedQtPaths) {
    return undefined;
  }

  return api.getQtInfoFromPath(selectedQtPaths).info;
}

function toQtDocInfo(qtInfo: QtInfo | undefined) {
  const version = qtInfo?.get('QT_VERSION');
  const docsDir = qtInfo?.get('QT_INSTALL_DOCS'); // e.g. /.../Qt/Docs/Qt-6.11.1

  if (version && docsDir) {
    return { version, docsDir };
  }

  return undefined;
}

function isQtHeaderOf(qtInfo: QtInfo, filePath: string) {
  const dirs = [
    qtInfo.get('QT_INSTALL_HEADERS'),
    qtInfo.get('QT_INSTALL_LIBS')
  ];
  return dirs.some((dir) => dir !== undefined && isUnder(filePath, dir));
}

function isUnder(filePath: string, dir: string) {
  const rel = path.relative(dir, filePath);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}
