import { colorManipulator, getScaleCalculator, type GrafanaTheme2, type Threshold } from '@grafana/data';
import { type StepOverride } from './binding';
import { type BindingResult } from './mapBindings';

const idOf = (steps: readonly Threshold[], index: number): StepOverride['step'] =>
  index === 0 ? 'base' : steps[index].value;

/** The top step overrides unless told otherwise. A list with only a base step has no top step. */
const isDefault = (steps: readonly Threshold[], index: number): boolean => index > 0 && index === steps.length - 1;

/** Whether the step at this index gives the object its colour. */
export const overridesColour = (
  steps: readonly Threshold[],
  index: number,
  overrides: readonly StepOverride[] = []
): boolean => overrides.find(({ step }) => step === idOf(steps, index))?.on ?? isDefault(steps, index);

/** The list with the switch of one step set. Only what differs from the default is kept, so the top step can move. */
export const switchStep = (
  steps: readonly Threshold[],
  index: number,
  overrides: readonly StepOverride[] = [],
  on: boolean
): StepOverride[] => {
  const id = idOf(steps, index);
  const others = overrides.filter(({ step }) => step !== id);
  return on === isDefault(steps, index) ? others : [...others, { step: id, on }];
};

/** The colour of each object that has a value on a step that overrides. The most severe such step wins. */
export function thresholdColours(results: readonly BindingResult[], theme: GrafanaTheme2): Map<string, string> {
  const worst = new Map<string, { severity: number; colour: string }>();
  for (const result of results) {
    if (result.state === 'no-data') {
      continue;
    }
    const { binding, field, value } = result;
    const steps = field.config.thresholds?.steps ?? [];
    // Not the display processor's colour, which follows value mappings and the field's colour mode.
    const active = getScaleCalculator(field, theme)(value).threshold;
    const index = steps.findIndex((step) => step === active);
    if (index < 0 || !overridesColour(steps, index, binding.stepOverrides)) {
      continue;
    }
    // The lists of two bindings can differ in length, so a step ranks by how far up its own list it is.
    const severity = index / Math.max(steps.length - 1, 1);
    if (severity > (worst.get(binding.objectId)?.severity ?? -1)) {
      worst.set(binding.objectId, { severity, colour: toHex(steps[index].color, theme) });
    }
  }
  return new Map([...worst].map(([objectId, { colour }]) => [objectId, colour]));
}

/** Mariner reads only #rrggbb. By way of rgb(), because asHexString leaves #rgb as it is. */
const toHex = (colour: string, theme: GrafanaTheme2): string => {
  const { asHexString, asRgbString } = colorManipulator;
  return asHexString(asRgbString(theme.visualization.getColorByName(colour))).slice(0, 7);
};
