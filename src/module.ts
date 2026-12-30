import { FieldConfigProperty, PanelPlugin } from '@grafana/data';
import { rendererNames } from 'mariner-js';
import { BindingsEditor } from './components/BindingsEditor';
import { LinksEditor } from './components/LinksEditor';
import { MarinerPanel } from './components/MarinerPanel';
import { SourceEditor } from './components/SourceEditor';
import { SAMPLE_SOURCE } from './sampleSource';
import { type MarinerOptions } from './types';

export const plugin = new PanelPlugin<MarinerOptions>(MarinerPanel)
  .useFieldConfig({
    // The ones that would do nothing here. What is left decides how a value reads.
    disableStandardOptions: [
      FieldConfigProperty.DisplayName,
      FieldConfigProperty.Color,
      FieldConfigProperty.Links,
      FieldConfigProperty.Actions,
      FieldConfigProperty.Filterable,
    ],
  })
  .setPanelOptions((builder) =>
    builder
      .addSelect({
        path: 'renderer',
        name: 'Renderer',
        description: 'The style the diagram is drawn in',
        defaultValue: '',
        settings: {
          options: [
            { value: '', label: "Use the diagram's own" },
            ...rendererNames().map((name) => ({ value: name, label: name })),
          ],
        },
      })
      .addCustomEditor({
        id: 'source',
        path: 'source',
        name: 'Diagram source',
        description: "The diagram, in Mariner's text format",
        editor: SourceEditor,
        defaultValue: SAMPLE_SOURCE,
      })
      .addCustomEditor({
        id: 'bindings',
        path: 'bindings',
        name: 'Bindings',
        description: 'The series that feed each object. An empty label value means the id of the object.',
        editor: BindingsEditor,
        defaultValue: [],
      })
      .addCustomEditor({
        id: 'links',
        path: 'links',
        name: 'Data links',
        description:
          'What a click on an object opens. A URL can have dashboard variables in it, such as ${name}, and ${object} for the id of the object.',
        editor: LinksEditor,
        defaultValue: [],
      })
      .addBooleanSwitch({
        path: 'thresholdColours',
        name: 'Threshold colours',
        description:
          "Let thresholds colour the objects. Each binding chooses which steps do. Off keeps the diagram's own.",
        defaultValue: true,
      })
      .addBooleanSwitch({
        path: 'showLabels',
        name: 'Labels',
        description: 'Show names and live values on the diagram',
        defaultValue: true,
      })
      .addBooleanSwitch({
        path: 'wheelZoom',
        name: 'Zoom with the mouse wheel',
        description: 'Off, the mouse wheel scrolls the dashboard over the diagram. Dragging still moves the diagram.',
        defaultValue: true,
      })
  );
