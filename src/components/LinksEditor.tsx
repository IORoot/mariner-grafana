import React, { useId, useMemo } from 'react';
import { css } from '@emotion/css';
import { type GrafanaTheme2, type StandardEditorProps } from '@grafana/data';
import { Button, Checkbox, Field, Icon, IconButton, useStyles2 } from '@grafana/ui';
import { ALL_OBJECTS, objectName } from '../allObjects';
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
  const { open, setOpen, replace, add, change, remove } = useListUpdate(links, onChange);

  return (
    <RowList
      rowsName="data links"
      lines={links.map(({ objectId, url }, index) => ({
        texts: [objectName(objectId), url],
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
          <ImportButton format={linkFormat} list={links} objects={objects} onImport={replace} />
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
      <Field label="Object" noMargin className={styles.object}>
        <ObjectSelect
          id={`${id}-object`}
          objects={objects}
          value={link.objectId}
          onChange={(objectId) => onChange({ objectId })}
        />
      </Field>
      <Field label="URL" noMargin className={styles.url}>
        <TextInput
          id={`${id}-url`}
          value={link.url}
          placeholder="https:// or /d/…"
          onCommit={(url) => onChange({ url })}
        />
      </Field>
      <div className={styles.beside}>
        <Checkbox
          label="New tab"
          value={link.newTab}
          onChange={({ currentTarget }) => onChange({ newTab: currentTarget.checked })}
        />
        <IconButton name="trash-alt" tooltip="Remove data link" onClick={onRemove} />
      </div>
      {warning && (
        <div role="status" className={styles.warning}>
          <Icon name="exclamation-triangle" /> {warning}
        </div>
      )}
    </div>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  row: css({
    display: 'flex',
    // In a pane too narrow for all of them, the tickbox goes to the next line.
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: theme.spacing(1),
  }),
  object: css({ flex: '2 1 80px', minWidth: 0 }),
  url: css({ flex: '3 1 80px', minWidth: 0 }),
  // As high as the fields, to be level with them and not with their names.
  beside: css({ display: 'flex', alignItems: 'center', gap: theme.spacing(1), height: theme.spacing(4) }),
  warning: css({ flexBasis: '100%', color: theme.colors.warning.text }),
});
