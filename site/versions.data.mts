/** The panel's version and the Mariner.js version it bundles, read from this repository when the site builds. */
import { readFile } from 'node:fs/promises';

async function read(file: string): Promise<any> {
  return JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
}

declare const data: { panel: string; marinerJs: string };
export { data };

export default {
  async load(): Promise<{ panel: string; marinerJs: string }> {
    const [pkg, lock] = await Promise.all([read('package.json'), read('package-lock.json')]);
    return { panel: pkg.version, marinerJs: lock.packages['node_modules/mariner-js'].version };
  },
};
