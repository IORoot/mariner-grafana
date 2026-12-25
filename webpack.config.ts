import fs from 'fs';
import path from 'path';
import ReplaceInFileWebpackPlugin from 'replace-in-file-webpack-plugin';
import webpack, { type Configuration } from 'webpack';
import { merge } from 'webpack-merge';
import grafanaConfig, { type Env } from './.config/webpack/webpack.config.ts';

// The Mariner.js version actually bundled, read from its installed package.json.
const marinerVersion = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'node_modules/mariner-js/package.json'), 'utf8')
).version;

const config = async (env: Env): Promise<Configuration> =>
  merge(await grafanaConfig(env), {
    plugins: [
      // Fills %MARINER_VERSION% in the plugin description and README, as the grafana config does for %VERSION%.
      new ReplaceInFileWebpackPlugin([
        {
          dir: 'dist',
          test: [/(^|\/)plugin\.json$/, /(^|\/)README\.md$/],
          rules: [{ search: /%MARINER_VERSION%/g, replace: marinerVersion }],
        },
      ]),
      // mariner-js 0.4.1 points at a font that its npm package leaves out. This is the same file.
      // The pattern is anchored because a looser one would also match its own replacement.
      new webpack.NormalModuleReplacementPlugin(
        /^\.\.\/fonts\/departure-mono-latin-400-normal\.woff2$/,
        '@fontsource/departure-mono/files/departure-mono-latin-400-normal.woff2'
      ),
    ],
  });

export default config;
