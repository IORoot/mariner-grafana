# Bulk import

A large map can need hundreds of bindings and data links. You do not have to add them one at a time: use one row for all objects, or import the rows from a file.

## Try "All objects" first

If the ids in your diagram are the same as the label values in your data, you do not need a file.

### One binding for all objects

1. Under **Bindings**, select **Add binding**.
2. Set **Object** to **All objects**, the first in the list.
3. Set **Metric** and **Label** as usual.

Every object and connection now looks for its own id in that label: `web-1` finds `instance="web-1"`, and `db-1` finds `instance="db-1"`. Objects you add to the diagram later are covered too. Areas are not.

An object without a matching series shows nothing. To turn such objects grey and show `no data`, turn on **Show "no data"**. That goes for every object and connection without a series, so for only a few of them, give those a binding of their own.

### One data link for all objects

Add a data link with **Object** set to **All objects**, and write `${object}` where the id belongs in the URL:

```text
/d/abc123/servers?var-host=${object}
```

A click on `web-1` then opens `/d/abc123/servers?var-host=web-1`. `${object}` also works in a data link for a single object.

### Exceptions

A row for one object wins over the row for all objects. For bindings, that is per metric: a `cpu` binding for `db-1` replaces only the `cpu` that `db-1` gets from **All objects**.

## Import a file

Bindings and data links are separate lists, so each has its own file. These examples fit the map from the [tutorial](./getting-started.md):

| List       | CSV                                                   | JSON                                                    |
| ---------- | ----------------------------------------------------- | ------------------------------------------------------- |
| Bindings   | [bindings.csv](./examples/bindings.csv){download}     | [bindings.json](./examples/bindings.json){download}     |
| Data links | [data-links.csv](./examples/data-links.csv){download} | [data-links.json](./examples/data-links.json){download} |

1. Edit the panel and find **Bindings** or **Data links** on the right.
2. Select **Import** under the list.
3. Choose your file, or paste its text into the box. You can paste cells straight from a spreadsheet, with their header row.
4. Read the summary, such as `3 new, 0 updated, 0 unchanged, 0 removed, 0 faulty`. Nothing has changed yet.
5. Select **Import rows**, then save the dashboard.

The file is copied into the panel once. If you change the file later, import it again.

## Start from your own map

If a list is empty, **Export** gives you a file with a row for every object and connection in the diagram, but not for areas. Fill it in and import it. In a data links file, every row still needs a URL.

If a list has rows, **Export** gives you those. Use it to edit them in a spreadsheet or copy them to another panel. For another panel, choose **JSON** if you have changed any **Colour from threshold** or **Show "no data"** switches, because CSV cannot hold them.

## Columns

The first row of a CSV file has the column names. The columns can be in any order, and capitals do not matter. Commas, semicolons and tabs all work as separators.

### Bindings

Only `object` is required:

```csv
object,metric,label,label_value,query,combine
web-1,cpu,instance,10.0.0.5:9100,A,last
```

| Column        | What it holds                                                                                      | If empty        |
| ------------- | -------------------------------------------------------------------------------------------------- | --------------- |
| `object`      | The id of an object, area or connection, or `*` for all objects                                    | row is skipped  |
| `metric`      | The name shown next to the value                                                                   | `value`         |
| `label`       | The label, or table column, that identifies the object                                             | `instance`      |
| `label_value` | What the label must be, exactly. Not used with `*`                                                 | the object's id |
| `query`       | The letter of the only query to look in                                                            | all queries     |
| `combine`     | `last`, `mean`, `max` or `sum`. See [Several series](./live-data.md#several-series-for-one-object) | `last`          |

### Data links

`object` and `url` are required:

```csv
object,url,new_tab
*,/d/abc123/servers?var-host=${object},no
db-1,"https://example.com/runbooks?tags=db,orders",yes
```

| Column    | What it holds                                                   | If empty       |
| --------- | --------------------------------------------------------------- | -------------- |
| `object`  | The id of an object, area or connection, or `*` for all objects | row is skipped |
| `url`     | The address, which can contain `${object}`                      | row is skipped |
| `new_tab` | `yes` or `no`                                                   | `no`           |

Put double quotes around a value with a comma in it, as in the last row. Spreadsheets do this for you.

### JSON

JSON is a list of rows with the same names. For bindings it can hold two more settings:

```json
[
  {
    "object": "web-1",
    "metric": "cpu",
    "colour_steps": [{ "step": 60, "on": true }]
  },
  {
    "object": "*",
    "metric": "memory",
    "show_no_data": true
  }
]
```

- `colour_steps` sets the **Colour from threshold** switches. `step` is the value of the threshold, or `"base"` for the bottom one. Steps you leave out keep their default: only the top one is on.
- `show_no_data` is the **Show "no data"** switch of a binding for all objects.

## Update or replace

**Rows that are there already** decides what happens to the rows in the panel:

| Choice             | Rows in the file                        | Rows not in the file |
| ------------------ | --------------------------------------- | -------------------- |
| **Update and add** | update the row they match, or are added | stay                 |
| **Replace**        | the same                                | are removed          |

A binding matches a row with the same object and metric. A data link matches one with the same object.

When a row is updated, a column that your file does not have leaves that setting as it was. An empty cell sets it back to the default in the tables above.

## Problem rows

Rows with a mistake are skipped, and the rest are still imported. **Skipped rows** says where each one is and why. In CSV, line 1 is the header.

| Message                                 | What to do                                                              |
| --------------------------------------- | ----------------------------------------------------------------------- |
| `no object` or `no url`                 | Fill in that column.                                                    |
| `combine is not last, mean, max or sum` | Use one of those four words.                                            |
| `new_tab is not yes or no`              | Write `yes` or `no`. `true` and `false` also work.                      |
| `more values than columns`              | A value probably has a comma in it. Put double quotes around the value. If a column has no name, give it one or delete it. |

With **Replace**, a skipped row does not remove the row it matches in the panel. If it is not clear which row that is, nothing is removed, and a warning says so.

Rows under **Warnings** need a look, but do not stop the import:

- `"web-9" is not in the diagram`: the row is imported and starts to work when you add that object. If it is a typing mistake, correct it.
- `not used, because line 5 is for the same binding`: two rows in the file match each other, and the last one counts.

**Ignored columns** lists the column names that the panel does not know. Check their spelling.

If nothing in the file can be used, the message says why, such as `There is no "object" column`, and **Import rows** stays off.

## Find a row in a long list

Each binding is one line, and so is each data link once there are more than 20. Select a line to edit it.

A list of more than 20 rows also has a search box and a filter. Use the search box to find an object, or tick **Problems only** to see just the rows with a warning.
