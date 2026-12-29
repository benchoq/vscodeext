// Copyright (C) 2026 The Qt Company Ltd.
// SPDX-License-Identifier: LicenseRef-Qt-Commercial OR LGPL-3.0-only

export interface CMakeDocTopic {
  kind: 'command' | 'var-or-prop' | 'policy' | 'module';
  name: string;
}
