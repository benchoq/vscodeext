// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  window,
  commands,
  languages,
  Uri,
  Hover,
  HoverProvider,
  Position,
  TextDocument,
  ColorThemeKind,
  ExtensionContext
} from 'vscode';

import { createMarkdownString, showAutoDismissNotification } from 'qt-lib';
import { initSourceOutlineCache } from './common/source-outline';
import { QtDocPageLocator } from './doc-page-locator';
import { getQtDocLanguageIds } from './doc-resolvers';

const openDocViewerCmd = 'qt-core.openDocViewer';
const openDocAtCursorCmd = 'qt-cpp.openDocAtCursor';

const openOptions = {
  origin: 'code-editor',
  syncPanelTitle: true
};

export function addQtDocSupport(context: ExtensionContext) {
  const lang = getQtDocLanguageIds().map((id) => ({ language: id }));

  context.subscriptions.push(
    commands.registerCommand(openDocAtCursorCmd, openDocAtCursor),
    languages.registerHoverProvider(lang, new QtDocHoverProvider(context)),
    ...initSourceOutlineCache()
  );
}

// internal
class QtDocHoverProvider implements HoverProvider {
  constructor(private readonly _context: ExtensionContext) {}

  public async provideHover(doc: TextDocument, pos: Position) {
    const locator = new QtDocPageLocator(doc, pos);
    const pageUri = await locator.findPage();
    if (!pageUri || !locator.topic) {
      return undefined;
    }

    const md = createMarkdownString({
      command: openDocViewerCmd,
      arg: [pageUri, openOptions],
      label: escapeMarkdown(locator.topic.label),
      prefix: this._getIconHtml(),
      suffix: locator.pageTitle ? '\n\n' + escapeMarkdown(locator.pageTitle) : ''
    });
    md.supportHtml = true;

    return new Hover(md);
  }

  private _getIconHtml() {
    const kind = window.activeColorTheme.kind;
    const lightKind =
      kind === ColorThemeKind.Light ||
      kind === ColorThemeKind.HighContrast;

    const uri = Uri.joinPath(
      this._context.extensionUri,
      'res', 'icons', lightKind ? 'qt-light.svg' : 'qt-dark.svg'
    );

    return /*html*/`
      <img
        src="${uri.toString()}"
        width="24"
        height="18"
        align="absmiddle"
      >&nbsp;
    `;
  }
}

async function openDocAtCursor() {
  const editor = window.activeTextEditor;
  if (!editor) {
    return;
  }

  const sel = editor.selection;
  const pos = sel.isEmpty ? sel.active : sel.start;

  const locator = new QtDocPageLocator(editor.document, pos);
  const pageUri = await locator.findPage();
  if (!pageUri) {
    if (!locator.topic) {
      return;
    }

    const word = locator.cursor.readWord();
    const msg = word
      ? `Nothing found for '${word}'`
      : 'Nothing found at the cursor';

    showAutoDismissNotification('Qt documentation', msg);
    return;
  }

  await commands.executeCommand(openDocViewerCmd, pageUri, openOptions);
}

function escapeMarkdown(text: string) {
  const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
  return text
    .replace(/[&<>]/g, (c) => entities[c] ?? c)
    .replace(/[\\`*_[\]|]/g, (c) => '\\' + c);
}
