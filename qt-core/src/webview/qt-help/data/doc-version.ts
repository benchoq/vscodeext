// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import * as path from 'path';
import { Uri, workspace } from 'vscode';

import {
  host,
  CoreKey,
  compareVersions,
  type PySideEnvData,
  type QtWorkspaceFeatures
} from 'qt-lib';
import { coreAPI } from '@/extension';
import { fsDir, fsFile } from '@/fs-utils';
import { type DocRootInfo } from '@/webview/shared/qt-help';

// The Qt version the docs should match, as far as the project tells it
export interface DocTarget {
  version?: string | undefined; // '6.10.2'
  docsDir?: string | undefined; // 'QT_INSTALL_DOCS' of the selected Qt
}

export function findDocTargetForUri(uri: Uri): DocTarget | undefined {
  const folder = workspace.getWorkspaceFolder(uri);
  if (!folder || !coreAPI) {
    return undefined;
  }

  const features = coreAPI.getValue<QtWorkspaceFeatures>(
    folder,
    CoreKey.WORKSPACE_FEATURES
  );

  if (features?.projectTypes.cmake) {
    const qtpaths = coreAPI.getValue<string>(folder, CoreKey.SELECTED_QT_PATHS);
    const target = qtpaths ? docTargetFromQtpaths(qtpaths) : undefined;
    if (target) {
      return target;
    }
  }

  if (features?.projectTypes.pyside) {
    const env = coreAPI.getValue<PySideEnvData>(
      folder,
      CoreKey.PYSIDE_ENV_DATA
    );
    const version = env?.qmlImportPath
      ? readPySideVersion(env.qmlImportPath)
      : undefined;
    if (version) {
      return { version };
    }
  }

  return undefined;
}

// Prefer, in order:
// - the docs of the selected Qt itself
// - a doc root of the same version
// - the newest doc root of the same minor version
export function pickDocRoot(
  roots: DocRootInfo[],
  target: DocTarget
): DocRootInfo | undefined {
  const { docsDir, version } = target;

  if (docsDir) {
    const same = roots.find((r) => isSamePath(r.fsPath, docsDir));
    if (same) {
      return same;
    }

    if (version && fsDir(docsDir).findFiles('*.qch').length > 0) {
      return { source: 'qtpaths', version, fsPath: docsDir };
    }
  }

  if (!version) {
    return undefined;
  }

  const exact = roots.find((r) => r.version === version);
  if (exact) {
    return exact;
  }

  const minor = minorVersionOf(version);
  const candidates = roots.filter((r) => minorVersionOf(r.version) === minor);
  candidates.sort((a, b) => -1 * compareVersions(a.version, b.version));

  return candidates[0];
}

// helpers
function docTargetFromQtpaths(qtpaths: string): DocTarget | undefined {
  const info = coreAPI?.getQtInfoFromPath(qtpaths).info;
  if (!info) {
    return undefined;
  }

  return {
    version: info.get('QT_VERSION'),
    docsDir: info.get('QT_INSTALL_DOCS')
  };
}

// The PySide6 wheels ship no docs, qtpaths or qmake, so read the version
// from '<site-packages>/PySide6/__init__.py'. 'qmlImportPath' is
// '<site-packages>/PySide6/Qt/qml'.
function readPySideVersion(qmlImportPath: string) {
  const initPy = fsFile(path.resolve(qmlImportPath, '..', '..', '__init__.py'));
  if (!initPy.exists()) {
    return undefined;
  }

  const text = initPy.readAll().toString();
  return /^__version__\s*=\s*["']([\d.]+)["']/m.exec(text)?.[1];
}

// '6.10.2' -> '6.10'
function minorVersionOf(version: string) {
  return version.split('.').slice(0, 2).join('.');
}

function isSamePath(a: string, b: string) {
  const normalize = (p: string) => {
    const resolved = path.resolve(p);
    return host.isWindows ? resolved.toLowerCase() : resolved;
  };

  return normalize(a) === normalize(b);
}
