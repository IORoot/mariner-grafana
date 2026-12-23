import React from 'react';
import { type StandardEditorProps } from '@grafana/data';
import { CodeEditor } from '@grafana/ui';

/** Applies the text on blur or on save (Ctrl/Cmd+S), so a half-typed diagram is not drawn. */
export const SourceEditor = ({ value, onChange }: StandardEditorProps<string>) => (
  <CodeEditor
    value={value ?? ''}
    language="plaintext"
    height={300}
    showLineNumbers
    showMiniMap={false}
    onBlur={onChange}
    onSave={onChange}
  />
);
