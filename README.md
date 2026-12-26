# Mariner panel for Grafana

![Panel 1.0.1](https://img.shields.io/badge/Panel-1.0.1-555) ![Mariner.js 0.6.0](https://img.shields.io/badge/Mariner.js-0.6.0-e03a2f) ![Grafana >=12.0.0](https://img.shields.io/badge/Grafana-%3E%3D12.0.0-f46800) <!-- versions -->

A live map of your infrastructure in a Grafana dashboard. You write the map as text, connect it to the metrics you already have, and each server, database and connection shows its own numbers. An object turns red when its metric crosses a threshold and grey when its data stops.

![A map of two web servers and a database with live CPU and query rates, above a CPU chart](docs/images/dashboard.png)

- **Any data source.** The panel reads whatever your Grafana queries return: Prometheus, Loki and others.
- **Your thresholds and units.** They are the standard Grafana panel settings.
- **Click to investigate.** Each object can open a dashboard, a runbook or any other link.
- **A view you choose.** Pan, zoom, rotate, look from above, and save the view with the dashboard.

## Quick start

You need [Node.js](https://nodejs.org) 24 or later, and Docker.

```sh
git clone https://github.com/IORoot/mariner-grafana.git
cd mariner-grafana
npm ci
npm run build
docker compose -f examples/tutorial/docker-compose.yaml up -d
```

This starts Grafana at <http://localhost:3000> with the plugin and some demo servers to monitor. Then follow [Getting started](https://ioroot.github.io/mariner-grafana/getting-started) to build your first live map.

## Documentation

| Page                                                                        | What it covers                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------ |
| [Getting started](https://ioroot.github.io/mariner-grafana/getting-started) | A full tutorial, from an empty dashboard to a live map |
| [Install](https://ioroot.github.io/mariner-grafana/install)                 | Add the plugin to your own Grafana, and update it      |
| [Use live data](https://ioroot.github.io/mariner-grafana/live-data)         | Connect objects to Prometheus, Loki and other sources  |
| [Panel options](https://ioroot.github.io/mariner-grafana/options)           | Every setting, button and mouse control                |
| [Troubleshooting](https://ioroot.github.io/mariner-grafana/troubleshooting) | What to check when something is not right              |

The [documentation site](https://ioroot.github.io/mariner-grafana/) is built from [`site/`](site) and is published from `main`.

The map's text format is Mariner's own. See the [Mariner syntax guide](https://ioroot.github.io/mariner-docs/syntax/).

## Requirements

Grafana 12.0.0 or later. The plugin is not signed or in the Grafana catalogue yet, so your Grafana has to [allow it](https://ioroot.github.io/mariner-grafana/install#allow-the-plugin).

## Development

```sh
npm run dev         # rebuild on every change
npm run server      # Grafana at http://localhost:3000, with the plugin and a sample dashboard
npm run test:ci     # unit tests
npm run typecheck
npm run lint
```

`npm run server` and the tutorial both use port 3000, so run one at a time.

## Licence

[Apache 2.0](LICENSE)
