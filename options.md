# Panel options

Every setting and control of the Mariner panel. For how to connect data, see [Use live data](./live-data.md).

## Mariner options

| Option                | What it does                                                                                                                                                                         | Default           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------- |
| **Diagram source**    | The map, in [Mariner's text format](https://ioroot.github.io/mariner-docs/syntax/). It is checked while you type, and drawn when you click outside the box or press Cmd+S or Ctrl+S. | a sample map      |
| **Bindings**          | Which data feeds which object. See [Binding fields](#binding-fields).                                                                                                                | none              |
| **Data links**        | What a click on an object opens. See [Data link fields](#data-link-fields).                                                                                                          | none              |
| **Threshold colours** | Lets thresholds colour the objects. When off, every object keeps its own colour, except that objects without data are still grey.                                                    | on                |
| **Labels**            | Shows names and live values. The **Hide labels** button on the panel changes the same setting.                                                                                       | on                |
| **Renderer**          | The style the map is drawn in.                                                                                                                                                       | the diagram's own |

### Binding fields

| Field                     | What it does                                                                                 | Default                                      |
| ------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Object**                | The id of an object, area or connection in the diagram.                                      |                                              |
| **Metric**                | The name shown next to the value. It does not choose the data.                               | `value`                                      |
| **Label**                 | The label, or table column, that identifies the object.                                      | `instance`, or the same as the binding above |
| **Label value**           | What the label must be, exactly. Empty means the object's id.                                | empty                                        |
| **Query**                 | Look only in this query.                                                                     | All queries                                  |
| **Combine series**        | How several matching series become [one number](./live-data.md#several-series-for-one-object). | Last                                         |
| **Colour from threshold** | Which threshold steps [colour the object](./live-data.md#colours).                             | the top step                                 |

### Data link fields

| Field               | What it does                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Object**          | The id of an object, area or connection. Each can have one link.                                                                      |
| **URL**             | A web address, or a path in Grafana such as `/d/abc123/servers?var-host=web-1`. It can contain dashboard variables, such as `${env}`. |
| **Open in new tab** | Opens the link in a new tab. Cmd+click or Ctrl+click always does.                                                                     |

### Renderers

`standard`, `iso-pixel`, `gameboy`, `iso-lowpoly`, `sketch`, `colour-pencil`, `minimal`, `tech`, `storybook`, `specimen`, `anime`, `clean`, `duotone`, `cobalt`, `scifi`, `biodome`. See [pictures of each](https://ioroot.github.io/mariner-docs/renderers/).

`iso-pixel` and `gameboy` have a small fixed set of colours, so threshold colours are approximate. `gameboy` has only greens and cannot show red.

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

| Button                            | What it does                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Iso** / **Top**                 | Look at the map from the side, or from straight above.                                                           |
| **Rotate**                        | In Iso, turns the map by 90°. Select **Iso** again to straighten it.                                             |
| **Flip**                          | In Top, tips the objects so that you see their fronts. Some kinds of object stay as they are. This is not saved. |
| **Hide labels** / **Show labels** | Changes the **Labels** option.                                                                                   |
| **Save view**                     | Makes the current view the one the panel opens at.                                                               |
| **Reset**                         | Goes back to the saved view.                                                                                     |

**Save view** and **Hide labels** last only until the page reloads, unless you also save the dashboard.

With no saved view, the panel opens at the `camera` in the [diagram's header](https://ioroot.github.io/mariner-docs/syntax/header#camera) if there is one, or else fits the whole map in the panel.

## Mouse

| Action                       | What it does                                |
| ---------------------------- | ------------------------------------------- |
| Drag                         | Moves the map                               |
| Scroll                       | Zooms                                       |
| Right-drag, or Cmd+drag      | Turns and tilts the map                     |
| Rest on an object            | Shows its kind, id and connections          |
| Click an object or its label | Opens its data link                         |
| Double-click an area         | Closes it into one block, or opens it again |
