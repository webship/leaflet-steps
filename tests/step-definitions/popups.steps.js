'use strict';

// Popups: the box a marker or a shape opens on the map. It fades in, and the
// map may move to show it whole; the steps wait for both. Its content is the
// page's own HTML; its heading is the first heading in it; its close button
// has role button and the name "Close popup".

const { Then, When } = require('@cucumber/cucumber');
const h = require('./map-helpers');

/** Waits until a popup of a map is shown and the map at rest; fails when none opens. */
async function openPopup(world, map, what) {
  if (!(await h.popupState(world, map, false))) {
    throw h.fail(world, { message: `No popup opened on ${h.mapLabel(map.name)}${what ? ` after a click on ${what}` : ''}.`, hint: 'Has it a popup bound to it?' });
  }
  await h.settle(world, map, false);
}

/**
 * Open the popup of a marker: a click on it, then the popup shown and the map
 * at rest.
 *
 * Example #1: When I open the popup of the marker "Paris"
 * Example #2: And I open the popup of the marker "Louvre" on the "Paris sights" map
 * Example #3: When we open the popup of the marker "Rome"
 * Example #4: And I open the popup of the marker "Berlin" on the map
 * Example #5: When I open the popup of the marker "Notre-Dame" on the "Paris sights" map
 */
When(/^(?:I |we )*open the popup of the marker "([^"]*)"(?: on the (?:"([^"]*)" )?map)?$/, async function (label, name) {
  const map = await h.findMap(this, name);
  await h.settle(this, map, false);
  const found = await h.marker(this, map, label);
  if (!found.inView) {
    throw h.fail(this, { message: `The marker "${label}" is out of the view of ${h.mapLabel(name)}.`, hint: 'Zoom out or drag the map until the marker is in view.' });
  }
  await h.act(this, 'click the marker', label, 'Is a popup or a control over it? Close the popup first: When I close the popup', (timeout) => found.locator.click({ timeout }));
  await openPopup(this, map, `the marker "${label}"`);
});

/**
 * A map shows a popup, or none.
 *
 * Example #1: Then the map should show a popup
 * Example #2: And the map should show no popup
 * Example #3: Then the "Paris sights" map should show a popup
 * Example #4: But the "Overview" map should show no popup
 * Example #5: Then the map should show no popup
 */
Then(/^the (?:"([^"]*)" )?map should show (a|no) popup$/, async function (name, which) {
  const map = await h.findMap(this, name);
  const none = which === 'no';
  if (!(await h.popupState(this, map, none))) {
    const open = await h.popup(this, map);
    throw h.fail(this, {
      message: none
        ? `Expected ${h.mapLabel(name)} to show no popup, but it shows one: "${open ? open.text : ''}".`
        : `Expected ${h.mapLabel(name)} to show a popup, but it shows none.`,
      hint: 'A popup opens with a click on its marker or shape, and closes with its close button or a click on the map.',
    });
  }
});

/**
 * The popup open on a map reads a text, or not.
 *
 * Example #1: Then the popup should read "Capital of France, on the Seine."
 * Example #2: And the popup should not read "Capital of Italy"
 * Example #3: Then the popup on the "Paris sights" map should read "330 metres high"
 * Example #4: And the popup on the map should read "on the Seine"
 * Example #5: Then the popup should read "A rough outline of the range"
 */
Then(/^the popup(?: on the (?:"([^"]*)" )?map)? should( not)? read "([^"]*)"$/, async function (name, not, text) {
  const map = await h.findMap(this, name);
  await openPopup(this, map);
  const open = await h.popup(this, map);
  if (h.holds(open.text, text) === !!not) {
    throw h.fail(this, {
      message: `Expected the popup ${not ? 'not ' : ''}to read "${text}". It reads "${open.text}".`,
      hint: 'The popup\'s text is all the text of its content, white space aside.',
    });
  }
});

/**
 * The heading of the popup open on a map (its first heading) is a text.
 *
 * Example #1: Then the popup should have the heading "Paris"
 * Example #2: And the popup on the "Paris sights" map should have the heading "Louvre"
 * Example #3: Then the popup should have the heading "Alps"
 * Example #4: And the popup on the map should have the heading "Rome"
 * Example #5: Then the popup should have the heading "Danube"
 */
Then(/^the popup(?: on the (?:"([^"]*)" )?map)? should have the heading "([^"]*)"$/, async function (name, heading) {
  const map = await h.findMap(this, name);
  await openPopup(this, map);
  const open = await h.popup(this, map);
  if (!h.same(open.heading, heading)) {
    throw h.fail(this, {
      message: open.heading
        ? `Expected the popup to have the heading "${heading}". Its heading is "${open.heading}".`
        : `Expected the popup to have the heading "${heading}", but it has no heading. It reads "${open.text}".`,
      hint: 'The heading of a popup is the first h1–h6 of its content.',
    });
  }
});

/**
 * Close the popup open on a map with its close button, and wait until it is gone.
 *
 * Example #1: When I close the popup
 * Example #2: And I close the popup on the "Paris sights" map
 * Example #3: When we close the popup
 * Example #4: And I close the popup on the map
 * Example #5: When I close the popup on the "Overview" map
 */
When(/^(?:I |we )*close the popup(?: on the (?:"([^"]*)" )?map)?$/, async function (name) {
  const map = await h.findMap(this, name);
  await openPopup(this, map);
  const button = map.locator.getByRole('button', { name: 'Close popup', exact: true })
    .or(map.locator.locator('.leaflet-popup-close-button')).first();
  if (!(await button.count())) {
    throw h.fail(this, { message: `The popup on ${h.mapLabel(name)} has no close button.`, hint: 'A popup made with closeButton: false closes with a click on the map.' });
  }
  await h.act(this, 'close the popup on', h.mapLabel(name), 'Is something over its close button?', (timeout) => button.click({ timeout }));
  if (!(await h.popupState(this, map, true))) {
    throw h.fail(this, { message: `The popup on ${h.mapLabel(name)} did not close.`, hint: 'Its close button was pressed.' });
  }
  await h.settle(this, map, false);
});
