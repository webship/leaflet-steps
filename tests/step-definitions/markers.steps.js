'use strict';

// Markers: the icons a map pins on places (images with role button, named by
// their alternative text), counted on the map or in its view, found by name,
// clicked and pointed at; and the tooltips that pointing shows.

const { Then, When } = require('@cucumber/cucumber');
const h = require('./map-helpers');

/** Waits until the number of markers (all, or in view) is `n`; fails with the markers there are. */
async function expectMarkers(world, map, n, inView) {
  await h.settle(world, map, false);
  const ok = await h.until(world, map, ({ i, n: wanted, inView: onlyInView }) => {
    const element = window.__webshipMapEls()[i];
    const box = element.getBoundingClientRect();
    const shown = [...element.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon')].filter((icon) => {
      const style = getComputedStyle(icon);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      if (!onlyInView) return true;
      const rect = icon.getBoundingClientRect();
      const x = rect.left + rect.width / 2; // the middle of the icon (geometry, not a wait)
      const y = rect.top + rect.height / 2; // the middle of the icon (geometry, not a wait)
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    return shown.length === wanted;
  }, { n, inView: !!inView });
  if (!ok) {
    const all = await h.markers(world, map);
    const counted = inView ? all.filter((one) => one.inView) : all;
    throw h.fail(world, {
      message: `Expected ${inView ? `the view of ${h.mapLabel(map.name)}` : h.mapLabel(map.name)} to show ${h.plural(n, 'marker')}, but it shows ${counted.length}: ${h.listed(counted.map((one) => one.name))}.`,
      hint: inView
        ? `A marker is in view when its middle is inside the map. Out of view: ${h.listed(all.filter((one) => !one.inView).map((one) => one.name))}.`
        : 'Every marker on the map counts, in view or not; a layer that is off shows none.',
    });
  }
}

/**
 * How many markers a map has, in view or not.
 *
 * Example #1: Then the map should have 6 markers
 * Example #2: And the "Paris sights" map should have 3 markers
 * Example #3: Then the map should have no markers
 * Example #4: And the map should have 1 marker
 * Example #5: Then the "Overview" map should have no markers
 */
Then(/^the (?:"([^"]*)" )?map should have (\d+|no) markers?$/, async function (name, n) {
  await expectMarkers(this, await h.findMap(this, name), h.count(n), false);
});

/**
 * How many markers the view of a map shows (their middle inside the map).
 *
 * Example #1: Then the map view should show 6 markers
 * Example #2: And the map view should show 1 marker
 * Example #3: Then the "Paris sights" map view should show 3 markers
 * Example #4: And the map view should show no markers
 * Example #5: Then the "Overview" map view should show 2 markers
 */
Then(/^the (?:"([^"]*)" )?map view should show (\d+|no) markers?$/, async function (name, n) {
  await expectMarkers(this, await h.findMap(this, name), h.count(n), true);
});

/**
 * A map has these markers (by name, in any order; it may have others).
 *
 * Example #1: Then the map should have the markers "London, Paris, Berlin"
 * Example #2: And the "Paris sights" map should have the markers "Louvre, Notre-Dame"
 * Example #3: Then the map should have the markers "Rome"
 * Example #4: And the map should have the markers "Madrid, Vienna"
 * Example #5: Then the "Store finder" map should have the markers "Main street, Station"
 */
Then(/^the (?:"([^"]*)" )?map should have the markers "([^"]*)"$/, async function (name, list) {
  const map = await h.findMap(this, name);
  const wanted = h.items(list);
  await h.until(this, map, ({ i, wanted: names }) => {
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const have = [...window.__webshipMapEls()[i].querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon')]
      .map((icon) => norm(icon.getAttribute('alt') || icon.getAttribute('title') || icon.getAttribute('aria-label')));
    return names.every((one) => have.includes(norm(one)));
  }, { wanted });
  const all = await h.markers(this, map);
  const missing = wanted.filter((one) => !all.some((item) => h.same(item.name, one)));
  if (missing.length) {
    throw h.fail(this, {
      message: `${h.capital(h.mapLabel(name))} has no marker ${h.listed(missing)}.`,
      hint: `The map has the markers ${h.listed(all.map((one) => one.name))}. A marker is found by its alternative text.`,
    });
  }
});

/**
 * A marker is in the view of a map, or not (on the map, but out of view; or
 * not on the map at all).
 *
 * Example #1: Then the map view should show the marker "Paris"
 * Example #2: And the map view should not show the marker "Madrid"
 * Example #3: Then the "Paris sights" map view should show the marker "Louvre"
 * Example #4: But the map view should not show the marker "London"
 * Example #5: Then the map view should show the marker "Rome"
 */
Then(/^the (?:"([^"]*)" )?map view should( not)? show the marker "([^"]*)"$/, async function (name, not, label) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const ok = await h.until(this, map, ({ i, label: wanted, not: absent }) => {
    const norm = (text) => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const element = window.__webshipMapEls()[i];
    const box = element.getBoundingClientRect();
    const seen = [...element.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon')].some((icon) => {
      if (norm(icon.getAttribute('alt') || icon.getAttribute('title') || icon.getAttribute('aria-label')) !== norm(wanted)) return false;
      if (getComputedStyle(icon).display === 'none') return false;
      const rect = icon.getBoundingClientRect();
      const x = rect.left + rect.width / 2; // the middle of the icon (geometry, not a wait)
      const y = rect.top + rect.height / 2; // the middle of the icon (geometry, not a wait)
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    return absent ? !seen : seen;
  }, { label, not: !!not });
  if (!ok) {
    const all = await h.markers(this, map);
    const one = all.find((item) => h.same(item.name, label));
    throw h.fail(this, {
      message: `Expected the view of ${h.mapLabel(name)} ${not ? 'not ' : ''}to show the marker "${label}", but it ${not ? 'does' : (one ? 'is out of view' : 'is not on the map')}.`,
      hint: `In view: ${h.listed(all.filter((item) => item.inView).map((item) => item.name))}; out of view: ${h.listed(all.filter((item) => !item.inView).map((item) => item.name))}.`,
    });
  }
});

/**
 * Click a marker in view (it opens its popup, if it has one). A marker out of
 * view fails the step: a person cannot click it either.
 *
 * Example #1: When I click the marker "Paris"
 * Example #2: And I click the marker "Louvre" on the "Paris sights" map
 * Example #3: When we click the marker "Rome"
 * Example #4: And I click the marker "Vienna" on the map
 * Example #5: When I click the marker "Eiffel Tower" on the "Paris sights" map
 */
When(/^(?:I |we )*click the marker "([^"]*)"(?: on the (?:"([^"]*)" )?map)?$/, async function (label, name) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const found = await h.marker(this, map, label);
  if (!found.inView) {
    throw h.fail(this, { message: `The marker "${label}" is out of the view of ${h.mapLabel(name)}.`, hint: 'Zoom out or drag the map until the marker is in view.' });
  }
  await h.act(this, 'click the marker', label, 'Is a popup or a control over it? Close the popup first: When I close the popup', (timeout) => found.locator.click({ timeout }));
  await h.settle(this, map, false);
});

/**
 * Point at a marker (the pointer over it): it shows its tooltip, if it has one.
 *
 * Example #1: When I point at the marker "Paris"
 * Example #2: And I point at the marker "Louvre" on the "Paris sights" map
 * Example #3: When we point at the marker "Berlin"
 * Example #4: And I point at the marker "Rome" on the map
 * Example #5: When I point at the marker "Madrid"
 */
When(/^(?:I |we )*point at the marker "([^"]*)"(?: on the (?:"([^"]*)" )?map)?$/, async function (label, name) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const found = await h.marker(this, map, label);
  if (!found.inView) {
    throw h.fail(this, { message: `The marker "${label}" is out of the view of ${h.mapLabel(name)}.`, hint: 'Zoom out or drag the map until the marker is in view.' });
  }
  await h.act(this, 'point at the marker', label, 'Is a popup or a control over it? Close the popup first: When I close the popup', (timeout) => found.locator.hover({ timeout }));
});

/**
 * A map shows a tooltip with a text, or not.
 *
 * Example #1: Then the map should show the tooltip "Paris, a capital"
 * Example #2: And the map should not show the tooltip "Rome, a capital"
 * Example #3: Then the "Overview" map should show the tooltip "Paris"
 * Example #4: But the map should not show the tooltip "Berlin"
 * Example #5: Then the map should show the tooltip "Madrid, a capital"
 */
Then(/^the (?:"([^"]*)" )?map should( not)? show the tooltip "([^"]*)"$/, async function (name, not, text) {
  const map = await h.findMap(this, name);
  const ok = await h.until(this, map, ({ i, text: wanted, not: absent }) => {
    const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const shown = [...window.__webshipMapEls()[i].querySelectorAll('.leaflet-tooltip')].some((node) => {
      const style = getComputedStyle(node);
      return style.display !== 'none' && Number(style.opacity) >= 0.89 && norm(node.innerText).includes(norm(wanted));
    });
    return absent ? !shown : shown;
  }, { text, not: !!not });
  if (!ok) {
    const shown = await h.tooltips(this, map);
    throw h.fail(this, {
      message: `Expected ${h.mapLabel(name)} ${not ? 'not ' : ''}to show the tooltip "${text}". It shows ${shown.length ? `the tooltips ${h.listed(shown)}` : 'no tooltip'}.`,
      hint: 'A tooltip shows while the pointer is over its marker or shape (When I point at the marker "…"), or all the time when it is permanent.',
    });
  }
});
