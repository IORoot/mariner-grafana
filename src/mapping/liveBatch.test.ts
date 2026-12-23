import { marinerMetricName, toLiveBatch } from './liveBatch';

describe('toLiveBatch', () => {
  it('groups the formatted text by object, then metric', () => {
    expect(
      toLiveBatch([
        { objectId: 'web', metric: 'cpu', text: '95%' },
        { objectId: 'web', metric: 'mem', text: '2 GiB' },
        { objectId: 'constructor', metric: 'cpu', text: '1%' },
      ])
    ).toEqual({ web: { cpu: '95%', mem: '2 GiB' }, constructor: { cpu: '1%' } });
  });

  it('sends nothing for a metric with no text', () => {
    expect(
      toLiveBatch([
        { objectId: 'web', metric: 'cpu', text: '95%' },
        { objectId: 'web', metric: 'mem' },
        { objectId: 'db', metric: 'cpu' },
      ])
    ).toEqual({ web: { cpu: '95%' } });
  });

  it('renames the metrics Mariner treats specially, so they show as ordinary text', () => {
    const texts = ['up', 'bw-up', 'bw-down'].map((metric) => ({ objectId: 'web', metric, text: '1' }));

    expect(toLiveBatch(texts)).toEqual({ web: { 'up:': '1', 'bw-up:': '1', 'bw-down:': '1' } });
    expect(marinerMetricName('up')).toBe('up:');
    expect(marinerMetricName('uptime')).toBe('uptime');
  });
});
