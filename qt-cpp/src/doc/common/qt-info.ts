// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import * as path from 'path';
import { workspace, TextDocument, WorkspaceFolder } from 'vscode';

import {
  getCoreApi,
  CoreKey,
  CoreAPI,
  QtInfo,
  QtWorkspaceFeatures
} from 'qt-lib';

export interface QtDocInfo {
  version: string;
  docsDir: string;
}

export async function findCurrentQtFor(doc: TextDocument) {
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

// helpers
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
    return { version, docsDir } as QtDocInfo;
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
