import React, { useId, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2 } from '@grafana/data';
import { Button, Field, FileDropzone, Modal, RadioButtonGroup, TextArea, useStyles2 } from '@grafana/ui';
import { type ListFormat } from '../import/listFormat';
import { planImport, type ImportPlan } from '../import/planImport';
import { type DiagramObject } from '../mariner/diagramObjects';

interface Props<T> {
  format: ListFormat<T>;
  list: T[];
  /** Absent while they are not known. */
  objects?: readonly DiagramObject[];
  /** Gets what makes the new list from the latest one. */
  onImport: (next: (list: T[]) => T[]) => void;
}

const FILES = { accept: ['.csv', '.tsv', '.txt', '.json'], multiple: false };

const MODES = [
  { value: false, label: 'Update and add' },
  { value: true, label: 'Replace' },
];

/** Opens a dialog that imports rows into a list. */
export const ImportButton = <T extends { objectId: string }>(props: Props<T>) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button icon="upload" size="sm" variant="secondary" onClick={() => setIsOpen(true)}>
        Import
      </Button>
      {isOpen && <ImportDialog {...props} onClose={() => setIsOpen(false)} />}
    </>
  );
};

const ImportDialog = <T extends { objectId: string }>({
  format,
  list,
  objects,
  onImport,
  onClose,
}: Props<T> & { onClose: () => void }) => {
  const styles = useStyles2(getStyles);
  const id = useId();
  const [text, setText] = useState<string>();
  const [replace, setReplace] = useState(false);
  const plan = useMemo(
    () => (text === undefined ? undefined : planImport(format, text, list, replace, objects)),
    [format, text, list, replace, objects]
  );

  const apply = () => {
    onImport((latest) => planImport(format, text ?? '', latest, replace).list);
    onClose();
  };

  return (
    <Modal title={`Import ${format.rowName}s`} isOpen onDismiss={onClose}>
      <Field label="File" description="CSV or JSON">
        <FileDropzone
          id={`${id}-file`}
          options={FILES}
          readAs="readAsText"
          onLoad={(content) => setText(String(content))}
          onFileRemove={() => setText(undefined)}
        />
      </Field>
      <Field label="Or paste it here">
        <TextArea
          id={`${id}-text`}
          rows={5}
          value={text ?? ''}
          onChange={({ currentTarget }) => setText(currentTarget.value)}
        />
      </Field>
      {/* Not a description of each option: its tooltip would cover the summary and take the first Escape. */}
      <Field
        label="Rows that are there already"
        description={`Rows that are not in the file ${replace ? 'are removed' : 'stay'}`}
      >
        <RadioButtonGroup
          aria-label="Rows that are there already"
          options={MODES}
          value={replace}
          onChange={setReplace}
        />
      </Field>
      <div role="status">{plan && (plan.problem ?? summaryOf(plan))}</div>
      {plan && (
        <div className={styles.details}>
          {plan.unknownColumns.length > 0 && <div>Ignored columns: {plan.unknownColumns.join(', ')}</div>}
          <Notes title="Skipped rows" notes={plan.faulty} />
          <Notes title="Warnings" notes={plan.warnings} />
        </div>
      )}
      <Modal.ButtonRow>
        <Button variant="secondary" fill="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!plan || plan.problem !== undefined} onClick={apply}>
          Import rows
        </Button>
      </Modal.ButtonRow>
    </Modal>
  );
};

const summaryOf = <T,>({ added, updated, unchanged, removed, faulty, warnings }: ImportPlan<T>): string =>
  `${added} new, ${updated} updated, ${unchanged} unchanged, ${removed} removed, ${faulty.length} faulty` +
  // The warnings can be out of sight.
  (warnings.length > 0 ? `, ${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'}` : '');

const Notes = ({ title, notes }: { title: string; notes: readonly string[] }) => {
  const styles = useStyles2(getStyles);

  return notes.length === 0 ? null : (
    <>
      <div>{title}</div>
      <ul className={styles.notes}>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  details: css({ marginTop: theme.spacing(1) }),
  notes: css({ paddingLeft: theme.spacing(3), color: theme.colors.warning.text }),
});
