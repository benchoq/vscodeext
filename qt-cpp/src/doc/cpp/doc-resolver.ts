// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { Location } from 'vscode';

import { type QchDirHandle } from 'qt-lib';
import { QtDocResolver, type QtDocTopic } from '../doc-resolver';
import { findDefinitionPath } from '../common/definition';
import { readSemanticTokenAt } from '../common/semantic-tokens';
import { type SourceCursor } from '../common/source-cursor';
import { type CppDocTopic } from './types';
import {
  findCppDocTopic,
  findCppReceiverMethodTopic,
  findCppEnumMemberTopic,
  findCppReceiverEnumTopic,
  findCppQtMemberTopic,
  findCppMacroTopic,
  findCppClassTopic,
  findCppTypedefTopic,
  findCppFunctionTopic
} from './topic';
import { findCppQchEntry } from './qch-entry';

type CppTopic = CppDocTopic & QtDocTopic;

export class CppDocResolver extends QtDocResolver<CppTopic> {
  public override readonly languageId = 'cpp';

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findTopic(cursor: SourceCursor) {
    const word = cursor.readWord();
    let topic = findCppQtMemberTopic(cursor, word)
      ?? findCppMacroTopic(word)
      ?? findCppClassTopic(word)
      ?? findCppTypedefTopic(word)
      ?? findCppFunctionTopic(word);

    if (!topic) {
      const { doc, pos } = cursor;
      const typePath = await findDefinitionPath(new Location(doc.uri, pos), 'typedef') ?? [];
      const semantic = await readSemanticTokenAt(doc.uri, pos);
      topic = findCppDocTopic(semantic?.type ?? '', typePath, word);
      if (!topic && semantic?.type === 'method') {
        topic = await findCppReceiverMethodTopic(cursor, word);
      }

      const maybeEnum = !semantic || semantic.type === 'enumMember';
      if (!topic && maybeEnum) {
        topic = await findCppEnumMemberTopic(cursor, word);
      }

      if (!topic && maybeEnum) {
        topic = await findCppReceiverEnumTopic(cursor, word);
      }
    }

    if (!topic) {
      return undefined;
    }

    const callable = (topic.kind === 'method' || topic.kind === 'function');
    return {
      ...topic,
      label: topic.name + (callable ? '()' : '')
    };
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  public override async findQchEntry(qch: QchDirHandle, topic: CppTopic) {
    return findCppQchEntry(qch, topic);
  }
}
