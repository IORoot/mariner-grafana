# Mariner

A live map of your infrastructure in a Grafana dashboard. You write the map as text, connect it to your metrics, and each server, database and connection shows its own numbers. An object turns red when its metric crosses a threshold and grey when its data stops.

![A map of two web servers and a database with live CPU and query rates, above a CPU chart](https://raw.githubusercontent.com/IORoot/mariner-grafana/main/site/public/images/dashboard.png)

- **Any data source.** The panel reads what your Grafana queries return: Prometheus, Loki and others.
- **Your thresholds and units.** They are the standard Grafana panel settings.
- **Click to investigate.** Each object can open a dashboard, a runbook or any other link.
- **A view you choose.** Pan, zoom, rotate, look from above, and save the view with the dashboard.
- **Bulk editing.** Import and export bindings and data links as CSV or JSON.

## Use it

1. Add a visualization to a dashboard and choose **Mariner**.
2. Write your map in **Diagram source**, in [Mariner's text format](https://ioroot.github.io/mariner-docs/syntax/):

   ```
   router gateway "Gateway"
   server web "Web server"
   database db "Database"
   gateway --> web
   web --> db
   ```

3. Add a query that returns a series for each object, such as one per server.
4. Under **Bindings**, connect each object to its series by a label, such as `instance`.
5. Set the unit and thresholds as in any other panel.

## Data

The panel reads any query result with a number field. A binding picks a series by query, label name and label value. An empty label value means the id of the object.

Pick Instant as the query Type, not Range. With a Range query, a machine that stops reporting still shows its final reading and colour until that reading slides out of the dashboard's time window, so it looks healthy long after it has gone down. An Instant query returns only the newest reading, so a silent object goes grey shortly after its data stops.

## Network requests

The panel sends no data anywhere. If your diagram source names an image by its web address, your browser loads it from there.

## Help

- [Documentation](https://ioroot.github.io/mariner-grafana/)
- [Report a problem](https://github.com/IORoot/mariner-grafana/issues)

Requires Grafana 12.0.0 or later. This is version %VERSION% of the panel, drawing with Mariner.js %MARINER_VERSION%.
