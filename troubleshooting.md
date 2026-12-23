# Troubleshooting

## Mariner is not in the list of visualizations

- The plugin's folder must be called `ioroot-mariner-panel`, with `plugin.json` directly inside it.
- Grafana has to [allow the plugin](./install.md#allow-the-plugin), and needs a restart afterwards.
- Look for `ioroot-mariner-panel` in Grafana's log. It says why a plugin was not loaded.

## An object shows "no data"

Open the panel editor and look at the object's binding. The warning under it says what is wrong:

| Warning                                                   | What to do                                                                                                                                                                                                      |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `No series has instance = "web-1"`                        | No label has exactly that value. Turn on **Table view** above the panel to see the labels you really get. A port is often the reason: `web-1:9100` is not `web-1`. If the query is new, select **Run queries**. |
| `"web-1" is not in the diagram`                           | The id in the diagram has changed. Choose the object again.                                                                                                                                                     |
| `"web-1" has a metric "cpu" already, which this replaces` | Give one of the two bindings another **Metric** name.                                                                                                                                                           |

No warning means the series was found but has no numbers in it.

## An object shows the wrong value

If the panel has several queries, set **Query** in the binding. If several series match, check **Combine series**. See [Use live data](./live-data.md#several-queries).

## A stopped server keeps its old value

Set the Prometheus query's **Type** to **Instant**. See [Prometheus](./live-data.md#prometheus).

## An object does not change colour

- By default only the **top** threshold colours an object. Turn on the other steps in the binding.
- **Threshold colours** has to be on.
- The step at the bottom, **base**, is not a top threshold, so add at least one more.
- Some [renderers](./options.md#renderers) cannot show every colour.

## Some labels are missing

Labels that would overlap are hidden. Make the panel larger, zoom in, or move the objects apart with [`at:`](https://ioroot.github.io/mariner-docs/syntax/placement). If all of them are missing, select **Show labels**.

## A connection does not move

A connection without an arrow, `---`, is still. Use `-->`, or add [traffic](https://ioroot.github.io/mariner-docs/syntax/traffic) to it: `[traffic: pulses]`.

## Clicking an object does nothing

- It needs a [data link](./options.md#data-link-fields).
- A link to the dashboard you are already on seems to do nothing.
- Links that are not safe to open, such as `javascript:` ones, are ignored.

## My saved view is gone

**Save view** changes the panel, not the saved dashboard. Save the dashboard as well.

## "This is the last diagram that could be drawn"

There is a mistake in the diagram source. The message gives the line and column. The panel shows the last good map until it is fixed.

## The panel looks out of date after an update

Reload the page with Cmd+Shift+R, or Ctrl+Shift+R on Windows and Linux.
