// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import * as path from 'path';

import {
  fsFile,
  getCoreApi,
  type QchIndexQuery,
  type QchDirHandle,
  type QchIndexEntry
} from 'qt-lib';
import { type CppDocTopic } from './topic';

export async function lookupQchEntry(docsDir: string, topic: CppDocTopic) {
  const core = await getCoreApi();
  const qchDir = await core?.services.qch.openDir(docsDir);
  if (!qchDir) {
    throw new Error(`Cannot open the QCH directory: ${docsDir}`);
  }

  switch (topic.kind) {
    case 'type':
      return (await qchDir.findIndex({ keyword: topic.name }, 1))[0];

    case 'method':
      return await findMemberPage(qchDir, topic.className, topic.name);

    default:
      break;
  }

  return undefined;
}

// helpers
async function findQch(qch: QchDirHandle, query: QchIndexQuery) {
  return (await qch.findIndex(query, 1))[0];
}

async function findTypePage(qch: QchDirHandle, name: string) {
  return findQch(qch, {
    keyword: name,
    fileNameLike: name.toLowerCase() + '.html',
    anchor: 'none'
  });
}

async function findPageTitle(qch: QchDirHandle, keyword: string, filePathRel: string) {
  const found = await findQch(qch, {
    keyword,
    fileNameLike: path.basename(filePathRel)
  });

  return found?.title ?? '';
}

async function findMemberPage(qch: QchDirHandle, className: string, name: string) {
  const type = await findTypePage(qch, className);
  if (!type) {
    return undefined;
  }

  const membersRel = type.filePathRel.replace(/\.html$/, '-members.html');
  const file = fsFile(path.join(qch.rootDir, membersRel));
  if (!file.exists()) {
    return undefined;
  }

  const escaped = name; //attr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<a href="([^"]+)"[^>]*>${escaped}</a>`);
  const membersDocAll = file.readAll().toString();
  const hit = regex.exec(membersDocAll)?.[1];
  if (!hit) {
    return undefined;
  }

  const [linkRel = '', anchor = ''] = hit.split('#');
  const filePathRel = path.join(path.dirname(membersRel), linkRel);
  const title =
    filePathRel === type.filePathRel
      ? type.title
      : await findPageTitle(qch, name, filePathRel);

  return {
    name,
    title,
    filePathRel,
    anchor
  } as QchIndexEntry;
}
