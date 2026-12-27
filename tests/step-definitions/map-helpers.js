'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions and no hooks. It holds the
// plumbing the steps use and that a project can require for its own steps:
// the wait budget, the way a map is found on the page (by its name, or the
// only one), and the readers of what a map shows.
//
// What a person sees of a map is in the page: the tiles, the zoom buttons, the
// markers (images with role button, named by their alternative text), the
// popups and tooltips, the layers control, the shapes drawn in SVG and the
// credits. Those are read from the page. Three things are not in the page:
// the zoom level, the coordinates of the view, and the names of the shapes a
// GeoJSON layer draws. For those the steps reach the map object itself, the
// way the page's own code does: a global variable that holds it, or, when the
// page keeps it to itself, the map that handles one harmless event sent to
// its element (a key released). See `mapProbe` below.
//
// Waits: every wait is webship-js's own. A probe of the page is polled with
// webship-js's `pollPage` (it does not count its own polls as the page's
// timers), within the wait budget (`budget()` below); an action is followed by
// the World's `smartSettle()`; a click goes through webship-js's
// `clickLocator`; a checkbox or a radio of the layers control is set with
// webship-js's `setChecked`. No step sleeps, and no step waits on a time
// written in its code.
//
// A map is at rest when its tiles in view are loaded, no zoom animation runs
// (the zoom class of the map pane, the map's own flags), nothing drags it, and
// its map pane is at the same place on two reads in a row.

const {
  failure, humanize, pollPage, waitBudget, clickLocator,
} = require('webship-js/tests/step-definitions/webship');

/** The element of a map: the container the library makes of the page's element. */
const MAP_SELECTOR = '.leaflet-container';


/**
 * The wait budget of one wait (milliseconds), from configuration:
 * `WEBSHIP_LEAFLET_WAIT` (seconds), then `worldParameters.leaflet.wait`
 * (seconds) of cucumber.js, then webship-js's `waitBudget(world, 'step')`
 * (`WEBSHIP_WAIT_STEP`, `worldParameters.timeouts.step`, 10 seconds by
 * default, kept below the step timeout).
 *
 * @param {object} world
 * @returns {number}
 */
function budget(world) {
  const seconds = Number(process.env.WEBSHIP_LEAFLET_WAIT)
    || Number(world && world.parameters && world.parameters.leaflet && world.parameters.leaflet.wait);
  if (seconds > 0) return seconds * 1000;
  return waitBudget(world, 'step');
}

/**
 * A failure for the tester: what was looked for, what was found, the page and
 * a hint (webship-js's `failure`), no call log and no stack.
 *
 * @param {object} world
 * @param {{ message: string, hint?: string, found?: string }} details
 * @returns {Error}
 */
function fail(world, { message, hint, found }) {
  return failure(world.page, message, { found, hint });
}

/**
 * A pointer move or a key press through Playwright's actionability, within the
 * wait budget, that says what could not be done and why: the shape of
 * webship-js's `actOrExplain`. A click goes through webship-js's
 * `clickLocator` instead (see `click` below); webship-js has no export for a
 * pointer move or a key press yet (webship/webship-js#790).
 *
 * @param {object} world
 * @param {string} what    - "click the marker", "zoom in on the map"...
 * @param {string} target  - What a person calls the thing.
 * @param {string} hint    - The next thing to try.
 * @param {(timeout: number) => Promise<unknown>} run
 */
async function act(world, what, target, hint, run) {
  try {
    await run(budget(world));
  } catch (error) {
    throw fail(world, { message: `Could not ${what} "${target}".`, found: humanize(error), hint });
  }
}

/**
 * Clicks a located element with webship-js's `clickLocator`, within the wait
 * budget: the one visible match, Playwright's actionability, and a failure
 * that says why the click could not happen (nothing matches, hidden,
 * disabled, what is on top), with the page and the hint.
 *
 * @param {object} world
 * @param {import('playwright').Locator} locator
 * @param {string} name  - What a person calls it ("Zoom in", "Paris").
 * @param {string} hint  - The next thing to try.
 */
async function click(world, locator, name, hint) {
  await clickLocator(world.page, locator, name, { world, timeout: budget(world), hint });
}

/** The middle of a bounding box, in page pixels. */
function middle(box) {
  return { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
}

/** White space collapsed and trimmed. */
function clean(text) {
  return String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim();
}

/** A list for an error message: `"a", "b", "c"` or `(none)`. */
function listed(values) {
  const all = [...new Set((values || []).map(clean).filter(Boolean))];
  return all.length ? all.map((item) => `"${item}"`).join(', ') : '(none)';
}

/** The same text, letter case and white space aside. */
function same(a, b) {
  return clean(a).toLowerCase() === clean(b).toLowerCase();
}

/** Whether `text` holds `part`, letter case and white space aside. */
function holds(text, part) {
  return clean(text).toLowerCase().includes(clean(part).toLowerCase());
}

/** A comma-separated list of a step ("London, Paris") as its items. */
function items(text) {
  return String(text || '').split(',').map(clean).filter(Boolean);
}

/** A whole number of a step: "3", or "no" for 0. */
function count(text) {
  return text === 'no' ? 0 : Number(text);
}

/** "1 marker", "2 markers". */
function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** The first letter in capitals: "The map …". */
function capital(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A map's name for a message: `the map` or `the "Overview" map`. */
function mapLabel(name) {
  return name ? `the "${name}" map` : 'the map';
}

// ---------------------------------------------------------------------------
// The page side: installed once per document
// ---------------------------------------------------------------------------

/**
 * Installs in the page (once per document) the functions the probes use:
 *
 * - `__webshipMapEls()`: the visible map elements, in page order;
 * - `__webshipMapNames(element)`: aria-label, the text aria-labelledby points
 *   to, title and id;
 * - `__webshipMapOf(element)`: the map object of a map element, or null: the
 *   one found before, or a value of `window` whose `_container` is the
 *   element (a page that keeps its map in a global variable);
 * - `__webshipMapArm(element)`, `__webshipMapDisarm()`: with the library's
 *   global object, the map class's `_fireDOMEvent` (the method every DOM
 *   event of a map goes through) is wrapped until the map of the element
 *   handles one real event, then put back. `findMap` gives it that event: a
 *   press of Shift on the map, which does nothing on a map (see
 *   `reachMapObject`).
 *   The map found is kept on the element for the next reads.
 * - `__webshipIsShape(layer)`: whether a layer is a shape (a vector path),
 *   not a group and not an image, video or SVG overlay.
 * - `__webshipMapRest(element)`: what the page shows of the map's motion and
 *   tiles, and whether it is at rest (the same place as on the last read).
 */
async function mapProbe(world) {
  await world.page.evaluate(() => {
    if (window.__webshipMapOf) return;
    const shown = (element) => !!(element.offsetParent !== null || element.getClientRects().length)
      && getComputedStyle(element).visibility !== 'hidden';
    window.__webshipMapEls = () => [...document.querySelectorAll('.leaflet-container')].filter(shown);
    window.__webshipMapNames = (element) => {
      const by = (element.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
        .map((id) => (document.getElementById(id) || {}).textContent || '').join(' ');
      return [element.getAttribute('aria-label'), by, element.getAttribute('title'), element.id]
        .map((text) => String(text || '').replace(/\s+/g, ' ').trim());
    };
    // A shape: a vector layer the map draws (a path), not a group of layers and not an image, video or SVG overlay
    // (those have a URL and a style too).
    window.__webshipIsShape = (layer) => typeof layer.setStyle === 'function' && typeof layer.eachLayer !== 'function'
      && typeof layer.getBounds === 'function' && typeof layer.setUrl !== 'function';
    window.__webshipMapOf = (element) => {
      if (!element) return null;
      if (element.__webshipMap && element.__webshipMap._container === element) return element.__webshipMap;
      for (const key of Object.keys(window)) {
        let value;
        try { value = window[key]; } catch (error) { continue; }
        if (value && typeof value === 'object' && value._container === element && typeof value.getZoom === 'function') {
          element.__webshipMap = value;
          return value;
        }
      }
      return null;
    };
    const mapClass = () => {
      const library = window.L;
      const Klass = library && (library.Map || library.LeafletMap);
      return Klass && Klass.prototype && typeof Klass.prototype._fireDOMEvent === 'function' ? Klass.prototype : null;
    };
    window.__webshipMapDisarm = () => {
      const proto = mapClass();
      if (proto && proto._fireDOMEvent.__webshipOriginal) proto._fireDOMEvent = proto._fireDOMEvent.__webshipOriginal;
    };
    window.__webshipMapArm = (element) => {
      const proto = mapClass();
      if (!proto) return false;
      window.__webshipMapDisarm();
      const original = proto._fireDOMEvent;
      const wrapped = function wrapped(...args) {
        if (this._container === element) {
          element.__webshipMap = this;
          window.__webshipMapDisarm();
        }
        return original.apply(this, args);
      };
      wrapped.__webshipOriginal = original;
      proto._fireDOMEvent = wrapped;
      return true;
    };
    window.__webshipMapRest = (element) => {
      const pane = element.querySelector('.leaflet-map-pane');
      const tiles = [...element.querySelectorAll('img.leaflet-tile')].filter((tile) => {
        const style = getComputedStyle(tile);
        return style.visibility !== 'hidden' && style.display !== 'none';
      });
      const object = window.__webshipMapOf(element);
      const state = {
        animating: !!(pane && pane.classList.contains('leaflet-zoom-anim')) || element.classList.contains('leaflet-dragging')
          || !!(object && (object._animatingZoom || (object._panAnim && object._panAnim._inProgress))),
        place: `${pane ? pane.style.transform : ''} ${object ? object.getZoom() : ''}`,
        tiles: tiles.length,
        loading: tiles.filter((tile) => !tile.classList.contains('leaflet-tile-loaded')).length,
      };
      state.still = state.place === element.__webshipLastPlace;
      element.__webshipLastPlace = state.place;
      state.atRest = state.still && !state.animating && state.loading === 0;
      return state;
    };
  });
}

/**
 * Reads the page once: `fn({ i, ...arg })` runs in the page, with `i` the
 * index of the map among the visible maps (`window.__webshipMapEls()[i]`).
 */
async function read(world, map, fn, arg) {
  await mapProbe(world);
  return world.page.evaluate(fn, Object.assign({ i: map.index }, arg || {}));
}

/**
 * Waits until `probe({ i, ...arg })`, run in the page, is true, with
 * webship-js's `pollPage` within the budget. Gives true, or false when the
 * budget ran out.
 */
async function until(world, map, probe, arg) {
  await mapProbe(world);
  return pollPage(world.page, probe, Object.assign({ i: map ? map.index : -1 }, arg || {}), budget(world));
}

// ---------------------------------------------------------------------------
// Finding a map
// ---------------------------------------------------------------------------

/** The names of the visible maps of the page, each the first name it has, or "(no name)". */
async function mapNames(world) {
  await mapProbe(world);
  return world.page.evaluate(() => window.__webshipMapEls().map((element) => window.__webshipMapNames(element).find(Boolean) || '(no name)'));
}

/**
 * The visible map a step names: `name` is its aria-label, the text its
 * aria-labelledby points to, its title or its id; without a name, the only
 * visible map of the page. Waits for it (a page can make its map late).
 *
 * @returns {Promise<{index: number, name: string, locator: import('playwright').Locator}>}
 */
async function findMap(world, name) {
  const found = await until(world, null, ({ name: wanted }) => {
    const all = window.__webshipMapEls();
    if (!wanted) return all.length > 0;
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return all.some((element) => window.__webshipMapNames(element).some((text) => norm(text) === norm(wanted)));
  }, { name: name || '' });
  const names = await mapNames(world);
  if (!found) {
    if (!names.length) {
      throw fail(world, {
        message: `The page shows no map${name ? ` "${name}"` : ''}.`,
        hint: 'A map is the element the map library draws in (class "leaflet-container"). Is this the right page, and has its script run?',
      });
    }
    throw fail(world, {
      message: `The page shows no map "${name}".`,
      hint: `A map is found by its aria-label, the text its aria-labelledby points to, its title or its id. The page shows the maps ${listed(names)}.`,
    });
  }
  let index = 0;
  if (name) {
    index = await world.page.evaluate((wanted) => {
      const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
      return window.__webshipMapEls().findIndex((element) => window.__webshipMapNames(element).some((text) => norm(text) === norm(wanted)));
    }, name);
  } else if (names.length > 1) {
    throw fail(world, {
      message: `The page shows ${names.length} maps; the step names none.`,
      hint: `Name the map in the step (the "Overview" map). The page shows the maps ${listed(names)}.`,
    });
  }
  const map = { index, name: name || '', locator: world.page.locator(MAP_SELECTOR).filter({ visible: true }).nth(index) };
  await reachMapObject(world, map);
  return map;
}

/**
 * Finds the map object of a map that is in no global variable, once: with the
 * library's global object, a press of Shift on the map (a real key, through
 * Playwright) goes through the map's own event handling, where the armed
 * class method sees which map it is. Shift does nothing on a map.
 */
async function reachMapObject(world, map) {
  const state = await read(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    if (window.__webshipMapOf(element)) return 'found';
    return window.__webshipMapArm(element) ? 'armed' : 'none';
  });
  if (state !== 'armed') return;
  try {
    await act(world, 'reach the map object of', mapLabel(map.name), 'Is something over the map?', (timeout) => map.locator.press('Shift', { timeout }));
  } finally {
    await world.page.evaluate(() => window.__webshipMapDisarm());
  }
}

// ---------------------------------------------------------------------------
// The map object (zoom level, view, shapes' names)
// ---------------------------------------------------------------------------

/** Whether the map object of a map can be reached. */
async function hasMapObject(world, map) {
  return read(world, map, ({ i }) => !!window.__webshipMapOf(window.__webshipMapEls()[i]));
}

/** The friendly error of a map whose map object the page gives no way to. */
function noMapObject(world, map, what) {
  return fail(world, {
    message: `The ${what} of ${mapLabel(map.name)} is not on the page.`,
    hint: 'The zoom level, the coordinates of the view and the names of shapes come from the map object. The steps reach it through a global variable that holds it, or through the library loaded as a global script (window.L). A page that bundles the library as a module and keeps the map to itself gives no way to it: keep the map in a global variable (window.map = map) in the test build.',
  });
}

/** Fails with `noMapObject` when the map object of a map cannot be reached. */
async function needMapObject(world, map, what) {
  if (!(await hasMapObject(world, map))) throw noMapObject(world, map, what);
}

/** The view of a map: zoom level, its limits, its centre and its bounds. Needs the map object. */
async function view(world, map) {
  await needMapObject(world, map, 'view');
  return read(world, map, ({ i }) => {
    const object = window.__webshipMapOf(window.__webshipMapEls()[i]);
    const centre = object.getCenter();
    const bounds = object.getBounds();
    return {
      zoom: object.getZoom(),
      min: object.getMinZoom(),
      max: object.getMaxZoom(),
      centre: { lat: centre.lat, lng: centre.lng },
      south: bounds.getSouth(),
      west: bounds.getWest(),
      north: bounds.getNorth(),
      east: bounds.getEast(),
    };
  });
}

// ---------------------------------------------------------------------------
// The state of a map: at rest, tiles loaded
// ---------------------------------------------------------------------------

/**
 * Waits until a map is at rest (see the top of this file). Gives the last
 * state read. With `strict`, fails when the map is not at rest in time.
 */
async function settle(world, map, strict) {
  if (world.smartSettle) await world.smartSettle(budget(world));
  const rested = await until(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    return !!element && window.__webshipMapRest(element).atRest;
  });
  if (rested || !strict) return rested;
  const state = await read(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    return element ? window.__webshipMapRest(element) : null;
  }).catch(() => null);
  if (!state) throw fail(world, { message: `${capital(mapLabel(map.name))} went from the page.`, hint: 'Did the page change?' });
  if (state.loading) {
    throw fail(world, {
      message: `${state.loading} of ${plural(state.tiles, 'tile')} of ${mapLabel(map.name)} did not load.`,
      hint: 'A tile that does not load is a tile server that does not answer: in CI, serve the tiles from the test site, never from a public tile server.',
    });
  }
  throw fail(world, { message: `${capital(mapLabel(map.name))} did not come to rest.`, hint: 'It kept zooming or moving for the whole wait budget (minWaitTime.page).' });
}

// ---------------------------------------------------------------------------
// Markers, popups, tooltips, the layers control, shapes
// ---------------------------------------------------------------------------

/**
 * The markers of a map: their names (alternative text, title, aria-label) and
 * whether each one is in view (its middle inside the map's rectangle).
 */
async function markers(world, map) {
  return read(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    const box = element.getBoundingClientRect();
    return [...element.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon')]
      .filter((icon) => {
        const style = getComputedStyle(icon);
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0;
      })
      .map((icon) => {
        const rect = icon.getBoundingClientRect();
        const x = rect.left + rect.width / 2; // the middle of the icon (geometry, not a wait)
        const y = rect.top + rect.height / 2; // the middle of the icon (geometry, not a wait)
        return {
          name: (icon.getAttribute('alt') || icon.getAttribute('title') || icon.getAttribute('aria-label') || icon.textContent || '').replace(/\s+/g, ' ').trim(),
          inView: x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
        };
      });
  });
}

/** Waits until a map has a marker a person calls `label`; gives it as a locator, with whether it is in view. */
async function marker(world, map, label) {
  const found = await until(world, map, ({ i, label: wanted }) => {
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const element = window.__webshipMapEls()[i];
    return [...element.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon')]
      .some((icon) => [icon.getAttribute('alt'), icon.getAttribute('title'), icon.getAttribute('aria-label')].some((text) => norm(text) === norm(wanted)));
  }, { label });
  const all = await markers(world, map);
  const index = all.findIndex((one) => same(one.name, label));
  if (!found || index < 0) {
    throw fail(world, {
      message: `${capital(mapLabel(map.name))} has no marker "${label}".`,
      hint: `A marker is found by its alternative text (the "alt" or "title" option of the marker). The map has the markers ${listed(all.map((one) => one.name))}.`,
    });
  }
  const locator = map.locator.locator('.leaflet-marker-pane .leaflet-marker-icon').filter({ visible: true }).nth(index);
  return { locator, inView: all[index].inView };
}

/** The popup open on a map, or null: its text, its heading, and whether it has faded in. */
async function popup(world, map) {
  return read(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    const all = [...element.querySelectorAll('.leaflet-popup')].filter((node) => getComputedStyle(node).display !== 'none');
    const open = all[all.length - 1];
    if (!open) return null;
    const content = open.querySelector('.leaflet-popup-content') || open;
    const heading = content.querySelector('h1, h2, h3, h4, h5, h6');
    return {
      text: content.innerText.replace(/\s+/g, ' ').trim(),
      heading: heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '',
    };
  });
}

/** Waits until a popup of a map has faded in (or, with `gone`, until none is left). Gives whether it did. */
async function popupState(world, map, gone) {
  return until(world, map, ({ i, gone: closed }) => {
    const element = window.__webshipMapEls()[i];
    const all = [...element.querySelectorAll('.leaflet-popup')].filter((node) => getComputedStyle(node).display !== 'none');
    if (closed) return all.length === 0;
    return all.length > 0 && Number(getComputedStyle(all[all.length - 1]).opacity) >= 0.99;
  }, { gone: !!gone });
}

/** The tooltips shown on a map: their text. */
async function tooltips(world, map) {
  return read(world, map, ({ i }) => [...window.__webshipMapEls()[i].querySelectorAll('.leaflet-tooltip')]
    .filter((node) => getComputedStyle(node).display !== 'none' && Number(getComputedStyle(node).opacity) > 0)
    .map((node) => node.innerText.replace(/\s+/g, ' ').trim()));
}

/** The layers control of a map: its base layers and its other layers, each with its name and whether it is on. */
async function layerChoices(world, map) {
  return read(world, map, ({ i }) => {
    const control = window.__webshipMapEls()[i].querySelector('.leaflet-control-layers');
    if (!control) return null;
    const take = (selector) => [...control.querySelectorAll(`${selector} label`)].map((label) => {
      const input = label.querySelector('input');
      return { name: label.textContent.replace(/\s+/g, ' ').trim(), on: !!(input && input.checked) };
    });
    return { base: take('.leaflet-control-layers-base'), overlays: take('.leaflet-control-layers-overlays') };
  });
}

/**
 * The shapes of a map: with the map object, every vector layer drawn on it
 * (paths, not the groups that hold them), with its name (`name`, `title` or
 * `label` of the feature's properties) and whether it is in view; without it,
 * only the count of SVG paths the page draws.
 */
async function shapes(world, map) {
  return read(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    const object = window.__webshipMapOf(element);
    if (!object) return { count: element.querySelectorAll('.leaflet-overlay-pane svg path').length, named: null };
    const named = [];
    const view = object.getBounds();
    object.eachLayer((layer) => {
      if (!window.__webshipIsShape(layer)) return;
      const props = (layer.feature && layer.feature.properties) || {};
      const name = String(props.name || props.title || props.label || (layer.options && layer.options.title) || '').trim();
      named.push({ name, inView: view.intersects(layer.getBounds()) });
    });
    return { count: named.length, named };
  });
}

module.exports = {
  MAP_SELECTOR,
  /**
   * Deprecated: no longer read. webship-js's `waitBudget(undefined, 'step')`
   * (`WEBSHIP_WAIT_STEP`, 10 seconds by default), not a literal. Kept exported
   * for 2.0.x; removed in 2.1.0. Use `budget(world)`.
   */
  get DEFAULT_WAIT() { return waitBudget(undefined, 'step'); },
  budget,
  fail,
  act,
  click,
  middle,
  clean,
  listed,
  same,
  holds,
  items,
  count,
  plural,
  capital,
  mapLabel,
  mapProbe,
  read,
  until,
  mapNames,
  findMap,
  hasMapObject,
  noMapObject,
  needMapObject,
  view,
  settle,
  markers,
  marker,
  popup,
  popupState,
  tooltips,
  layerChoices,
  shapes,
};
