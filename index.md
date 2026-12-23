---
layout: home
hero:
  name: Mariner for Grafana
  text: A live map of your infrastructure
  tagline: Write the map as text, connect it to the metrics you already have, and see at a glance what is wrong.
  image:
    light: /logo.svg
    dark: /logo-dark.svg
    alt: ''
  actions:
    - theme: brand
      text: Getting started
      link: /getting-started
    - theme: alt
      text: Install
      link: /install
features:
  - title: Any data source
    details: The panel reads whatever your Grafana queries return, from Prometheus, Loki and others.
    link: /live-data
  - title: Problems stand out
    details: An object turns red when its metric crosses a threshold, and grey when its data stops.
    link: /live-data#colours
  - title: Click to investigate
    details: Each object can open a dashboard, a runbook or any other link.
    link: /options#data-link-fields
---

<br>

![A map of two web servers and a database with live CPU and query rates, above a CPU chart](/images/dashboard.png)
