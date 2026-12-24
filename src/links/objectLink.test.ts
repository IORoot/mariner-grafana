import { type InterpolateFunction, locationUtil } from '@grafana/data';
import { linkDestination } from './objectLink';

/** Knows one variable, and encodes it as Grafana does when asked for that. */
const variables =
  (host: string): InterpolateFunction =>
  (text, _scopedVars, format) =>
    text.replace('${host}', format === 'percentencode' ? encodeURIComponent(host) : host).replace('${host:raw}', host);

const destination = (url: string, host = 'web 1&2') => linkDestination(url, 'web', variables(host));

const grafanaAt = (appSubUrl: string) =>
  locationUtil.initialize({
    config: { appSubUrl } as Parameters<typeof locationUtil.initialize>[0]['config'],
    getTimeRangeForUrl: jest.fn(),
    getVariablesUrlParams: jest.fn(),
  });
afterEach(() => grafanaAt(''));

describe('linkDestination', () => {
  it('fills in variables, encoded so that they cannot break the URL', () => {
    expect(destination('https://example.com/?host=${host}')).toEqual({
      href: 'https://example.com/?host=web%201%262',
    });
  });

  it.each([
    ['a path', '/d/abc?var-host=web#top'],
    ['a path without its first slash', 'd/abc?var-host=web#top'],
    ['a full URL', 'http://localhost/d/abc?var-host=web#top'],
  ])('knows %s to be inside Grafana', (_, url) => {
    expect(destination(url)).toEqual({
      href: 'http://localhost/d/abc?var-host=web#top',
      path: '/d/abc?var-host=web#top',
    });
  });

  it('knows its way when Grafana is not at the root of its host', () => {
    grafanaAt('/grafana');
    const inside = { href: 'http://localhost/grafana/d/abc', path: '/d/abc' };
    expect(destination('/d/abc')).toEqual(inside);
    expect(destination('/grafana/d/abc')).toEqual(inside);
    expect(destination('http://localhost/other')).toEqual({ href: 'http://localhost/other' });
  });

  it('does not take another host for a path in Grafana', () => {
    expect(destination('//example.com/d/abc')).toEqual({ href: 'http://example.com/d/abc' });
  });

  it.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'java\tscript:alert(1)',
    '&#106;avascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:alert(1)',
  ])('leads nowhere for the unsafe URL %j', (url) => {
    expect(destination(url)).toBeUndefined();
  });

  it('leads nowhere when a variable makes the URL unsafe', () => {
    expect(destination('${host:raw}', 'javascript:alert(1)')).toBeUndefined();
  });

  it.each(['', '  ', 'http://'])('leads nowhere for %j, which is no URL', (url) => {
    expect(destination(url)).toBeUndefined();
  });
});
