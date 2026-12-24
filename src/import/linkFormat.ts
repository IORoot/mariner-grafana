import { type ObjectLink } from '../links/objectLink';
import { readText, type ListFormat } from './listFormat';

/** The columns of a file with data links. */
export const linkFormat: ListFormat<ObjectLink> = {
  rowName: 'data link',
  matchOn: ['objectId'],
  firstCounts: true,
  columns: [
    { name: 'object', key: 'objectId', read: readText },
    { name: 'url', key: 'url', read: readText },
    { name: 'new_tab', key: 'newTab', fallback: false, read: readYesNo },
  ],
};

function readYesNo(value: unknown): boolean {
  // Not 1 and 0, because the end of a URL with an unquoted comma could pass for one.
  const written = String(value).trim().toLowerCase();
  if (['yes', 'true'].includes(written)) {
    return true;
  }
  if (['no', 'false'].includes(written)) {
    return false;
  }
  throw new Error('is not yes or no');
}
