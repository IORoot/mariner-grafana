// mariner-js and effect read `import.meta`, which is a syntax error in the CommonJS that Jest runs.
const { createTransformer } = require('@swc/jest').default ?? require('@swc/jest');

module.exports = {
  createTransformer(options) {
    const swc = createTransformer(options);
    return {
      ...swc,
      process: (code, filename, transformOptions) =>
        swc.process(
          code.replaceAll('import.meta', '({ url: require("url").pathToFileURL(__filename).href })'),
          filename,
          transformOptions
        ),
    };
  },
};
