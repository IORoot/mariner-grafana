import { parse } from 'mariner-js';
import { SAMPLE_SOURCE } from './sampleSource';

describe('SAMPLE_SOURCE', () => {
  it('is a diagram Mariner can parse', async () => {
    const map = await parse(SAMPLE_SOURCE);

    expect(map.nodes.map((node) => node.id)).toEqual(['gateway', 'web', 'db']);
    expect(map.links).toHaveLength(2);
  });
});
