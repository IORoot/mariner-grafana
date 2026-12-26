# Install

<script setup>
import { data as versions } from './versions.data.mts';
</script>

This page adds the plugin to a Grafana you run yourself, version 12.0.0 or later. The current release is panel version {{ versions.panel }}, which draws with Mariner.js {{ versions.marinerJs }}. To try it out first, use the [tutorial](./getting-started.md), which brings its own Grafana.

The plugin is not signed or in the Grafana catalogue yet. You build it from the code and tell Grafana to allow it. Grafana Cloud does not run unsigned plugins.

## Build it

You need [Node.js](https://nodejs.org) 24 or later.

```sh
git clone https://github.com/IORoot/mariner-grafana.git
cd mariner-grafana
npm ci
npm run build
```

The finished plugin is the `dist` folder.

## Grafana in Docker

Mount `dist` as the plugin's folder and allow the plugin:

```sh
docker run -d --name grafana -p 3000:3000 \
  -v "$PWD/dist:/var/lib/grafana/plugins/marinerjs-mariner-panel:ro" \
  -e GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS=marinerjs-mariner-panel \
  grafana/grafana:12.4.18
```

In Docker Compose, add the same two settings to your Grafana service:

```yaml
services:
  grafana:
    image: grafana/grafana:12.4.18
    environment:
      GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS: marinerjs-mariner-panel
    volumes:
      - /path/to/mariner-grafana/dist:/var/lib/grafana/plugins/marinerjs-mariner-panel:ro
```

## Grafana on a server

1. Copy the contents of `dist` into a folder called `marinerjs-mariner-panel` in Grafana's plugin folder. That is `/var/lib/grafana/plugins` in the Linux packages, or the `plugins` path in `grafana.ini`:

   ```sh
   sudo mkdir -p /var/lib/grafana/plugins/marinerjs-mariner-panel
   sudo cp -R dist/. /var/lib/grafana/plugins/marinerjs-mariner-panel/
   ```

2. [Allow the plugin](#allow-the-plugin).
3. Restart Grafana:

   ```sh
   sudo systemctl restart grafana-server
   ```

### Allow the plugin

Grafana does not load unsigned plugins unless you name them. In `grafana.ini`:

```ini
[plugins]
allow_loading_unsigned_plugins = marinerjs-mariner-panel
```

Or set the environment variable `GF_PLUGINS_ALLOW_LOADING_UNSIGNED_PLUGINS=marinerjs-mariner-panel`. If you already allow other plugins, separate the names with commas.

## Check that it worked

In Grafana, open **Administration → Plugins and data → Plugins** and search for **Mariner**. It is also in the list of visualizations when you add a panel. If it is missing, see [Troubleshooting](./troubleshooting.md#mariner-is-not-in-the-list-of-visualizations).

## Update

```sh
git pull
npm ci
npm run build
```

Replace the plugin's folder with the new `dist`, restart Grafana, and reload your browser with Cmd+Shift+R, or Ctrl+Shift+R on Windows and Linux. Your dashboards keep their maps and settings. Changes are listed in the [changelog](https://github.com/IORoot/mariner-grafana/blob/main/CHANGELOG.md).
