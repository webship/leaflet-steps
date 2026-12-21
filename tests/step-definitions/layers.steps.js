'use strict';

// The layers control: the button in a corner of the map that opens, under the
// pointer, the list of base layers (radio buttons: one background at a time)
// and of the other layers (checkboxes: each on or off). A person points at it,
// picks, and moves the pointer away; so do the steps. A choice is made with
// webship-js's `setChecked`, then the step waits until the map is at rest with
// the tiles of the new base layer loaded.

const { Then, When } = require('@cucumber/cucumber');
const { setChecked } = require('webship-js/tests/step-definitions/webship');
const h = require('./map-helpers');

/** The layers control of a map, or a friendly failure. */
async function choices(world, map) {
  const found = await h.layerChoices(world, map);
  if (!found) {
    throw h.fail(world, { message: `${h.capital(h.mapLabel(map.name))} has no layers control.`, hint: 'The map was made without a layers control, or it is on another map of the page.' });
  }
  return found;
}

/** The entry `label` among the base layers (`base`) or the other layers of a map; fails with the entries there are. */
async function entry(world, map, label, base) {
  const all = await choices(world, map);
  const list = base ? all.base : all.overlays;
  const one = list.find((item) => h.same(item.name, label));
  if (!one) {
    const other = (base ? all.overlays : all.base).find((item) => h.same(item.name, label));
    throw h.fail(world, {
      message: `The layers control of ${h.mapLabel(map.name)} has no ${base ? 'base layer' : 'layer'} "${label}".`,
      hint: other
        ? `"${label}" is ${base ? 'a layer that is turned on and off' : 'a base layer: choose it'}.`
        : `It lists the base layers ${h.listed(all.base.map((item) => item.name))} and the layers ${h.listed(all.overlays.map((item) => item.name))}.`,
    });
  }
  return one;
}

/** Opens the layers control (the pointer over it), sets an entry, and moves the pointer away. */
async function setEntry(world, map, label, base, on) {
  await h.settle(world, map, false);
  await entry(world, map, label, base);
  const control = map.locator.locator('.leaflet-control-layers').first();
  await h.act(world, 'open the layers control of', h.mapLabel(map.name), 'Is a popup over the layers control? Close it first: When I close the popup', (timeout) => control.hover({ timeout }));
  const open = await h.until(world, map, ({ i }) => {
    const element = window.__webshipMapEls()[i].querySelector('.leaflet-control-layers');
    const list = element && element.querySelector('.leaflet-control-layers-list');
    return !!list && getComputedStyle(list).display !== 'none';
  });
  if (!open) {
    throw h.fail(world, { message: `The layers control of ${h.mapLabel(map.name)} did not open under the pointer.`, hint: 'A layers control made with collapsed: false is always open; one that opens on a click is not covered by this step.' });
  }
  const section = control.locator(base ? '.leaflet-control-layers-base' : '.leaflet-control-layers-overlays');
  const input = section.locator('label').filter({ hasText: new RegExp(`^\\s*${h.clean(label).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).locator('input').first();
  await setChecked(input, on, { timeout: h.budget(world) });
  const box = await map.locator.boundingBox();
  await world.page.mouse.move(box.x + 5, box.y + box.height - 5);
  await h.settle(world, map, true);
}

/**
 * Choose a base layer (the background) in the layers control of a map, and
 * wait until its tiles are loaded.
 *
 * Example #1: When I choose the "Dark" base layer
 * Example #2: And I choose the "Light" base layer on the map
 * Example #3: When we choose the "Satellite" base layer on the "Overview" map
 * Example #4: And I choose the "Dark" base layer on the map
 * Example #5: When I choose the "Streets" base layer
 */
When(/^(?:I |we )*choose the "([^"]*)" base layer(?: on the (?:"([^"]*)" )?map)?$/, async function (label, name) {
  await setEntry(this, await h.findMap(this, name), label, true, true);
});

/**
 * Turn a layer on or off in the layers control of a map.
 *
 * Example #1: When I turn on the "Mountain ranges" layer
 * Example #2: And I turn off the "Capitals" layer
 * Example #3: When we turn off the "Rivers" layer on the map
 * Example #4: And I turn on the "Cycle paths" layer on the "Overview" map
 * Example #5: When I turn on the "Capitals" layer
 */
When(/^(?:I |we )*turn (on|off) the "([^"]*)" layer(?: on the (?:"([^"]*)" )?map)?$/, async function (state, label, name) {
  await setEntry(this, await h.findMap(this, name), label, false, state === 'on');
});

/**
 * A base layer is the chosen one, or not.
 *
 * Example #1: Then the "Light" base layer should be chosen
 * Example #2: And the "Dark" base layer should not be chosen
 * Example #3: Then the "Dark" base layer of the map should be chosen
 * Example #4: But the "Light" base layer of the "Overview" map should not be chosen
 * Example #5: Then the "Streets" base layer should be chosen
 */
Then(/^the "([^"]*)" base layer(?: of the (?:"([^"]*)" )?map)? should( not)? be chosen$/, async function (label, name, not) {
  const map = await h.findMap(this, name);
  const one = await entry(this, map, label, true);
  if (one.on === !!not) {
    const chosen = (await choices(this, map)).base.filter((item) => item.on).map((item) => item.name);
    throw h.fail(this, {
      message: `Expected the "${label}" base layer ${not ? 'not ' : ''}to be chosen, but it is ${one.on ? '' : 'not '}chosen.`,
      hint: `The chosen base layer is ${h.listed(chosen)}.`,
    });
  }
});

/**
 * A layer is on, or off.
 *
 * Example #1: Then the "Capitals" layer should be on
 * Example #2: And the "Mountain ranges" layer should be off
 * Example #3: Then the "Rivers" layer of the map should be on
 * Example #4: And the "Cycle paths" layer of the "Overview" map should be off
 * Example #5: Then the "Mountain ranges" layer should be on
 */
Then(/^the "([^"]*)" layer(?: of the (?:"([^"]*)" )?map)? should be (on|off)$/, async function (label, name, state) {
  const map = await h.findMap(this, name);
  const one = await entry(this, map, label, false);
  if (one.on !== (state === 'on')) {
    throw h.fail(this, {
      message: `Expected the "${label}" layer to be ${state}, but it is ${one.on ? 'on' : 'off'}.`,
      hint: 'A layer is on when its box in the layers control is ticked.',
    });
  }
});

/**
 * The base layers, or the other layers, the layers control of a map offers, in order.
 *
 * Example #1: Then the map should offer the base layers "Light, Dark"
 * Example #2: And the map should offer the layers "Capitals, Mountain ranges, Rivers"
 * Example #3: Then the "Overview" map should offer the base layers "Streets, Satellite"
 * Example #4: And the "Overview" map should offer the layers "Cycle paths"
 * Example #5: Then the map should offer the base layers "Light, Dark"
 */
Then(/^the (?:"([^"]*)" )?map should offer the (base )?layers "([^"]*)"$/, async function (name, base, list) {
  const map = await h.findMap(this, name);
  const all = await choices(this, map);
  const have = (base ? all.base : all.overlays).map((item) => item.name);
  const wanted = h.items(list);
  if (have.length !== wanted.length || wanted.some((one, index) => !h.same(one, have[index]))) {
    throw h.fail(this, {
      message: `Expected ${h.mapLabel(name)} to offer the ${base ? 'base ' : ''}layers ${h.listed(wanted)}, in that order. It offers ${h.listed(have)}.`,
      hint: base ? 'Base layers are the backgrounds (radio buttons).' : 'Layers are the ones turned on and off (checkboxes).',
    });
  }
});
