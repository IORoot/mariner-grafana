import React, { useEffect, useId, useRef } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2, type StandardEditorProps } from '@grafana/data';
import { Button, Checkbox, Field, Icon, IconButton, useStyles2 } from '@grafana/ui';
import { type ObjectLink } from '../links/objectLink';
import { type DiagramObject } from '../mariner/diagramObjects';
import { type MarinerOptions } from '../types';
import { ObjectSelect } from './ObjectSelect';
import { TextInput } from './TextInput';
import { useDiagramObjects } from './useDiagramObjects';

type Props = StandardEditorProps<ObjectLink[], unknown, MarinerOptions>;

/** The data links: what a click on each object opens. */
export const LinksEditor = ({ value: links = [], onChange, context: { options } }: Props) => {
  const styles = useStyles2(getStyles);
  const objects = useDiagramObjects(options?.source ?? '');

  // Leaving a text field for a click elsewhere makes two changes, and Grafana can be too late with the value after
  // the first. Without this the second would undo it.
  const latest = useRef(links);
  useEffect(() => {
    latest.current = links;
  });
  const update = (change: (links: ObjectLink[]) => ObjectLink[]) => {
    latest.current = change(latest.current);
    onChange(latest.current);
  };

  return (
    <div className={styles.table}>
      {links.map((link, index) => (
        <LinkRow
          key={index}
          number={index + 1}
          link={link}
          objects={objects ?? []}
          warning={objects && warningFor(links, index, objects)}
          onChange={(changes) =>
            update((all) => all.map((other, i) => (i === index ? { ...other, ...changes } : other)))
          }
          onRemove={() => update((all) => all.filter((_, i) => i !== index))}
        />
      ))}
      <div>
        <Button
          icon="plus"
          size="sm"
          variant="secondary"
          onClick={() => update((all) => [...all, { objectId: '', url: '', newTab: false }])}
        >
          Add data link
        </Button>
      </div>
    </div>
  );
};

/** Why the link at this index can never open. */
const warningFor = (
  links: readonly ObjectLink[],
  index: number,
  objects: readonly DiagramObject[]
): string | undefined => {
  const { objectId } = links[index];
  if (!objectId) {
    return 'Choose an object';
  }
  if (!objects.some(({ id }) => id === objectId)) {
    return `"${objectId}" is not in the diagram`;
  }
  return links.findIndex((link) => link.objectId === objectId) < index
    ? `"${objectId}" has a link already, which is the one that opens`
    : undefined;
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
  table: css({ display: 'flex', flexDirection: 'column', gap: theme.spacing(1) }),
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
