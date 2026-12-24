import React, { useId, useMemo } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2, type StandardEditorProps } from '@grafana/data';
import { Button, Checkbox, Field, Icon, IconButton, useStyles2 } from '@grafana/ui';
import { ALL_OBJECTS } from '../allObjects';
import { linkFormat } from '../import/linkFormat';
import { type ObjectLink } from '../links/objectLink';
import { type DiagramObject } from '../mariner/diagramObjects';
import { type MarinerOptions } from '../types';
import { ExportMenu } from './ExportMenu';
import { ImportButton } from './ImportButton';
import { ObjectSelect } from './ObjectSelect';
import { RowList } from './RowList';
import { TextInput } from './TextInput';
import { useDiagramObjects } from './useDiagramObjects';
import { useListUpdate } from './useListUpdate';

type Props = StandardEditorProps<ObjectLink[], unknown, MarinerOptions>;

/** The data links: what a click on each object opens. */
export const LinksEditor = ({ value: links = [], onChange, context: { options } }: Props) => {
  const objects = useDiagramObjects(options?.source ?? '');
  const warnings = useMemo(() => (objects ? warningsFor(links, objects) : []), [links, objects]);
  const { open, setOpen, update, add, change, remove } = useListUpdate(links, onChange);

  return (
    <RowList
      rowsName="data links"
      lines={links.map(({ objectId, url }, index) => ({
        object: objectId,
        detail: url,
        hasProblem: Boolean(warnings[index]),
      }))}
      open={open}
      onOpen={setOpen}
      renderForm={(index) => (
        <LinkRow
          number={index + 1}
          link={links[index]}
          objects={objects ?? []}
          warning={warnings[index]}
          onChange={(changes) => change(index, changes)}
          onRemove={() => remove(index)}
        />
      )}
      actions={
        <>
          <Button
            icon="plus"
            size="sm"
            variant="secondary"
            onClick={() => add(() => ({ objectId: '', url: '', newTab: false }))}
          >
            Add data link
          </Button>
          <ImportButton
            format={linkFormat}
            list={links}
            objects={objects}
            onImport={(next) => {
              update(next);
              setOpen(undefined);
            }}
          />
          <ExportMenu format={linkFormat} list={links} objects={objects} />
        </>
      }
    />
  );
};

/** Why each link can never open, or undefined for one that can. */
const warningsFor = (links: readonly ObjectLink[], objects: readonly DiagramObject[]): Array<string | undefined> => {
  const known = new Set([ALL_OBJECTS, ...objects.map(({ id }) => id)]);
  const linked = new Set<string>();
  return links.map(({ objectId }) => {
    if (!objectId) {
      return 'Choose an object';
    }
    if (!known.has(objectId)) {
      return `"${objectId}" is not in the diagram`;
    }
    if (linked.has(objectId)) {
      return `${objectId === ALL_OBJECTS ? 'All objects have' : `"${objectId}" has`} a link already, which is the one that opens`;
    }
    linked.add(objectId);
    return undefined;
  });
};

interface RowProps {
  number: number;
  link: ObjectLink;
  objects: readonly DiagramObject[];
  warning?: string;
  onChange: (changes: Partial<ObjectLink>) => void;
  onRemove: () => void;
}

const LinkRow = ({ number, link, objects, warning, onChange, onRemove }: RowProps) => {
  const styles = useStyles2(getStyles);
  const id = useId();

  return (
    <div role="group" aria-label={`Data link ${number}`} className={styles.row}>
      <Field label="Object" noMargin>
        <ObjectSelect
          id={`${id}-object`}
          objects={objects}
          value={link.objectId}
          onChange={(objectId) => onChange({ objectId })}
        />
      </Field>
      <Field label="URL" noMargin>
        <TextInput
          id={`${id}-url`}
          value={link.url}
          placeholder="https:// or /d/…"
          onCommit={(url) => onChange({ url })}
        />
      </Field>
      <div>
        <Checkbox
          label="Open in new tab"
          value={link.newTab}
          onChange={({ currentTarget }) => onChange({ newTab: currentTarget.checked })}
        />
      </div>
      {warning && (
        <div role="status" className={styles.warning}>
          <Icon name="exclamation-triangle" /> {warning}
        </div>
      )}
      <IconButton name="trash-alt" tooltip="Remove data link" className={styles.remove} onClick={onRemove} />
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  row: css({
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1),
    padding: theme.spacing(1),
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
  }),
  warning: css({ color: theme.colors.warning.text }),
  remove: css({ position: 'absolute', top: theme.spacing(1), right: theme.spacing(0.5) }),
});
