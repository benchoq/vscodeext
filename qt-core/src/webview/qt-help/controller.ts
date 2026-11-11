// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  commands,
  Disposable,
  WebviewPanel as Panel,
  ExtensionContext as Context
} from 'vscode';

import { telemetry, DisposableStore } from 'qt-lib';
import { setupWebApp, createPanel } from '@/webview/utils';
import { docViewerInfra as infra } from '@/webview/doc-viewer/infra';
import { registerOpenQmlDocsCommand } from '@/docs/qml/open-docs-command';
import { QtHelpDispatcher } from './dispatcher';
import { QtHelpDataManager } from './data/data-manager';
import * as consts from './constants';

let instance: QtHelpController | undefined;

export function addQtHelp(context: Context) {
  const openCmd = 'openQtHelp';
  const openCmdFull = `${consts.EXTENSION_ID}.${openCmd}`;

  const data = new QtHelpDataManager(context);
  const firstDocRoot = data.readAllDocRoots()[0];
  if (firstDocRoot) {
    data.selectDoc(firstDocRoot);
  }

  context.subscriptions.push(
    data,
    registerOpenQmlDocsCommand(data),
    commands.registerCommand(openCmdFull, () => {
      telemetry.sendAction(openCmd);
      QtHelpController.render(context, data);
    })
  );
}

export class QtHelpController implements Disposable {
  private readonly _disposables = new DisposableStore();

  private constructor(
    context: Context,
    private readonly _panel: Panel,
    data: QtHelpDataManager
  ) {
    setupWebApp(consts.AppId, context, this._panel);

    this._disposables.push(
      new QtHelpDispatcher(context, this._panel, infra, data),
      this._panel.onDidDispose(this.dispose.bind(this))
    );
  }

  public dispose() {
    instance = undefined;
    this._disposables.dispose();
  }

  public static render(context: Context, data: QtHelpDataManager) {
    instance ??= new QtHelpController(context, createPanel(consts.AppId), data);
    instance._panel.reveal();
  }
}
