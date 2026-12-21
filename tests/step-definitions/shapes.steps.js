'use strict';

// Shapes (areas and lines a map draws, such as a GeoJSON layer's features) and
// the place the view of a map shows.
//
// Nothing in the page names a shape: its name is in the feature's properties
// (`name`, `title` or `label`), which the steps read from the map object.
// A shape is clicked where the page draws it: a point of its outline or of its
// inside that the shape itself is under, in view.

const { Then, When } = require('@cucumber/cucumber');
const h = require('./map-helpers');

/** The shape `label` of a map (with the map object): whether it is in view; fails with the shapes there are. */
async function shape(world, map, label) {
  await h.needMapObject(world, map, 'shapes\' names');
  await h.until(world, map, ({ i, label: wanted }) => {
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    let found = false;
    window.__webshipMapOf(window.__webshipMapEls()[i]).eachLayer((layer) => {
      const props = (layer.feature && layer.feature.properties) || {};
      if (norm(props.name || props.title || props.label || (layer.options && layer.options.title)) === norm(wanted)) found = true;
    });
    return found;
  }, { label });
  const all = await h.shapes(world, map);
  const one = all.named.find((item) => h.same(item.name, label));
  if (!one) {
    throw h.fail(world, {
      message: `${h.capital(h.mapLabel(map.name))} has no shape "${label}".`,
      hint: `A shape is found by the name, title or label in its feature's properties; a layer that is off draws none. The map draws the shapes ${h.listed(all.named.map((item) => item.name || '(no name)'))}.`,
    });
  }
  return one;
}

/**
 * How many shapes a map draws (areas, lines, circles; in view or not).
 *
 * Example #1: Then the map should have 2 shapes
 * Example #2: And the map should have 5 shapes
 * Example #3: Then the "Overview" map should have 1 shape
 * Example #4: And the map should have no shapes
 * Example #5: Then the "Paris sights" map should have no shapes
 */
Then(/^the (?:"([^"]*)" )?map should have (\d+|no) shapes?$/, async function (name, wanted) {
  const map = await h.findMap(this, name);
  const n = h.count(wanted);
  await h.settle(this, map, false);
  const ok = await h.until(this, map, ({ i, n: expected }) => {
    const element = window.__webshipMapEls()[i];
    const object = window.__webshipMapOf(element);
    if (!object) return element.querySelectorAll('.leaflet-overlay-pane svg path').length === expected;
    let shapes = 0;
    object.eachLayer((layer) => {
      if (typeof layer.setStyle === 'function' && typeof layer.eachLayer !== 'function' && typeof layer.getBounds === 'function') shapes += 1;
    });
    return shapes === expected;
  }, { n });
  if (!ok) {
    const all = await h.shapes(this, map);
    throw h.fail(this, {
      message: `Expected ${h.mapLabel(name)} to have ${h.plural(n, 'shape')}, but it has ${all.count}${all.named ? `: ${h.listed(all.named.map((item) => item.name || '(no name)'))}` : ''}.`,
      hint: 'A shape counts when its layer is on; a layer that is off draws none.',
    });
  }
});

/**
 * Click a shape where the map draws it (it opens its popup, if it has one).
 * A shape out of view fails the step.
 *
 * Example #1: When I click the shape "Alps"
 * Example #2: And I click the shape "Danube" on the map
 * Example #3: When we click the shape "Pyrenees"
 * Example #4: And I click the shape "Old town" on the "Overview" map
 * Example #5: When I click the shape "Rhine"
 */
When(/^(?:I |we )*click the shape "([^"]*)"(?: on the (?:"([^"]*)" )?map)?$/, async function (label, name) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  await shape(this, map, label);
  const point = await h.read(this, map, ({ i, label: wanted }) => {
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const element = window.__webshipMapEls()[i];
    const object = window.__webshipMapOf(element);
    let target = null;
    object.eachLayer((layer) => {
      const props = (layer.feature && layer.feature.properties) || {};
      if (!target && typeof layer.setStyle === 'function' && typeof layer.eachLayer !== 'function'
        && norm(props.name || props.title || props.label || (layer.options && layer.options.title)) === norm(wanted)) target = layer;
    });
    const path = target && target._path;
    if (!path) return { reason: 'drawn' };
    const box = element.getBoundingClientRect();
    const inside = (x, y) => x > box.left + 2 && x < box.right - 2 && y > box.top + 2 && y < box.bottom - 2;
    const hits = (x, y) => {
      const top = document.elementFromPoint(x, y);
      return top === path;
    };
    const candidates = [];
    const own = path.getBoundingClientRect();
    candidates.push([own.left + own.width / 2, own.top + own.height / 2]); // the middle of the shape's box (geometry, not a wait)
    const length = path.getTotalLength();
    const matrix = path.getScreenCTM();
    for (let n = 0; n < 60; n += 1) {
      const at = path.getPointAtLength((length * n) / 60);
      candidates.push([matrix.a * at.x + matrix.c * at.y + matrix.e, matrix.b * at.x + matrix.d * at.y + matrix.f]);
    }
    const found = candidates.find(([x, y]) => inside(x, y) && hits(x, y));
    if (found) return { x: found[0], y: found[1] };
    return { reason: candidates.some(([x, y]) => inside(x, y)) ? 'covered' : 'view' };
  }, { label });
  if (point.reason) {
    throw h.fail(this, {
      message: {
        view: `The shape "${label}" is out of the view of ${h.mapLabel(name)}.`,
        covered: `The shape "${label}" is covered where the map shows it.`,
        drawn: `The shape "${label}" is not drawn in the page (a canvas draws it).`,
      }[point.reason],
      hint: {
        view: 'Zoom out or drag the map until the shape is in view.',
        covered: 'A marker, a popup or a control lies over it: close the popup or move the map.',
        drawn: 'Only shapes drawn as SVG paths (the default) can be clicked by the steps.',
      }[point.reason],
    });
  }
  await this.page.mouse.click(point.x, point.y);
  await h.settle(this, map, false);
});

/**
 * A shape is in the view of a map (any part of it), or not.
 *
 * Example #1: Then the map view should show the shape "Alps"
 * Example #2: And the map view should not show the shape "Pyrenees"
 * Example #3: Then the "Overview" map view should show the shape "Old town"
 * Example #4: But the map view should not show the shape "Danube"
 * Example #5: Then the map view should show the shape "Rhine"
 */
Then(/^the (?:"([^"]*)" )?map view should( not)? show the shape "([^"]*)"$/, async function (name, not, label) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const one = await shape(this, map, label);
  if (one.inView === !!not) {
    throw h.fail(this, {
      message: `Expected the view of ${h.mapLabel(name)} ${not ? 'not ' : ''}to show the shape "${label}", but it ${one.inView ? 'does' : 'does not'}.`,
      hint: 'A shape is in view when its bounds and the view\'s overlap.',
    });
  }
});

/**
 * A place (latitude, longitude in degrees) is in the view of a map, or not.
 *
 * Example #1: Then the map view should show the place 48.8566, 2.3522
 * Example #2: And the map view should not show the place 40.4168, -3.7038
 * Example #3: Then the "Overview" map view should show the place 48.86, 2.34
 * Example #4: But the map view should not show the place 51.5074, -0.1278
 * Example #5: Then the map view should show the place 41.9028, 12.4964
 */
Then(/^the (?:"([^"]*)" )?map view should( not)? show the place (-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)$/, async function (name, not, lat, lng) {
  const map = await h.findMap(this, name);
  await h.needMapObject(this, map, 'view');
  const ok = await h.until(this, map, ({ i, lat: y, lng: x, not: absent }) => {
    const element = window.__webshipMapEls()[i];
    if (!window.__webshipMapRest(element).atRest) return false;
    const shown = window.__webshipMapOf(element).getBounds().contains([y, x]);
    return absent ? !shown : shown;
  }, { lat: Number(lat), lng: Number(lng), not: !!not });
  if (!ok) {
    const v = await h.view(this, map);
    throw h.fail(this, {
      message: `Expected the view of ${h.mapLabel(name)} ${not ? 'not ' : ''}to show the place ${lat}, ${lng}. It shows ${v.south.toFixed(4)}, ${v.west.toFixed(4)} to ${v.north.toFixed(4)}, ${v.east.toFixed(4)} (south-west to north-east), zoom level ${v.zoom}.`,
      hint: 'A place is latitude, longitude, in degrees.',
    });
  }
});

/**
 * The view of a map is centred on a place: the place is within 10 pixels of
 * the middle of the map, at its zoom level.
 *
 * Example #1: Then the map should be centred on 48.8566, 2.3522
 * Example #2: And the "Overview" map should be centred on 48.86, 2.34
 * Example #3: Then the map should be centered on 41.9028, 12.4964
 * Example #4: And the map should be centred on 47.5, 7
 * Example #5: Then the "Paris sights" map should be centred on 48.857, 2.32
 */
Then(/^the (?:"([^"]*)" )?map should be cent(?:red|ered) on (-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)$/, async function (name, lat, lng) {
  const map = await h.findMap(this, name);
  await h.needMapObject(this, map, 'view');
  const ok = await h.until(this, map, ({ i, lat: y, lng: x }) => {
    const element = window.__webshipMapEls()[i];
    if (!window.__webshipMapRest(element).atRest) return false;
    const object = window.__webshipMapOf(element);
    const at = object.latLngToContainerPoint([y, x]);
    const size = object.getSize();
    return Math.hypot(at.x - size.x / 2, at.y - size.y / 2) <= 10; // the middle of the map (geometry, not a wait)
  }, { lat: Number(lat), lng: Number(lng) });
  if (!ok) {
    const v = await h.view(this, map);
    throw h.fail(this, {
      message: `Expected ${h.mapLabel(name)} to be centred on ${lat}, ${lng}. It is centred on ${v.centre.lat.toFixed(4)}, ${v.centre.lng.toFixed(4)}, zoom level ${v.zoom}.`,
      hint: 'Centred means within 10 pixels of the middle of the map at its zoom level.',
    });
  }
});
