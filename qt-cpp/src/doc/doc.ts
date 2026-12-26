// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import {
  window,
  commands,
  languages,
  Hover,
  Position,
  TextDocument,
  ExtensionContext,
  Uri
} from 'vscode';

import { createMarkdownString, showAutoDismissNotification } from 'qt-lib';
import { CMakeDocTopic } from './topic';
import { CMakeDocFinder } from './finder';
import { CppDocFinder } from './cpp-finder';
import { CppDocTopic } from './topic';

const openDocViewerCmd = 'qt-core.openDocViewer';
const openDocAtCursorCmd = 'qt-cpp.openDocAtCursor';

export function addDocSupport(context: ExtensionContext) {
  const qtIcon = Uri.joinPath(context.extensionUri, 'res', 'icons', 'qt.png');

  context.subscriptions.push(
    commands.registerCommand(openDocAtCursorCmd, openDocAtCursor),
    languages.registerHoverProvider([{ language: 'cmake' }], { provideHover }),
    languages.registerHoverProvider([{ language: 'cpp' }], {
      provideHover: async (doc, pos) => providerHoverCpp(doc, pos, qtIcon)
    })
  );
}

// internal
async function openDocAtCursor() {
  const editor = window.activeTextEditor;
  if (editor?.document.languageId !== 'cmake') {
    return;
  }

  const sel = editor.selection;
  const pos = sel.isEmpty ? sel.active : sel.start;

  const finder = new CMakeDocFinder(editor.document, pos);
  const output = await finder.find();
  if (!output) {
    if (!finder.topic) {
      return;
    }

    const msg = finder.word
      ? `Nothing found for '${finder.word}'`
      : 'Nothing found at the cursor';

    showAutoDismissNotification('Qt documentation', msg);
    return;
  }

  const options = {
    origin: 'code-editor',
    syncPanelTitle: true
  };

  await commands.executeCommand(openDocViewerCmd, output.docUri, options);
}

async function providerHoverCpp(doc: TextDocument, pos: Position, icon: Uri) {
  const finder = new CppDocFinder(doc, pos);
  const output = await finder.find();
  if (!output || !finder.topic) {
    return undefined;
  }

  console.log(output);

  const options = {
    origin: 'code-editor',
    syncPanelTitle: true
  };

  const md = createMarkdownString({
    command: openDocViewerCmd,
    arg: [output.docUri, options],
    label: createCppHoverLabel(finder.topic),
    prefix: `<img src="${icon.toString()}" width="24" height="16" align="absmiddle">&nbsp;`,
    suffix: output.title ? '\n\n' + output.title : ''
  });
  md.supportHtml = true;

  return new Hover(md);
}

async function provideHover(doc: TextDocument, pos: Position) {
  const finder = new CMakeDocFinder(doc, pos);
  const output = await finder.find();
  if (!output || !finder.topic) {
    return undefined;
  }

  const options = {
    origin: 'code-editor',
    syncPanelTitle: true
  };

  const md = createMarkdownString({
    command: openDocViewerCmd,
    arg: [output.docUri, options],
    label: createHoverLabel(finder.topic),
    prefix: '$(book) ',
    suffix: output.title ? '\n\n' + output.title : ''
  });

  return new Hover(md);
}

function createCppHoverLabel(topic: CppDocTopic): string {
  if (topic.kind === 'method') {
    return topic.name + '()';
  }

  return topic.name;
}

function createHoverLabel(topic: CMakeDocTopic): string {
  if (topic.kind === 'command') {
    return topic.name + '()';
  }

  return topic.name;
}
