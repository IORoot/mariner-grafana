# Changelog

## 1.0.3 (2026-12-30)

Adds the licences of bundled packages, the zoom option and the dropped-drawing message.

Built with Mariner.js 0.8.1.

### New features

- Adds an option to turn off zooming with the mouse wheel, so that the wheel scrolls the dashboard over a diagram.
- Says when the browser drops a diagram's drawing, which it does when a page has too many WebGL drawings.

### Changes

- Shows the panel's buttons as icons, with their names on hover, and only while the mouse or keyboard is in the panel.
- Updates Mariner.js to 0.8.1.

## 1.0.2 (2026-12-28)

Draws with Mariner.js 0.8.0, so Platforms can be any depth and have rounded corners.

Built with Mariner.js 0.8.0.

### Changes

- Updates Mariner.js from 0.5.4 to 0.8.0.

## 1.0.1 (2026-12-26)

Built with Mariner.js 0.5.4.

### New features

- Feeds every object and connection from one binding for all objects, with a switch to mark those without data.
- Opens one data link for all objects, with the id of the clicked one in its URL as `${object}`. A dashboard variable named `object` can no longer be used in a data link.
- Opens the data link of a connection when its label is clicked, as for an object.
- Gives a list of more than 20 bindings or data links a search box and a filter for problems.
- Imports bindings and data links from CSV or JSON, as a file or pasted text, and shows what will change first.
- Exports bindings and data links as CSV or JSON to import again, with a row for every object if there are none yet.

### Changes

- Changes the plugin ID to `marinerjs-mariner-panel`. Panels made under the old ID need their type changed in the dashboard JSON.
- Gives the plugin its own logo, screenshots and links for the Grafana catalogue.
- Updates Mariner.js to 0.5.4.
- Updates Mariner to 0.4.1, which lays large diagrams out much faster.
- Removes the `gameboy`, `sketch`, `cobalt` and `specimen` renderers, as Mariner has. A panel set to one needs another chosen.
- Sums up each binding and data link on one line, which opens its form.
- Puts the renderer first in the panel options.
- Set mariner-js to 0.5.0 and add the update workflow.
- Shows the panel's version and the Mariner.js version it draws with in its description and its help page, filled in at each build.

## 1.0.0 (Unreleased)

Built with Mariner.js 0.4.0.

The first version: a live map of your infrastructure in a Grafana panel.

### New features

- Draws a Mariner diagram from source in the panel options.
- Marks mistakes in the source as it is typed, and keeps the last diagram that could be drawn.
- Adds a panel option to draw the diagram in another of Mariner's renderers.
- Matches the diagram's background to the Grafana theme.
- Saves the view you moved to, opens at it, and resets to it.
- Shows live values from the panel's queries on the objects they are bound to, and marks bound objects without data.
- Colours an object from its top threshold step, with a switch for each step of each binding and one for the whole panel.
- Opens a data link, set per object, when an object or its label is clicked, also when the label `opens` another diagram.
- Hides or shows the labels with a button on the panel.
- Switches between the isometric view and the view from above with buttons on the panel.
- Turns the isometric view by 90° with a button, and tips the objects to face up in the view from above with another.
