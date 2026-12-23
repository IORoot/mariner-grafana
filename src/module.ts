import { PanelPlugin } from '@grafana/data';
import { MarinerPanel } from './components/MarinerPanel';
import { SourceEditor } from './components/SourceEditor';
import { SAMPLE_SOURCE } from './sampleSource';
import { type MarinerOptions } from './types';

export const plugin = new PanelPlugin<MarinerOptions>(MarinerPanel).setPanelOptions((builder) =>
  builder.addCustomEditor({
    id: 'source',
    path: 'source',
    name: 'Diagram source',
    description: "The diagram, in Mariner's text format",
    editor: SourceEditor,
    defaultValue: SAMPLE_SOURCE,
  })
);
