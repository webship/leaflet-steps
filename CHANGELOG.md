# Changelog

## 2.0.0

- First release: steps for pages with maps of the Leaflet library: the map shown with its tiles loaded, the maps of a
  page and their names, the credits, dragging a map, zooming in and out (buttons and double click) and the zoom level,
  markers counted on the map and in its view and found by name, clicked and pointed at, tooltips, popups (opened, read,
  their heading, closed), the base layers and the other layers of the layers control, shapes of GeoJSON layers
  (counted, clicked, in view) and the place the view shows (a point in view, the centre). Every step waits on the
  map's own signals (tiles loaded, the zoom animation over, the map pane at rest) with webship-js's waits, never on a
  fixed time. A test app of our own with tiles it draws itself (no tile server), a DDEV build script (or this
  machine's Node.js), features, must-fail checks and CI on Node.js 24 and 26.
