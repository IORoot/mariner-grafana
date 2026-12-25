# Mariner

A live map of your infrastructure in a Grafana dashboard. You write the map as text, connect it to your metrics, and each object shows its own numbers. An object turns red when its metric crosses a threshold and grey when its data stops.

## Use it

1. Add a visualization to a dashboard and choose **Mariner**.
2. Write your map in **Diagram source**, in [Mariner's text format](https://ioroot.github.io/mariner-docs/syntax/).
3. Add a query that returns a series for each object, such as one per server.
4. Under **Bindings**, connect each object to its series by a label, such as `instance`.
5. Set the unit and thresholds as in any other panel.

The full documentation is at [github.com/IORoot/mariner-grafana](https://github.com/IORoot/mariner-grafana).

Requires Grafana 12.0.0 or later. This is version %VERSION% of the panel, drawing with Mariner.js %MARINER_VERSION%.
