// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

export type CppDocTopic =
  | { kind: 'type', name: string }
  | { kind: 'method', name: string, protoType: string, className: string }
  | { kind: 'enum-member', name: string, namespaceName: string }
  | { kind: 'macro', name: string }
  | { kind: 'function', name: string }
  | { kind: 'typedef', name: string }
  | { kind: 'qt-member', name: string }
