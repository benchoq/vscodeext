// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

// cmake
export type CMakeDocTopicKind =
  | 'command'
  | 'var-or-prop'
  | 'policy'
  | 'module';

export interface CMakeDocTopic {
  kind: CMakeDocTopicKind;
  name: string;
}

// cpp
export type CppDocTopicKind =
  | 'header';

export interface CppDocTopic {
  kind: CppDocTopicKind;
  name: string;
}
