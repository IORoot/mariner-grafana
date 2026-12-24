# Bulk Import of Bindings and Data Links: Design Spec

Status: ready-for-agent
Date: 2026-12-24

## Problem Statement

Every binding and every data link in the Mariner panel is made by hand, one form at a time. That works for a small diagram. A diagram with hundreds of objects needs hundreds of bindings and hundreds of data links, which nobody can reasonably click together, keep correct, or find their way around in the panel options.

## Solution

Three additions to the panel options, for bindings and for data links alike.

- **Import and export.** The author prepares the rows in a spreadsheet or generates them with a script, and imports them as CSV or JSON, from a file or by pasting. A summary shows what will change before anything does. The current rows can be exported in the same formats, so a file can be made from the diagram itself, filled in, and imported back.
- **"All objects" rows.** One binding or one data link can cover every object and connection, for diagrams whose ids match the label values.
- **Compact lists.** A long list shows one line per row, with a search box and a "problems only" filter.

An import is a one-time copy into the panel. The panel never fetches anything from a web address.

## User Stories

1. As a dashboard author, I want to import bindings from a CSV file, so that I do not have to create hundreds by hand.
2. As a dashboard author, I want to import data links from a CSV file, so that every object opens the right page.
3. As a dashboard author, I want to import either list from JSON, so that a script can generate it.
4. As a dashboard author, I want to paste the text in place of choosing a file, so that I can copy straight out of a spreadsheet.
5. As a dashboard author, I want the format to be recognised for me, so that I do not have to say which one it is.
6. As a dashboard author, I want files with commas, semicolons or tabs to work, so that my spreadsheet's language settings do not matter.
7. As a dashboard author, I want quoted values and Excel's hidden first character to be handled, so that ordinary exports import cleanly.
8. As a dashboard author, I want only the object to be required for a binding, so that a small file is enough.
9. As a dashboard author, I want only the object and the URL to be required for a data link, so that a small file is enough.
10. As a dashboard author, I want anything left out to get the same default as in the form, so that both ways give the same result.
11. As a dashboard author, I want to see how many rows are new, updated, unchanged, removed or faulty before I import, so that there are no surprises.
12. As a dashboard author, I want to cancel after seeing the summary, so that nothing changes by accident.
13. As a dashboard author, I want an import to update matching rows and add the rest, so that I can import again when my infrastructure changes.
14. As a dashboard author, I want to replace the whole list if I choose to, so that rows that are gone from my file go from the panel too.
15. As a dashboard author, I want rows I made by hand to stay unless I choose to replace, so that my exceptions survive.
16. As a dashboard author, I want each faulty row listed with its line number and reason, so that I can fix the file.
17. As a dashboard author, I want the good rows imported even when some are faulty, so that one mistake does not hold up hundreds.
18. As a dashboard author, I want to import rows for objects that are not in the diagram yet, with a warning, so that I can add the objects later.
19. As a dashboard author, I want the last of two identical rows in a file to win, and to be told, so that the outcome is clear.
20. As a dashboard author, I want a CSV import to leave threshold colour switches as they are, so that I do not lose settings the file cannot hold.
21. As a dashboard author, I want JSON to hold the threshold colour switches, so that I can set them in bulk as well.
22. As a dashboard author, I want to export the current rows as CSV or JSON, so that I can edit them elsewhere or copy them to another panel.
23. As a dashboard author, I want an export of an empty list to have a row for every object and connection, so that I never start from a blank file.
24. As a dashboard author, I want an export that is imported again to change nothing, so that I can trust both.
25. As a dashboard author, I want one binding that covers all objects, so that ids that match my label values need no import at all.
26. As a dashboard author, I want an object that is added to the diagram later to be covered as well, so that I have nothing to update.
27. As a dashboard author, I want connections covered too, so that traffic shows without more bindings.
28. As a dashboard author, I want areas left out, so that a zone does not show a value that is not its own.
29. As a dashboard author, I want objects without a matching series to show nothing by default, so that the map is not full of "no data".
30. As a dashboard author, I want to switch "no data" on for such a binding, so that a stopped server goes grey.
31. As a dashboard author, I want a binding for one object to win over the one for all objects when both give the same metric, so that I can make exceptions.
32. As a dashboard author, I want one data link that covers all objects, with the clicked object's id in its URL, so that they all open the same dashboard for themselves.
33. As a dashboard author, I want a data link for one object to win over the one for all objects, so that I can make exceptions.
34. As a dashboard author, I want to write "all objects" in a file, so that import and export cover those rows too.
35. As a dashboard author, I want a long list to show one line per row, so that I can scroll through it.
36. As a dashboard author, I want to click a line to edit that row in the usual form, so that nothing is lost by the shorter list.
37. As a dashboard author, I want to search a long list, so that I can find one object among hundreds.
38. As a dashboard author, I want to see only the rows with problems, so that I can fix them after an import.
39. As a dashboard author, I want a short list to look as it does today, so that small diagrams are not affected.
40. As a dashboard author, I want the panel and its options to stay quick with hundreds of rows, so that I can work with a large diagram.
41. As a dashboard viewer, I want existing dashboards to look and behave as before, so that the update is safe.
42. As a new user, I want a docs page with example files, so that I can get the format right the first time.

## Implementation Decisions

- **One-time copy.** Imported rows go into the existing lists in the panel options and are saved with the dashboard. Polling a web address was considered and dropped.
- **Separate per list.** Bindings and data links each have an Import button and an Export menu beside their "Add" button.
- **Binding columns:** `object`, `metric`, `label`, `label_value`, `query`, `combine`. Only `object` is required. The defaults are `value`, `instance`, the object's id, every query, and `last`.
- **Data link columns:** `object`, `url`, `new_tab`. The first two are required. `new_tab` is false by default.
- **JSON** is a list of rows with the same names. For bindings it can also have `colour_steps`, the threshold switches that are not at their default, and `show_no_data`, the switch of an "all objects" binding.
- **Column names** ignore case, and a space counts as an underscore. Unknown columns are ignored and named in the summary.
- **Matching:** a binding matches on object and metric, a data link on object.
- **Update and add** is the default. When a row is updated, a setting that the file has no column for stays as it is. An empty cell means the default.
- **Replace** removes the rows that are not in the file. A matching row still keeps the settings the file has no column for.
- **Faulty rows** (no object, no URL, an unknown `combine`, a `new_tab` that is not yes or no, more values than columns) are skipped and listed with a line number for CSV or a row number for JSON. A file that cannot be read at all imports nothing and says why.
- **All objects** is stored, and written in files, as the object `*`, which cannot be an id in a diagram. In the form it is "All objects", first in the object list.
- **What it covers:** every node that is not an area, and every connection. An area is a node whose Mariner type is a platform. A type that merely can hold others, such as a database server, is an object.
- **Precedence:** a row for a specific object wins over one for all objects: for bindings per metric, for data links per object.
- **No match:** an object without a matching series gets nothing from an "all objects" binding, unless its "no data" switch is on. The editor warns when it matches no object at all.
- **`${object}` in a data link's URL** is the id of the object that was clicked. It works in every data link and is encoded like the dashboard variables.
- **Speed:** series are looked up by label value, not searched again for each binding.
- **Compact list:** used above 20 rows, by both editors. One row is open at a time. An open row stays visible whatever the search and the filter say.
- **CSV reading** is part of the plugin, with no new dependency.

## Testing Decisions

- **What makes a good test:** it goes from text and existing rows to new rows and a summary, or from data to what the diagram shows. It does not look at internals.
- **Seams:**
  - Import and export as pure functions: text plus current rows in, new rows plus a summary out. The highest point that needs no browser.
  - The existing mapping function, for "all objects" bindings.
  - The existing editor component tests, for the dialog, the menu and the compact list.
  - The existing panel component tests, for "all objects" data links.
- **Automated cases:** both formats, each separator, quotes, line breaks in values, the hidden first character, defaults, every kind of faulty row, duplicates, updating, replacing, what CSV cannot hold, and exporting then importing without a change.
- **In a real Grafana 12:** 500 bindings and 500 data links, by file and by paste, saved and reloaded. Values show, links open, and the options stay quick.
- **Prior art:** the mapping function's tests, and the component tests of both editors and the panel.
- **What the tests cannot prove:** that every spreadsheet's CSV works. Excel itself is not tested.

## Out of Scope

- Fetching the diagram, bindings or data links from a web address.
- One file for both lists.
- Importing the diagram source.
- Editing several rows at once in the panel.
- Patterns other than "all objects", such as `web-*`.
- Changing an id before it is matched, such as adding a port to it.

## Further Notes

- The design was settled question by question with the user on 2026-12-24.
- Grafana merges option changes, so both lists stay arrays, as in the first design.
