/** The panel's version and the Mariner.js version it bundles, read from the main branch when the site builds. */
const base = 'https://raw.githubusercontent.com/IORoot/mariner-grafana/main/';

async function read(file: string): Promise<any> {
  const url = base + file;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} gave ${response.status}`);
  return response.json();
}

declare const data: { panel: string; marinerJs: string };
export { data };

export default {
  async load(): Promise<{ panel: string; marinerJs: string }> {
    const [pkg, lock] = await Promise.all([read('package.json'), read('package-lock.json')]);
    return { panel: pkg.version, marinerJs: lock.packages['node_modules/mariner-js'].version };
  },
};
