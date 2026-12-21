'use strict';

// The map itself: shown and loaded, how many maps a page shows, the credits in
// its corner, and moving it with the pointer.
//
// "the map" is the only map of the page; "the "Overview" map" is the map named
// so (its aria-label, the text its aria-labelledby points to, its title or its
// id).

const { Then, When } = require('@cucumber/cucumber');
const { friendly } = require('webship-js/tests/step-definitions/webship');
const h = require('./map-helpers');

/**
 * A map is shown: on the page, with a size, every tile in view loaded and the
 * map at rest. A tile that does not load fails the step (a tile server that
 * does not answer).
 *
 * Example #1: Then the map should be shown
 * Example #2: And the "Overview" map should be shown
 * Example #3: Then the "Paris sights" map should be shown
 * Example #4: And the map should be shown
 * Example #5: Then the "Store finder" map should be shown
 */
Then(/^the (?:"([^"]*)" )?map should be shown$/, async function (name) {
  const map = await h.findMap(this, name);
  const size = await h.read(this, map, ({ i }) => {
    const element = window.__webshipMapEls()[i];
    return { width: element.clientWidth, height: element.clientHeight };
  });
  if (!size.width || !size.height) {
    throw friendly({
      message: `${h.capital(h.mapLabel(name))} has no size (${size.width} × ${size.height} pixels).`,
      hint: 'A map needs a height in the page\'s CSS; without one it draws nothing.',
    });
  }
  await h.settle(this, map, true);
  const tiles = await h.read(this, map, ({ i }) => window.__webshipMapEls()[i].querySelectorAll('img.leaflet-tile-loaded').length);
  if (!tiles) {
    throw friendly({ message: `${h.capital(h.mapLabel(name))} shows no tile.`, hint: 'The map has no base layer, or its tiles are not images.' });
  }
});

/**
 * How many maps the page shows.
 *
 * Example #1: Then the page should show 2 maps
 * Example #2: And the page should show 1 map
 * Example #3: Then the page should show no maps
 * Example #4: And the page should show 3 maps
 * Example #5: Then the page should show 1 map
 */
Then(/^the page should show (\d+|no) maps?$/, async function (wanted) {
  const n = h.count(wanted);
  await h.mapProbe(this);
  const ok = await h.until(this, null, ({ n: expected }) => window.__webshipMapEls().length === expected, { n });
  if (!ok) {
    const names = await h.mapNames(this);
    throw friendly({
      message: `Expected the page to show ${h.plural(n, 'map')}, but it shows ${names.length}: ${h.listed(names)}.`,
      hint: 'A map counts when it is visible.',
    });
  }
});

/**
 * The credits of a map (the attribution in its corner) read a text, or not.
 *
 * Example #1: Then the credits of the map should read "Grid tiles drawn by the test app"
 * Example #2: And the credits of the "Overview" map should read "Grid tiles"
 * Example #3: Then the credits of the map should not read "Dark tiles"
 * Example #4: And the credits of the map should read "Map data from the city"
 * Example #5: Then the credits of the "Paris sights" map should read "test app"
 */
Then(/^the credits of the (?:"([^"]*)" )?map should( not)? read "([^"]*)"$/, async function (name, not, text) {
  const map = await h.findMap(this, name);
  const readCredits = ({ i }) => {
    const credits = window.__webshipMapEls()[i].querySelector('.leaflet-control-attribution');
    return credits ? credits.innerText.replace(/\s+/g, ' ').trim() : null;
  };
  const ok = await h.until(this, map, ({ i, text: wanted, not: absent }) => {
    const credits = window.__webshipMapEls()[i].querySelector('.leaflet-control-attribution');
    const has = !!credits && credits.innerText.replace(/\s+/g, ' ').toLowerCase().includes(wanted.replace(/\s+/g, ' ').trim().toLowerCase());
    return absent ? !has : has;
  }, { text, not: !!not });
  if (!ok) {
    const credits = await h.read(this, map, readCredits);
    throw friendly({
      message: credits === null
        ? `${h.capital(h.mapLabel(name))} shows no credits.`
        : `Expected the credits of ${h.mapLabel(name)} ${not ? 'not ' : ''}to read "${text}". They read "${credits}".`,
      hint: 'The credits are the attribution control of the map: the attribution of each layer shown.',
    });
  }
});

/**
 * Drag a map with the pointer, the way a person moves it: from its middle, a
 * number of pixels to one side; then wait until it is at rest (the glide after
 * the drag is over and the new tiles are loaded).
 *
 * Example #1: When I drag the map 200 pixels to the left
 * Example #2: And I drag the "Overview" map 150 pixels to the right
 * Example #3: When I drag the map 100 pixels up
 * Example #4: And we drag the map 80 pixels down
 * Example #5: When I drag the "Paris sights" map 120 pixels to the left
 */
When(/^(?:I |we )?drag the (?:"([^"]*)" )?map (\d+) pixels (to the left|to the right|up|down)$/, async function (name, pixels, direction) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const box = await map.locator.boundingBox();
  const distance = Number(pixels);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const to = {
    'to the left': [x - distance, y],
    'to the right': [x + distance, y],
    up: [x, y - distance],
    down: [x, y + distance],
  }[direction];
  await this.page.mouse.move(x, y);
  await this.page.mouse.down();
  await this.page.mouse.move(to[0], to[1], { steps: 12 });
  await this.page.mouse.up();
  await h.settle(this, map, true);
});
