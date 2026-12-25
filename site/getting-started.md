# Getting started

In this tutorial you build a live map of a small shop: two web servers and a database. By the end, the map shows each machine's CPU use, turns a machine red when it is overloaded, and greys it out when it stops reporting.

![The finished map, with one server red and one grey](/images/tutorial-red-and-grey.png)

It takes place in a practice Grafana on your own computer, with pretend servers whose load you control. To use the plugin in a Grafana you already have, see [Install](./install.md).

## Before you start

You need:

- [Node.js](https://nodejs.org) 24 or later
- Docker, running
- ports 3000 and 8088 free on your computer

## 1. Start the practice Grafana

Get the code and build the plugin:

```sh
git clone https://github.com/IORoot/mariner-grafana.git
cd mariner-grafana
npm ci
npm run build
```

Webpack prints a few warnings about file size. They are harmless.

Start the tutorial:

```sh
docker compose -f examples/tutorial/docker-compose.yaml up -d
```

This starts three things: the pretend servers, Prometheus to collect their metrics, and Grafana with the plugin already installed.

Open <http://localhost:3000>. There is no login. If the page does not load, give Grafana a few more seconds.

## 2. Add a Mariner panel

1. Open <http://localhost:3000/dashboard/new>.
2. Select **Add visualization**, then choose the **Prometheus** data source.
3. In the list on the right, search for **Mariner** and select it.

A sample map appears. You replace it next.

## 3. Draw your map

On the right, find **Diagram source** in the **Mariner** section. Delete what is there and paste this:

```text
zone shop "Shop" {
  server web-1 "Web 1" [at: 2,12]
  server web-2 "Web 2" [at: 2,2]
  database db-1 "Orders" [at: 14,7]
}
cloud internet "Internet"
internet --> web-1
internet --> web-2
web-1 --> db-1 [id: web-1-db, traffic: pulses]
web-2 --> db-1 [id: web-2-db, traffic: pulses]
```

Click anywhere outside the box. The map redraws.

How to read it:

- `server web-1 "Web 1"` is a kind of object, its **id**, and the name to show. You use the id to connect data.
- `zone shop "Shop" { … }` is an area with objects inside it.
- `web-1 --> db-1` is a connection. `traffic: pulses` sets how it moves, and `id:` gives it an id of its own.
- `at:` sets where an object stands. Without it, Mariner chooses a place.

If you make a mistake, the message under the box tells you the line, and the last good map stays on screen.

## 4. Get the data

The pretend servers report a metric called `demo_cpu_percent`. In the query editor below the map:

1. Switch from **Builder** to **Code**.
2. Enter `demo_cpu_percent`.
3. Open **Options** and set **Type** to **Instant**. The map only needs the latest value.
4. Select **Run queries**.

Nothing changes on the map yet. Prometheus now returns one series per machine, and each has a label that says whose it is:

```text
demo_cpu_percent{instance="web-1"}   30
demo_cpu_percent{instance="web-2"}   45
demo_cpu_percent{instance="db-1"}    60
```

## 5. Connect the data to the map

A **binding** says which series belongs to which object.

1. On the right, find **Bindings** and select **Add binding**.
2. Set **Object** to `web-1`.
3. Set **Metric** to `cpu`. This is only the name shown on the map.
4. Leave **Label** as `instance`, and leave **Label value** empty. Empty means "the same as the object's id", so this finds `instance="web-1"`.

Web 1 now shows its CPU use:

![The panel editor with one binding, and the CPU value under Web 1](/images/tutorial-binding.png)

Add two more bindings in the same way, for `web-2` and `db-1`, both with the metric `cpu`. The binding you are not working on closes to one line, such as `web-1:cpu > instance:web-1`. Select the line to open it again.

## 6. Show percentages

Further down on the right, under **Standard options**, open **Unit** and choose **Misc / Percent (0-100)**. The map now shows `30%` instead of `30`.

Below that, **Thresholds** already has a red step at 80. That is what turns a machine red, so there is nothing to change.

## 7. Make an object clickable

1. Under **Data links**, select **Add data link**.
2. Set **Object** to `db-1`.
3. Set **URL** to `/explore`, and tick **Open in new tab**.

Clicking the database now opens Grafana's Explore page. In your own dashboards, this could be a detailed dashboard for that machine.

## 8. Save it and make it live

1. At the top right, select **Save dashboard**. Name it `Shop` and save.
2. Select **Back to dashboard**.
3. Drag the panel's bottom right corner until it is as wide as the page. Labels that do not fit are hidden, so a map needs some room.
4. At the top right, open the menu next to **Refresh** and choose **5s**.
5. Select **Save dashboard** again, then **Exit edit**.

The numbers now move by themselves.

## 9. Break something

Overload a web server. In a terminal, run:

```sh
curl -X POST 'http://localhost:8088/set?instance=web-1&cpu=95'
```

Within about 10 seconds, Web 1 turns red.

Now stop the other one:

```sh
curl -X POST 'http://localhost:8088/stop?instance=web-2'
```

Web 2 turns grey and shows `no data`.

Put everything back:

```sh
curl -X POST http://localhost:8088/reset
```

## 10. Choose your view

Drag the map to move it, and scroll to zoom. Try **Top** and **Flip** to see it from above, and **Iso** and **Rotate** to turn it.

To keep a view, select **Save view** and then save the dashboard. **Reset** goes back to the saved view.

## Clean up

Stop the practice Grafana. Your dashboard is kept for next time:

```sh
docker compose -f examples/tutorial/docker-compose.yaml down
```

To delete the dashboard too, add `-v` to that command.

## Next steps

- [Install the plugin](./install.md) in your own Grafana.
- [Use live data](./live-data.md) from your own metrics and logs, including on connections.
- Learn more of the [map syntax](https://ioroot.github.io/mariner-docs/syntax/) and the [kinds of object](https://ioroot.github.io/mariner-docs/syntax/entity-types) you can draw.
