import webpack, { type Configuration } from 'webpack';
import { merge } from 'webpack-merge';
import grafanaConfig, { type Env } from './.config/webpack/webpack.config.ts';

const config = async (env: Env): Promise<Configuration> =>
  merge(await grafanaConfig(env), {
    plugins: [
      // mariner-js 0.4.0 points at a font that its npm package leaves out. This is the same file.
      // The pattern is anchored because a looser one would also match its own replacement.
      new webpack.NormalModuleReplacementPlugin(
        /^\.\.\/fonts\/departure-mono-latin-400-normal\.woff2$/,
        '@fontsource/departure-mono/files/departure-mono-latin-400-normal.woff2'
      ),
    ],
  });

export default config;
