# Changelog

## 2.0.2 (2026-12-28)

- No literal DEFAULT_WAIT; wait lengths come from the config (#6).
- Image overlays are left out of the shape count (#6).
- Needs webship-js ^2.0.25.

## 2.0.1 (2026-12-21)

- The pack uses the step-pack helpers of webship-js 2.0.22 instead of its own copies (#3): a click goes through
  `clickLocator`, which says why it could not happen (nothing matches, hidden, disabled, what is on top), and the wait
  budget falls back to `waitBudget` (`worldParameters.timeouts.step`, 10 seconds by default) instead of a time written
  in the code. `WEBSHIP_LEAFLET_WAIT` and `worldParameters.leaflet.wait` still win. Every step phrase is unchanged.

## 2.0.0

- First release: steps for pages with maps of the Leaflet library: the map shown with its tiles loaded, the maps of a
  page and their names, the credits, dragging a map, zooming in and out (buttons and double click) and the zoom level,
  markers counted on the map and in its view and found by name, clicked and pointed at, tooltips, popups (opened, read,
  their heading, closed), the base layers and the other layers of the layers control, shapes of GeoJSON layers
  (counted, clicked, in view) and the place the view shows (a point in view, the centre). Every step waits on the
  map's own signals (tiles loaded, the zoom animation over, the map pane at rest) with webship-js's waits, never on a
  fixed time. A test app of our own with tiles it draws itself (no tile server), a DDEV build script (or this
  machine's Node.js), features, must-fail checks and CI on Node.js 24 and 26.
