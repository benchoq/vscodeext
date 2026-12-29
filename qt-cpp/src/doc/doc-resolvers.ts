// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

import { type QtDocResolver } from './doc-resolver';
import { CppDocResolver } from './cpp/doc-resolver';
import { CMakeDocResolver } from './cmake/doc-resolver';

const resolvers: QtDocResolver[] = [
  new CppDocResolver(),
  new CMakeDocResolver()
];

export function getQtDocLanguageIds() {
  return resolvers.map((r) => r.languageId);
}

export function findQtDocResolver(languageId: string) {
  return resolvers.find((r) => r.languageId === languageId);
}
