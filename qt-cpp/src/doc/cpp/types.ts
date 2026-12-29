// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

export type CppDocTopic =
  | { kind: 'keyword', name: string, label: string, keyword: string }
  | { kind: 'member', name: string, label: string, className: string };
