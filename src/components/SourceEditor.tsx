import React, { useEffect, useState } from 'react';
import { type StandardEditorProps } from '@grafana/data';
import { CodeEditor, FieldValidationMessage, type Monaco, type MonacoEditor } from '@grafana/ui';
import { describeProblem, findSourceProblem, type SourceProblem } from '../mariner/sourceProblem';
import { type MarinerOptions } from '../types';

/** How long typing has to pause before the text is checked. */
const CHECK_DELAY_MS = 300;

/**
 * Checks the text while it is typed, but applies it only on blur or on save (Ctrl/Cmd+S),
 * so a half-typed diagram is not drawn.
 */
export const SourceEditor = ({
  value = '',
  onChange,
  context: { options },
}: StandardEditorProps<string, unknown, MarinerOptions>) => {
  const renderer = options?.renderer;
  const [text, setText] = useState(value);
  const [problem, setProblem] = useState<SourceProblem>();
  const [mounted, setMounted] = useState<{ editor: MonacoEditor; monaco: Monaco }>();

  // The value can also change from outside, as when an edit is undone.
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  useEffect(() => {
    let current = true;
    const timer = setTimeout(async () => {
      const found = await findSourceProblem(text, renderer);
      if (current) {
        setProblem(found);
      }
    }, CHECK_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, renderer]);

  useEffect(() => {
    const model = mounted?.editor.getModel();
    if (!mounted || !model) {
      return;
    }
    const { monaco } = mounted;
    const markers =
      problem?.line === undefined || problem.column === undefined
        ? []
        : [
            {
              severity: monaco.MarkerSeverity.Error,
              message: problem.message,
              startLineNumber: problem.line,
              startColumn: problem.column,
              // Monaco stretches an empty range over the word it is in.
              endLineNumber: problem.line,
              endColumn: problem.column,
            },
          ];
    monaco.editor.setModelMarkers(model, 'mariner', markers);
  }, [mounted, problem]);

  return (
    <>
      <CodeEditor
        value={value}
        language="plaintext"
        height={300}
        showLineNumbers
        showMiniMap={false}
        // CodeEditor keeps the first onChange it gets, so this has to be one that never goes stale.
        onChange={setText}
        onBlur={onChange}
        onSave={onChange}
        onEditorDidMount={(editor, monaco) => setMounted({ editor, monaco })}
      />
      {problem && <FieldValidationMessage>{describeProblem(problem)}</FieldValidationMessage>}
    </>
  );
};
