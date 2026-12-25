# Use live data

The panel shows whatever its Grafana queries return. To put a value on the map you need two things: a query with a label that identifies each object, and a **binding** that matches that label to the object.

New to the panel? Do the [tutorial](./getting-started.md) first.

## How a binding finds its value

Say a query returns:

```text
node_load1{instance="10.0.0.5:9100", job="node"}   0.42
node_load1{instance="10.0.0.6:9100", job="node"}   1.87
```

To show the first on an object called `web`:

| Field       | Value           | Meaning                            |
| ----------- | --------------- | ---------------------------------- |
| Object      | `web`           | the object's id in the diagram     |
| Metric      | `load`          | the name to show next to the value |
| Label       | `instance`      | the label to look at               |
| Label value | `10.0.0.5:9100` | what it must be                    |

If your ids are the same as your label values, leave **Label value** empty. `server web-1` then finds `instance="web-1"` with nothing more to fill in. One binding can then even cover [all objects](./bulk-import.md#try-all-objects-first).

An object can have several bindings, such as `cpu` and `memory`. Give each its own metric name.

For a large map, you can [import the bindings](./bulk-import.md) from a spreadsheet or a script.

## Prometheus

Set the query's **Type** to **Instant**. A range query also works, but a machine that stops reporting keeps its last value until that leaves the dashboard's time range. An instant query shows `no data` soon after.

Some examples for [node_exporter](https://github.com/prometheus/node_exporter):

```text
# CPU use, in percent
100 * (1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])))

# Memory use, in percent
100 * (1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)
```

Keep the label you match on. `avg by (instance)` keeps `instance`, but a plain `avg` removes every label, and then no binding can match.

## Loki

Use a query that returns a number, and keep a label that identifies the object:

```text
sum by (host) (count_over_time({app="web"} |= "error" [5m]))
```

Then set the binding's **Label** to `host`.

## Tables and other sources

In a table, such as an SQL result, name the column that identifies the object in **Label**:

| host  | cpu |
| ----- | --- |
| web-1 | 30  |
| web-2 | 45  |

Here **Label** is `host` and **Label value** is `web-1`. The value comes from the number column. If a table has several number columns, use one query for each, because a binding cannot choose between columns.

## Several queries

By default a binding looks in every query. When two queries have the same label values, set **Query** in each binding to `A`, `B` and so on, so that the CPU binding does not pick up memory.

If the queries need different units, add an override: **Add field override → Fields returned by query**, choose the query, and add the property **Standard options > Unit**. Thresholds can be set for one query in the same way.

## Several series for one object

A server can match more than one series, such as one per disk. **Combine series** makes one number of them:

| Choice | Result                              |
| ------ | ----------------------------------- |
| Last   | the most recent value (the default) |
| Mean   | the average                         |
| Max    | the highest                         |
| Sum    | the total                           |

It combines the latest value of each series. To average over time, do that in the query.

## Values on a connection

Connections can show values too. Give the connection an id in the diagram:

```text
web-1 --> db-1 [id: web-1-db, traffic: pulses]
```

It is then in the list of objects in a binding. Set **Label value**, as the connection's id is not a label value in your data.

In the tutorial's Grafana, add a second query, `demo_queries_per_second`, and a binding with **Object** `web-1-db`, **Label value** `web-1` and **Query** `B`:

![Query rates shown on the connections between the servers and the database](/images/dashboard.png)

`traffic` sets how the connection moves. It does not speed up or slow down with the value.

## Colours

Thresholds are Grafana's own, under **Thresholds** in the panel options.

- An object keeps the colour it has in the diagram until its value reaches the **top** threshold. It then takes that threshold's colour, which is red unless you change it.
- To colour from other steps too, such as orange at 60, turn on their switches under **Colour from threshold** in the binding.
- To stop one binding from colouring its object, turn all its switches off. To stop them all, turn off **Threshold colours**.
- When several bindings on one object call for a colour, the most severe wins.

## Missing data

An object turns grey when none of its bindings has a value. Each binding without one shows `no data`. A binding for [all objects](./bulk-import.md#one-binding-for-all-objects) does neither, unless you turn on its **Show "no data"** switch. To change that text, set **No value** under **Standard options**.

## Keep it up to date

The map changes when the dashboard refreshes. Set how often in the menu next to **Refresh**, then save the dashboard. Refreshing faster than your data is collected brings nothing new.
