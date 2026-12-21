'use strict';

// Zoom: the zoom buttons (role button, "Zoom in" and "Zoom out"), a double
// click on the map, the zoom level, and the buttons made unavailable at the
// closest and the farthest level (aria-disabled).

const { Then, When } = require('@cucumber/cucumber');
const h = require('./map-helpers');

/** The zoom button of a map: by its accessible name, or the class the zoom control gives it. */
function zoomButton(map, direction) {
  const label = direction === 'in' ? 'Zoom in' : 'Zoom out';
  return map.locator.getByRole('button', { name: label, exact: true })
    .or(map.locator.locator(`.leaflet-control-zoom-${direction}`)).first();
}

/** Whether a zoom button is unavailable: aria-disabled, or the class of a disabled control. */
async function unavailable(button) {
  return button.evaluate((element) => element.getAttribute('aria-disabled') === 'true' || element.classList.contains('leaflet-disabled'));
}

/** Waits until the zoom level of a map is `level` (with the map object), then until the map is at rest. */
async function zoomedTo(world, map, level) {
  if (level !== null) {
    await h.until(world, map, ({ i, level: wanted }) => {
      const object = window.__webshipMapOf(window.__webshipMapEls()[i]);
      return !!object && object.getZoom() === wanted;
    }, { level });
  }
  await h.settle(world, map, true);
}

/**
 * Zoom in or out with the map's zoom buttons, once or a number of times; each
 * time the step waits until the zoom animation is over and the tiles of the
 * new level are loaded. A button that is unavailable (the closest or the
 * farthest level) fails the step.
 *
 * Example #1: When I zoom in on the map
 * Example #2: And I zoom out on the map
 * Example #3: When I zoom in on the map 2 times
 * Example #4: And we zoom out on the "Overview" map 3 times
 * Example #5: When I zoom in on the "Paris sights" map
 */
When(/^(?:I |we )*zoom (in|out) on the (?:"([^"]*)" )?map(?: (\d+) times)?$/, async function (direction, name, times) {
  const map = await h.findMap(this, name);
  const button = zoomButton(map, direction);
  if (!(await button.count())) {
    throw h.fail(this, { message: `${h.capital(h.mapLabel(name))} has no "Zoom ${direction}" button.`, hint: 'The map was made without its zoom control.' });
  }
  const object = await h.hasMapObject(this, map);
  for (let n = 0; n < Number(times || 1); n += 1) {
    await h.settle(this, map, false);
    if (await unavailable(button)) {
      throw h.fail(this, {
        message: `Zooming ${direction} on ${h.mapLabel(name)} is unavailable${times ? ` after ${n} time${n === 1 ? '' : 's'}` : ''}.`,
        hint: `The map is at its ${direction === 'in' ? 'closest' : 'farthest'} zoom level.`,
      });
    }
    const before = object ? (await h.view(this, map)).zoom : null;
    await h.act(this, `zoom ${direction} on`, h.mapLabel(name), 'Is a popup or another control over the zoom buttons?', (timeout) => button.click({ timeout }));
    await zoomedTo(this, map, before === null ? null : before + (direction === 'in' ? 1 : -1));
  }
});

/**
 * Double-click the middle of a map: the map zooms in one level there.
 *
 * Example #1: When I double-click the map
 * Example #2: And I double-click the "Overview" map
 * Example #3: When we double-click the map
 * Example #4: And I double-click the "Paris sights" map
 * Example #5: When I double-click the "Store finder" map
 */
When(/^(?:I |we )*double-click the (?:"([^"]*)" )?map$/, async function (name) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const object = await h.hasMapObject(this, map);
  const before = object ? (await h.view(this, map)).zoom : null;
  const middle = h.middle(await map.locator.boundingBox());
  await this.page.mouse.dblclick(middle.x, middle.y);
  await zoomedTo(this, map, before === null ? null : before + 1);
});

/**
 * The zoom level of a map is a number, at least a number, or at most one.
 * Needs the map object (see the README).
 *
 * Example #1: Then the zoom level of the map should be 4
 * Example #2: And the zoom level of the "Overview" map should be at least 5
 * Example #3: Then the zoom level of the map should be at most 8
 * Example #4: And the zoom level of the map should be 10
 * Example #5: Then the zoom level of the "Paris sights" map should be 13
 */
Then(/^the zoom level of the (?:"([^"]*)" )?map should be (at least |at most )?(\d+)$/, async function (name, how, level) {
  const map = await h.findMap(this, name);
  await h.needMapObject(this, map, 'zoom level');
  const wanted = Number(level);
  const kind = (how || '').trim();
  const ok = await h.until(this, map, ({ i, wanted: target, kind: rule }) => {
    const element = window.__webshipMapEls()[i];
    const zoom = window.__webshipMapOf(element).getZoom();
    if (!window.__webshipMapRest(element).atRest) return false;
    return rule === 'at least' ? zoom >= target : rule === 'at most' ? zoom <= target : zoom === target;
  }, { wanted, kind });
  if (!ok) {
    const { zoom, min, max } = await h.view(this, map);
    throw h.fail(this, {
      message: `Expected the zoom level of ${h.mapLabel(name)} to be ${kind ? `${kind} ` : ''}${wanted}, but it is ${zoom}.`,
      hint: `The map goes from level ${min} to level ${max}.`,
    });
  }
});

/**
 * Zooming in or out is available, or not (the zoom button is unavailable at
 * the closest or the farthest level).
 *
 * Example #1: Then zooming in on the map should not be available
 * Example #2: And zooming out on the map should be available
 * Example #3: Then zooming out on the "Overview" map should not be available
 * Example #4: And zooming in on the map should be available
 * Example #5: Then zooming in on the "Paris sights" map should not be available
 */
Then(/^zooming (in|out) on the (?:"([^"]*)" )?map should( not)? be available$/, async function (direction, name, not) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const button = zoomButton(map, direction);
  if (!(await button.count())) {
    throw h.fail(this, { message: `${h.capital(h.mapLabel(name))} has no "Zoom ${direction}" button.`, hint: 'The map was made without its zoom control.' });
  }
  const off = await unavailable(button);
  if (off !== !!not) {
    throw h.fail(this, {
      message: `Expected zooming ${direction} on ${h.mapLabel(name)} ${not ? 'not ' : ''}to be available, but it is ${off ? 'not ' : ''}available.`,
      hint: 'A zoom button is unavailable (aria-disabled="true") at the closest or the farthest zoom level of the map.',
    });
  }
});
