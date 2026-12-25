# Documentation site for the Mariner Grafana panel

This branch holds only the documentation site, built with [VitePress](https://vitepress.dev). The plugin's code is on `main`. The two share no history, so do not merge one into the other.

```sh
npm ci
npm run dev      # preview while you write
npm run build && npm run check
```

Every push to this branch builds the site and publishes it to <https://ioroot.github.io/mariner-grafana/>.
