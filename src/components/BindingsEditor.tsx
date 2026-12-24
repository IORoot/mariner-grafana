import React, { useId, useMemo } from 'react';
import { css } from '@emotion/css';
import { ThresholdsMode, type GrafanaTheme2, type StandardEditorProps, type ThresholdsConfig } from '@grafana/data';
import { Button, Combobox, Field, Icon, IconButton, Switch, useStyles2, useTheme2 } from '@grafana/ui';
import { ALL_OBJECTS, objectName } from '../allObjects';
import { bindingFormat } from '../import/bindingFormat';
import { type Aggregation, type Binding, type StepOverride } from '../mapping/binding';
import { mapBindings, type BindingWarning } from '../mapping/mapBindings';
import { overridesColour, switchStep } from '../mapping/thresholds';
import { type DiagramObject } from '../mariner/diagramObjects';
import { type MarinerInstanceState, type MarinerOptions } from '../types';
import { ExportMenu } from './ExportMenu';
import { ImportButton } from './ImportButton';
import { ObjectSelect } from './ObjectSelect';
import { RowList } from './RowList';
import { TextInput } from './TextInput';
import { useDiagramObjects } from './useDiagramObjects';
import { useListUpdate } from './useListUpdate';

type Props = StandardEditorProps<Binding[], unknown, MarinerOptions, MarinerInstanceState>;

const AGGREGATIONS: Array<{ value: Aggregation; label: string }> = [
  { value: 'last', label: 'Last' },
  { value: 'mean', label: 'Mean' },
  { value: 'max', label: 'Max' },
  { value: 'sum', label: 'Sum' },
];

/** The binding table: which series feed which objects. */
export const BindingsEditor = ({
  value: bindings = [],
  onChange,
  context: { data, options, instanceState },
}: Props) => {
  const objects = useDiagramObjects(options?.source ?? '');
  const refIds = [...new Set(data.flatMap(({ refId }) => refId ?? []))];
  const warnings = useMemo(
    () => (objects ? mapBindings(objects, bindings, data).warnings : []),
    [objects, bindings, data]
  );

  // A row can have two warnings. Reversed, so that the first is the one that stays.
  const warningOfRow = new Map(warnings.map((warning) => [warning.row, warning] as const).reverse());

  const { open, setOpen, replace, add, change, remove } = useListUpdate(bindings, onChange);
  const addBinding = () =>
    add((all) => {
      const labelName = all.at(-1)?.labelName ?? 'instance';
      return { objectId: '', labelName, labelValue: '', refId: '', metric: 'value', aggregation: 'last' };
    });

  return (
    <RowList
      rowsName="bindings"
      alwaysLines
      lines={bindings.map((binding, index) => ({
        texts: [summaryOf(binding)],
        hasProblem: warningOfRow.has(index),
      }))}
      open={open}
      onOpen={setOpen}
      renderForm={(index) => (
        <BindingRow
          number={index + 1}
          binding={bindings[index]}
          objects={objects ?? []}
          refIds={refIds}
          warning={warningOfRow.get(index)}
          thresholds={options?.thresholdColours ? instanceState?.thresholds?.[index] : undefined}
          onChange={(changes) => change(index, changes)}
          onRemove={() => remove(index)}
        />
      )}
      actions={
        <>
          <Button icon="plus" size="sm" variant="secondary" onClick={addBinding}>
            Add binding
          </Button>
          <ImportButton format={bindingFormat} list={bindings} objects={objects} onImport={replace} />
          <ExportMenu format={bindingFormat} list={bindings} objects={objects} />
        </>
      }
    />
  );
};

/** A binding on one line: what it feeds, and the label of the series that do. */
const summaryOf = ({ objectId, metric, labelName, labelValue }: Binding): string => {
  const value = objectId === ALL_OBJECTS ? 'its id' : labelValue || objectId;
  return `${objectName(objectId)}:${metric} > ${labelName}:${value}`;
};

interface RowProps {
  number: number;
  binding: Binding;
  objects: readonly DiagramObject[];
  refIds: readonly string[];
  warning?: BindingWarning;
  /** Absent while they do not colour anything. */
  thresholds?: ThresholdsConfig;
  onChange: (changes: Partial<Binding>) => void;
  onRemove: () => void;
}

const BindingRow = ({
  number,
  binding,
  objects,
  refIds,
  warning,
  thresholds,
  onChange: change,
  onRemove,
}: RowProps) => {
  const styles = useStyles2(getStyles);
  const id = useId();

  return (
    <div role="group" aria-label={`Binding ${number}`} className={styles.row}>
      <Field label="Object" noMargin>
        <ObjectSelect
          id={`${id}-object`}
          objects={objects}
          value={binding.objectId}
          onChange={(objectId) => change({ objectId })}
        />
      </Field>
      <Field label="Metric" noMargin>
        <TextInput id={`${id}-metric`} value={binding.metric} onCommit={(metric) => change({ metric })} />
      </Field>
      <Field label="Label" noMargin>
        <TextInput id={`${id}-label`} value={binding.labelName} onCommit={(labelName) => change({ labelName })} />
      </Field>
      {binding.objectId === ALL_OBJECTS ? (
        <Field label={'Show "no data"'} noMargin>
          <Switch
            id={`${id}-no-data`}
            value={binding.showNoData ?? false}
            onChange={({ currentTarget }) => change({ showNoData: currentTarget.checked })}
          />
        </Field>
      ) : (
        <Field label="Label value" noMargin>
          <TextInput
            id={`${id}-label-value`}
            value={binding.labelValue}
            placeholder={binding.objectId}
            onCommit={(labelValue) => change({ labelValue })}
          />
        </Field>
      )}
      <Field label="Query" noMargin>
        <Combobox
          id={`${id}-query`}
          options={[{ value: '', label: 'All queries' }, ...refIds.map((refId) => ({ value: refId, label: refId }))]}
          value={binding.refId ?? ''}
          onChange={({ value }) => change({ refId: value })}
        />
      </Field>
      <Field label="Combine series" noMargin>
        <Combobox
          id={`${id}-aggregation`}
          options={AGGREGATIONS}
          value={binding.aggregation ?? 'last'}
          onChange={({ value }) => change({ aggregation: value })}
        />
      </Field>
      {thresholds && (
        <StepSwitches
          thresholds={thresholds}
          overrides={binding.stepOverrides}
          onChange={(stepOverrides) => change({ stepOverrides })}
        />
      )}
      {warning && (
        <div role="status" className={styles.warning}>
          <Icon name="exclamation-triangle" /> {describeWarning(warning)}
        </div>
      )}
      <IconButton name="trash-alt" tooltip="Remove binding" className={styles.remove} onClick={onRemove} />
    </div>
  );
};

interface StepSwitchesProps {
  thresholds: ThresholdsConfig;
  overrides?: StepOverride[];
  onChange: (overrides: StepOverride[]) => void;
}

/** A switch for each threshold step, the highest first as in Grafana's own list. */
const StepSwitches = ({ thresholds: { mode, steps }, overrides, onChange }: StepSwitchesProps) => {
  const styles = useStyles2(getStyles);
  const { visualization } = useTheme2();
  const nameOf = (index: number) =>
    index === 0 ? 'base' : `${steps[index].value}${mode === ThresholdsMode.Percentage ? '%' : ''}`;

  return (
    <div role="group" aria-label="Colour from threshold" className={styles.steps}>
      <div>Colour from threshold</div>
      {steps
        .map(({ color }, index) => (
          <label key={index} className={styles.step}>
            <Switch
              aria-label={`Colour from ${nameOf(index)}`}
              value={overridesColour(steps, index, overrides)}
              onChange={({ currentTarget }) => onChange(switchStep(steps, index, overrides, currentTarget.checked))}
            />
            <span className={styles.swatch} style={{ background: visualization.getColorByName(color) }} />
            {nameOf(index)}
          </label>
        ))
        .reverse()}
    </div>
  );
};

const describeWarning = ({ type, binding }: BindingWarning): string => {
  const { objectId, labelName, labelValue, refId, metric } = binding;
  if (type === 'unknown-object') {
    return objectId ? `"${objectId}" is not in the diagram` : 'Choose an object';
  }
  const forAll = objectId === ALL_OBJECTS;
  if (type === 'duplicate-metric') {
    return `${forAll ? 'All objects have' : `"${objectId}" has`} a metric "${metric}" already, which this replaces`;
  }
  const series = `No series${refId ? ` from query ${refId}` : ''}`;
  return forAll
    ? `${series} has the id of an object as its ${labelName}`
    : `${series} has ${labelName} = "${labelValue || objectId}"`;
};

const getStyles = (theme: GrafanaTheme2) => ({
  row: css({
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: theme.spacing(1),
    padding: theme.spacing(1),
    border: `1px solid ${theme.colors.border.weak}`,
    borderRadius: theme.shape.radius.default,
  }),
  steps: css({
    gridColumn: '1 / -1',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing(0.5, 2),
    fontSize: theme.typography.bodySmall.fontSize,
    '> :first-child': { flexBasis: '100%', fontWeight: theme.typography.fontWeightMedium },
  }),
  step: css({ display: 'flex', alignItems: 'center', gap: theme.spacing(0.5), cursor: 'pointer' }),
  swatch: css({ width: 10, height: 10, borderRadius: theme.shape.radius.circle }),
  warning: css({ gridColumn: '1 / -1', color: theme.colors.warning.text }),
  remove: css({ position: 'absolute', top: theme.spacing(1), right: theme.spacing(0.5) }),
});
