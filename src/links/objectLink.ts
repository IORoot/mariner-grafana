import { locationUtil, textUtil, type InterpolateFunction } from '@grafana/data';
import { locationService } from '@grafana/runtime';

/** What a click on one object of the diagram opens. */
export interface ObjectLink {
  /** The id of an object or link in the diagram, or `ALL_OBJECTS`. */
  objectId: string;
  /** Where to go. It may have dashboard variables in it, and `${object}` for the id of the clicked object. */
  url: string;
  /** Whether to open it in a new tab, and not in place of the dashboard. */
  newTab: boolean;
}

export interface Destination {
  readonly href: string;
  /** The same place as a path within Grafana, if it is there, which can be gone to without loading the page again. */
  readonly path?: string;
}

const NOWHERE = 'about:blank';

/** Where a URL leads for the clicked object right now, or undefined if that is nowhere, or not safe to open. */
export const linkDestination = (
  url: string,
  objectId: string,
  replaceVariables: InterpolateFunction
): Destination | undefined => {
  // The same steps as Grafana's own data links. The check comes last, as a variable can hold anything.
  const filled = replaceVariables(url.replace(/\n/g, ''), { object: { value: objectId } }, 'percentencode');
  const safe = textUtil.sanitizeUrl(locationUtil.assureBaseUrl(filled));
  if (safe === NOWHERE || !URL.canParse(safe, document.baseURI)) {
    return undefined;
  }
  const { href } = new URL(safe, document.baseURI);
  const path = locationUtil.stripBaseFromUrl(href);
  return path.startsWith('/') ? { href, path } : { href };
};

/** Opens a link, for the object whose id it has. Call it while the click is being handled, or the browser may block a new tab. */
export const openLink = ({ objectId, url, newTab }: ObjectLink, replaceVariables: InterpolateFunction): void => {
  const destination = linkDestination(url, objectId, replaceVariables);
  if (!destination) {
    return;
  }
  if (newTab) {
    window.open(destination.href, '_blank', 'noopener,noreferrer');
  } else if (destination.path) {
    locationService.push(destination.path);
  } else {
    window.location.assign(destination.href);
  }
};
