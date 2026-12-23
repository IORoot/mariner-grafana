# Mariner Grafana Panel: Design Spec

Status: ready-for-agent (tracker publishing pending; see Further Notes)
Date: 2026-12-23

## Problem Statement

Infrastructure in Grafana is shown as charts and tables, which makes it hard to see the state of the whole estate at once. The user has a Mariner diagram (mariner.js, an isometric infrastructure map) that describes their infrastructure, but it is static and lives outside Grafana. They want a live view of their infrastructure inside Grafana: the Mariner map at the top of a dashboard, coloured and labelled from real metrics pulled from whatever data source the dashboard already uses (Prometheus, Loki, or others), with the usual Grafana panels below it.

## Solution

A Grafana panel plugin, "Mariner", that renders a Mariner diagram and drives it from the dashboard's existing queries.

- The diagram source is Mariner's own `.mariner` text, edited in a code editor inside the panel options.
- The user binds Mariner objects to query series in a table in the panel options. Each binding picks an object, a series label matcher, a metric, an aggregation, and an optional threshold override.
- Objects are coloured by default with the diagram's own colours. The top Grafana threshold can turn an object red. Other threshold steps can also be made to override the colour, per step.
- Values refresh on the dashboard's refresh interval.
- Clicking an object can open a Grafana data link set per object.
- The camera can be moved in view mode and saved. The saved view is restored on every dashboard load. Resizing the panel re-lays out the diagram and keeps the camera.
- No custom data source. No Grafana Live streaming in v1. No connection to Mariner's own update server or `mariner-poller`.

## User Stories

1. As a dashboard author, I want to add a Mariner panel to a dashboard, so that I can see my infrastructure diagram in Grafana.
2. As a dashboard author, I want the Mariner panel to sit at the top of a dashboard with ordinary Grafana panels below it, so that the map and its supporting metrics live on one page.
3. As a dashboard author, I want to paste or edit my `.mariner` diagram source in the panel options, so that I do not have to host a separate file.
4. As a dashboard author, I want parse errors in my diagram source to be shown inline in the editor, so that I can find and fix the mistake quickly.
5. As a dashboard author, I want the map to keep showing the last valid diagram while my source is broken, so that the dashboard does not go blank while I type.
6. As a dashboard author, I want to bind a Mariner object to a metric from any Grafana data source, so that the object reflects live state.
7. As a dashboard author, I want to pick the Mariner object for each binding from a dropdown of the objects in my diagram, so that I cannot mistype an object ID.
8. As a dashboard author, I want to match a query series to an object by a label, so that one query can feed many objects (for example, Prometheus `instance` to a host object).
9. As a dashboard author, I want to choose the metric name each binding feeds into an object, so that one object can show several metrics.
10. As a dashboard author, I want to choose how multiple series matching one object are combined (last, mean, max, or sum), with last as the default, so that I control what the object reflects.
11. As a dashboard author, I want an object with a binding but no matching series to show a neutral colour and a "no data" label, so that I can tell missing data from a healthy value.
12. As a dashboard author, I want an object's colour to stay as the diagram defines it until the metric reaches the top threshold, so that the map keeps its designed look most of the time.
13. As a dashboard author, I want the top threshold to turn the object red, so that problems are obvious at a glance.
14. As a dashboard author, I want to mark any other threshold step as a colour override, so that I can add intermediate warnings if I want them.
15. As a dashboard author, I want to turn off Grafana threshold colouring entirely, so that the map shows only the diagram's own colours.
16. As a dashboard author, I want a value label shown on each bound object, so that I can read the number without hovering.
17. As a dashboard author, I want the map to refresh on the dashboard's refresh interval, so that it stays current with the rest of the dashboard.
18. As a dashboard author, I want a warning in the editor when a binding names an object that is not in the diagram, or when a binding has no series, so that I can fix broken bindings.
19. As a dashboard author, I want unknown bindings to be ignored at runtime without breaking the rest of the map, so that one bad binding does not take the dashboard down.
20. As a dashboard author, I want to attach an optional Grafana data link to an object, so that clicking it opens a related dashboard or URL.
21. As a dashboard author, I want objects with no data link to do nothing when clicked, so that clicks are not misleading.
22. As a dashboard author, I want to pick the renderer style in the panel options, with the header's renderer used by default, so that the map can match the diagram's style or override it.
23. As a dashboard viewer, I want to pan, rotate and zoom the map with the mouse, so that I can look at parts of the infrastructure in detail.
24. As a dashboard viewer, I do not want to change the diagram layout or nodes in view mode, so that the view stays read-only.
25. As a dashboard author, I want to move the camera and save that view, so that the map opens at the view I chose on every dashboard load.
26. As a dashboard author, I want to reset the camera to the saved view, so that I can undo my own panning and zooming.
27. As a dashboard author, I want to see a "modified" indicator when the camera has moved away from the saved view, so that I know whether my saved view is current.
28. As a dashboard author, I want the camera to be kept when the panel is resized, so that resizing a dashboard does not lose my view.
29. As a dashboard author, I want the diagram to re-lay out to fill the panel when it is resized, so that the map uses the space I give it.
30. As a dashboard author, I want to edit the diagram and bindings in the panel editor only, so that the live dashboard cannot be changed by accident.
31. As a dashboard author, I want the panel to work with any Grafana data source that returns data frames, so that I am not limited to Prometheus.
32. As a dashboard author, I want the panel to work with both Prometheus and Loki data, so that I can show metric and log-derived state on the same map.
33. As a dashboard author, I want the panel to keep working when the dashboard's time range or refresh changes, so that the map follows the dashboard.
34. As a platform engineer, I want the plugin to be private and unsigned, so that I can run it in my own Grafana without publishing it.
35. As a platform engineer, I want the plugin built with the standard Grafana plugin scaffold on Grafana 12, so that upgrades follow Grafana's supported path.
36. As a platform engineer, I want the mapping from data to the diagram tested without a running Grafana, so that regressions are caught quickly.
37. As a maintainer, I want the plugin to depend on the published `mariner-js` package at a pinned version, so that the plugin builds without a local checkout of Mariner.
38. As a maintainer, I want the diagram and its renderer disposed when the panel is removed, so that the dashboard does not leak WebGL contexts or memory.

## Implementation Decisions

- **Plugin type:** a single Grafana panel plugin. No data source plugin.
- **Stack:** Grafana 12, React, TypeScript, scaffolded with the standard Grafana plugin create tool. Private and unsigned.
- **Mariner dependency:** the published `mariner-js` package, pinned to a specific version (0.3.1 at time of writing; confirm the latest at build time). Not a local checkout. The Mariner renderer (Three.js) is bundled as a regular dependency, so the plugin bundle is large. Accepted for v1.
- **Rendering:** in-process. The panel parses the diagram source with Mariner's parser, mounts the view into the panel's container, and applies live values through the view's update method. There is no HTTP update server and no token.
- **Diagram source:** Mariner's text diagram format, held as a string in the panel options. The panel does not use a JSON diagram format.
- **Bindings:** stored in panel options, keyed by Mariner object ID. The `.mariner` source is not changed by bindings, because Mariner's diagram format has no metric or threshold syntax.
- **Binding fields:** object ID (chosen from the parsed diagram's objects), series label matcher, metric name, aggregation (last, mean, max, sum; default last), and per-threshold-step override flag.
- **Mapping:** a pure translation from query data frames plus bindings to a Mariner live batch. Series are matched to objects by the configured label. Unknown object IDs and series with no match are ignored at runtime.
- **Colour rules:**
  - Default: the diagram's own colour.
  - Threshold steps marked as overrides (default: only the top step) supply the colour passed to Mariner as a live colour.
  - A global switch disables threshold colouring entirely.
- **No data:** a binding with no matching series sends no value for that metric; the object is drawn in a neutral "no data" colour with a "no data" label. No stale number is shown.
- **Value label:** the aggregated value and unit are shown on each bound object.
- **Refresh:** driven by the dashboard's refresh interval through normal query execution. No streaming in v1.
- **Editor:**
  - A code editor for the `.mariner` source with inline parse errors. On a parse error, the last valid diagram stays on screen.
  - A binding table: one row per binding, object ID dropdown populated from the parsed diagram.
  - Editor warnings for bindings naming objects absent from the diagram and bindings with no series.
  - A renderer override selector. Default is the renderer named in the diagram header.
- **Click behaviour:** each object may have an optional Grafana data link. Objects without a link do nothing on click.
- **Camera:**
  - Stored in panel options, not in the diagram header. The `.mariner` source is not changed by camera saves.
  - View mode toolbar: Save view, Reset to saved, and a "modified" indicator enabled whenever the current camera differs from the saved one (the indicator listens for the camera change event).
  - The saved camera is applied when the view is created, on each dashboard load.
  - Mouse camera moves are allowed in view mode. Diagram editing is not allowed in view mode.
  - Programmatic camera changes do not raise the change event, so the panel tracks its own saved state.
- **Resize:** the diagram re-lays out to the new panel size and the camera is kept.
- **Disposal:** on panel removal or re-render, the plugin disconnects any listeners and disposes the Mariner view. The host element is removed or cleared by the plugin, because Mariner does not clear it.
- **Not in v1:**
  - Grafana Live streaming.
  - Mariner's update server (`/update`, `/events`) and `mariner-poller`.
  - Editing the diagram in view mode.
  - Writing camera state into the `.mariner` header.

## Testing Decisions

- **What makes a good test:** tests exercise external behaviour, meaning inputs (data frames, bindings, diagram source, panel options) and observable outputs (the live batch sent to Mariner, the editor warnings produced, the camera saved to options). They do not assert on internal Three.js objects or on the component tree.
- **Primary seam:** the mapping function, which takes the parsed diagram's object IDs, the bindings, and the query data frames, and returns a live batch plus warnings. It is pure and has no Grafana or browser dependency, so it is unit-tested directly with sample frames.
- **Secondary tests:**
  - Options and binding validation: unknown IDs, empty series, and threshold override flags, tested as pure functions.
  - Camera state transitions: save, reset, and the modified indicator, tested as pure state logic.
- **Modules tested:**
  - The mapping function, with cases for label matching, each aggregation, no data, unknown IDs, and threshold overrides (including the default top-step-only rule and the global switch off).
  - Binding and option validation.
  - Camera save, reset, and modified state.
- **Manual end-to-end check:** the panel is loaded in a local Grafana 12 dev instance with a real Prometheus data source, with at least one diagram and bindings. Screenshots are taken for each of: default colours, top threshold red, no-data object, saved camera after reload, and resize keeping the camera.
- **Prior art:** none in this repo, which is currently empty. Mariner's own test suite (Vitest, under the mariner monorepo) shows the style of unit tests for Mariner's core, and the Grafana plugin scaffold's default test setup applies to the plugin.
- **What the tests cannot prove:**
  - How the diagram looks against live production data at scale.
  - Behaviour on Grafana versions other than the one targeted (Grafana 12).
  - Visual fidelity of Mariner's WebGL rendering across browsers and GPUs.
  - Resize behaviour across all three Mariner renderers. The code was read but not run for the pixel and lowpoly renderers.

## Out of Scope

- A custom Grafana data source plugin.
- Grafana Live or any streaming transport.
- Mariner's HTTP update server and the `mariner-poller` service.
- Editing the diagram (nodes, links, layout) in view mode.
- Writing camera state back to the `.mariner` source.
- Publishing or signing the plugin for distribution.
- Mobile or touch-specific interaction design.
- Alerting or notifications driven by object state.
- Historical playback of object state over time.

## Further Notes

- **Seam:** the one new seam is the mapping function described under Testing Decisions. The existing Mariner seams (`parse`, `render`, `view.update`, `view.dispose`, `view.getViewState`, `view.setCamera`, and the `camera` event) are used as they are. No new seam is needed in Mariner.
- **Verified facts underpinning the design** (from reading the Mariner code, not running it):
  - The `.mariner` header has no metric, threshold, or binding syntax.
  - Live values are applied at runtime with per-object, per-metric values, optional colours, and rejected-ID reporting.
  - The camera can be read, set, and observed through the view.
  - Resizing keeps the camera in the three-js renderer path. The pixel and lowpoly renderers were not confirmed.
- **Repository:** `/Users/andypearson/Code/mariner-grafana` was empty when this spec was written and is not a git repository.
- **Issue tracker:** no issue tracker is configured for this repo, so the spec could not be published there and the `ready-for-agent` label could not be applied. Run `/setup-matt-pocock-skills` to configure the tracker, then publish this spec there.
- **Scope confirmation:** the final scope question (Q27) was not answered directly; the `/to-spec` request was taken as confirmation of the design.
- **Open risks:** the plugin bundle size (Three.js) and the Mariner version pin are the main ongoing costs. The bundle size was accepted in Q18; the version pin follows the agreed plan to depend on the published package.

## Amendments After Research

Checked against published `mariner-js` 0.3.2 and a running Grafana 12.4.18. Where these differ from the sections above, these win.

- **Version:** pin `mariner-js` 0.3.2. Version 0.3.1 was never published. The package references a font it does not ship, so the plugin build supplies that font itself.
- **Object colour:** Mariner discards the live colour on a value. Objects are tinted by giving the view a copy of the parsed map with changed object colours. The user's diagram source is never edited. Colours must be converted to hex first, because other formats are ignored silently.
- **Top threshold:** a threshold list with only its base step has no top threshold, so nothing is overridden. The default override colour is the colour of the step itself, which is red in Grafana's default thresholds.
- **Bindings:** stored as an array of rows, not an object keyed by ID. Grafana deep-merges option changes, so deleted keys would come back. A saved camera always writes every field for the same reason.
- **Labels:** values are sent as text already formatted by Grafana (value and unit), so Mariner's built-in percentage colours do not apply. Metrics are hidden until shown, so the panel shows each bound metric after its first value.
- **Staleness:** Mariner's own staleness timer is effectively disabled. Grafana's refresh decides what is current.
- **Saving the camera:** "Save view" writes to the panel options. In view mode Grafana keeps that change only in the current tab until the dashboard is saved, so the panel tells the user to save the dashboard. The panel does not call Grafana's dashboard API itself.
- **Fit and resize:** with no saved camera, the diagram is fitted to the panel on load and on resize until the user moves the camera. With a saved or moved camera, resizing keeps that camera and shows more or less of the map. Resizing does not rearrange the objects.
- **Modified indicator:** cameras are compared with a small tolerance, because Mariner can nudge the camera itself.
- **Mariner's own controls:** its click-to-open metrics panel, reset button and other built-in controls that conflict with the panel's behaviour are hidden or cleared.
- **Parse errors:** the source is parsed before rendering, so an error never clears the diagram on screen.
- **Mapping code:** has no runtime import from Mariner, so it can be tested without a browser.

Decided while building:

- **Live values:** they are put on the copy of the map that also carries the colours, not sent through the view's update method. That method redraws the whole diagram on every call, which stopped the page for seconds with many metrics.
- **Opening camera:** the saved camera comes first, then the camera in the diagram's header, then the fit.
- **Several bindings on one object:** the object is neutral only when none of them has data. The most severe overriding threshold step gives the colour. Two bindings with the same metric name get a warning, and the later one shows.
