# Panel options

Every setting and control of the Mariner panel. For how to connect data, see [Use live data](./live-data.md).

## Mariner options

| Option                        | What it does                                                                                                                                                                         | Default           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| **Renderer**                  | The style the map is drawn in.                                                                                                                                                       | the diagram's own |
| **Diagram source**            | The map, in [Mariner's text format](https://ioroot.github.io/mariner-docs/syntax/). It is checked while you type, and drawn when you click outside the box or press Cmd+S or Ctrl+S. | a sample map      |
| **Bindings**                  | Which data feeds which object. See [Binding fields](#binding-fields).                                                                                                                | none              |
| **Data links**                | What a click on an object opens. See [Data link fields](#data-link-fields).                                                                                                          | none              |
| **Threshold colours**         | Lets thresholds colour the objects. When off, every object keeps its own colour, except that objects without data are still grey.                                                    | on                |
| **Labels**                    | Shows names and live values. The **Hide labels** button on the panel changes the same setting.                                                                                       | on                |
| **Zoom with the mouse wheel** | Off, the mouse wheel scrolls the dashboard over the diagram. Dragging still moves the diagram.                                                                                       | on                |

### Binding fields

| Field                     | What it does                                                                                                                | Default                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Object**                | The id of an object, area or connection in the diagram, or [**All objects**](./bulk-import.md#one-binding-for-all-objects). |                                              |
| **Metric**                | The name shown next to the value. It does not choose the data.                                                              | `value`                                      |
| **Label**                 | The label, or table column, that identifies the object.                                                                     | `instance`, or the same as the binding above |
| **Label value**           | What the label must be, exactly. Empty means the object's id. Not there for **All objects**.                                | empty                                        |
| **Show "no data"**        | Only for **All objects**: marks the objects without a matching series as having no data.                                    | off                                          |
| **Query**                 | Look only in this query.                                                                                                    | All queries                                  |
| **Combine series**        | How several matching series become [one number](./live-data.md#several-series-for-one-object).                              | Last                                         |
| **Colour from threshold** | Which threshold steps [colour the object](./live-data.md#colours).                                                          | the top step                                 |

### Data link fields

| Field               | What it does                                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Object**          | The id of an object, area or connection. Each can have one link. Or [**All objects**](./bulk-import.md#one-data-link-for-all-objects), for those without a link of their own.                                                                           |
| **URL**             | A web address, or a path in Grafana such as `/d/abc123/servers?var-host=web-1`. It can contain dashboard variables, such as `${env}`, and `${object}` for the id of the object. A dashboard variable that is itself named `object` cannot be used here. |
| **Open in new tab** | Opens the link in a new tab. Cmd+click or Ctrl+click always does.                                                                                                                                                                                       |

### Buttons under the lists

**Bindings** and **Data links** each have these:

| Button                              | What it does                                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Add binding** / **Add data link** | Adds one row.                                                                                                                   |
| **Import**                          | Adds and updates rows from CSV or JSON. See [Bulk import](./bulk-import.md#import-a-file).                                      |
| **Export**                          | Downloads the rows as CSV or JSON, or [a row for every object](./bulk-import.md#start-from-your-own-map) if there are none yet. |

Each binding is one line, such as `web-1:cpu > instance:10.0.0.5:9100`: the object, the metric, the label and its value. Each data link is one too, such as `db-1 → /explore`: the object and the URL. Select a line to open or close its fields.

A list of more than 20 rows has [a search box and a **Problems only** filter](./bulk-import.md#find-a-row-in-a-long-list).

### Renderers

`standard`, `iso-pixel`, `iso-lowpoly`, `colour-pencil`, `minimal`, `tech`, `storybook`, `anime`, `clean`, `duotone`, `scifi`, `biodome`. See [pictures of each](https://ioroot.github.io/mariner-docs/renderers/).

`iso-pixel` has a small fixed set of colours, so threshold colours are approximate.

## Grafana options

These standard options also affect the map:

| Option                 | What it does                                             |
| ---------------------- | -------------------------------------------------------- |
| **Unit**, **Decimals** | How values are written.                                  |
| **Value mappings**     | Show text in place of a value, such as `Up` for `1`.     |
| **No value**           | The text for a binding without data. Default: `no data`. |
| **Thresholds**         | When objects change colour.                              |
| **Overrides**          | Any of the above for one query only.                     |

## Buttons on the panel

The buttons appear when the mouse is over the panel, or when a key is pressed in it. On a touch screen they always show. Hover over an icon to see its name.

| Button                                   | What it does                                                                                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Iso** / **Top**                        | Look at the map from the side, or from straight above.                                                           |
| **Rotate** (icon)                        | In Iso, turns the map by 90°. Select **Iso** again to straighten it.                                             |
| **Flip** (icon)                          | In Top, tips the objects so that you see their fronts. Some kinds of object stay as they are. This is not saved. |
| **Hide labels** / **Show labels** (icon) | Changes the **Labels** option.                                                                                   |
| **Save view** (icon)                     | Makes the current view the one the panel opens at.                                                               |
| **Reset** (icon)                         | Goes back to the saved view.                                                                                     |

**Save view** and **Hide labels** last only until the page reloads, unless you also save the dashboard.

With no saved view, the panel opens at the `camera` in the [diagram's header](https://ioroot.github.io/mariner-docs/syntax/header#camera) if there is one, or else fits the whole map in the panel.

## Mouse

| Action                       | What it does                                                                      |
| ---------------------------- | --------------------------------------------------------------------------------- |
| Drag                         | Moves the map                                                                     |
| Scroll                       | Zooms, unless **Zoom with the mouse wheel** is off, when it scrolls the dashboard |
| Right-drag, or Cmd+drag      | Turns and tilts the map                                                           |
| Rest on an object            | Shows its kind, id and connections                                                |
| Click an object or its label | Opens its data link                                                               |
| Double-click an area         | Closes it into one block, or opens it again                                       |
