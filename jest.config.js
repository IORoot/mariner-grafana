// force timezone to UTC to allow tests to work regardless of local timezone
// generally used by snapshots, but can affect specific tests
process.env.TZ = 'UTC';

const { grafanaESModules, nodeModulesToTransform } = require('./.config/jest/utils');
const baseConfig = require('./.config/jest.config');

module.exports = {
  // Jest configuration provided by Grafana scaffolding
  ...baseConfig,
  moduleNameMapper: {
    ...baseConfig.moduleNameMapper,
    // mariner-js only has an `import` export, which Jest's CommonJS resolver does not look at.
    '^mariner-js$': '<rootDir>/node_modules/mariner-js/dist/index.mjs',
  },
  transform: {
    // First match wins, so this comes before the scaffold's own transform.
    '/node_modules/(mariner-js|effect)/.+\\.m?js$': [
      '<rootDir>/jest-esm-transform.js',
      { jsc: { parser: { syntax: 'ecmascript' }, target: 'es2022' } },
    ],
    ...baseConfig.transform,
  },
  // mariner-js and some of its dependencies are published as ES modules only.
  transformIgnorePatterns: [nodeModulesToTransform([...grafanaESModules, 'mariner-js', 'three', 'effect'])],
};
