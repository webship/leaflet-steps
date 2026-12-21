<p align="center"><img src="https://raw.githubusercontent.com/webship/leaflet-steps/2.0.x/assets/logo.svg" alt="Leaflet logo" width="160"></p>

# leaflet-steps

[![Test](https://github.com/webship/leaflet-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/leaflet-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/leaflet-steps) · [GitHub](https://github.com/webship/leaflet-steps) · [Issues](https://github.com/webship/leaflet-steps/issues) · [Changelog](https://github.com/webship/leaflet-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing pages with [Leaflet](https://leafletjs.com) maps, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. Store finders, contact pages, property listings, travel and event sites show their places on a map made
with the same library, whatever the site is built with, so the pack covers what every such map has:

- **the map**: shown, with its tiles in view loaded; the maps of a page, each by its name; the credits in its corner;
  dragging it with the pointer;
- **zoom**: the zoom buttons and a double click, the zoom level, and the buttons made unavailable at the closest and
  the farthest level;
- **markers**: counted on the map or in its view, found by name, in view or out of it, clicked and pointed at, and
  their tooltips;
- **popups**: opened from a marker, read, their heading, closed;
- **the layers control**: the base layers (one background at a time) and the other layers (each on or off), chosen
  the way a person does, with the pointer over the control;
- **shapes**: the areas and lines of a GeoJSON layer, counted, clicked where the map draws them, in view or not;
- **the view**: a place (latitude, longitude) in view or not, and the place the map is centred on.

Every step waits on the map's own signals before it reads: the tiles in view loaded, no zoom animation, nothing
dragging the map, and the map at the same place on two reads in a row. The waits are webship-js's own (`pollPage`, the
World's `smartSettle()`, `clickLocator` for a click, `setChecked` for the layers control), and every click, pointer
move and wait has the same budget, from configuration: `WEBSHIP_LEAFLET_WAIT` (seconds), then
`worldParameters.leaflet.wait` (seconds), then webship-js's `waitBudget` (`WEBSHIP_WAIT_STEP`, then
`worldParameters.timeouts.step` in milliseconds, 10 seconds by default). No step sleeps, none has a time written in its code, and none waits
for the network to go quiet. A click or a pointer move that cannot be done says why, with the page and a hint.

No step phrase names the library: a scenario reads `When I zoom in on the map`, `When I open the popup of the marker
"Paris"` and `Then the map view should show the place 48.8566, 2.3522`.

Leaflet is under the BSD 2-Clause licence. The pack's test app (in [`site/`](site)) is our own: two pages with maps
(six capitals with popups and tooltips, two mountain ranges and two rivers as GeoJSON, a layers control, and a page
with two maps), served by a small server of our own that **draws its own tiles**: a plain background with the lines of
latitude and longitude. No tile server and no map data from the network, in CI or anywhere.

CI builds that app with [DDEV](https://ddev.com) on the runner, on Node.js 24 and 26; it runs the whole suite twice
and checks that the app is the same after each run, then runs the assertions that must fail. See
[The test app](#the-test-app) and [`.github/workflows/test.yml`](.github/workflows/test.yml).

## The first page

A map needs no sign-in of its own. A scenario starts on a page with a map, with webship-js's own step, and waits for
the map:

| Step | What it does |
| --- | --- |
| `Given I am on "/"` | Opens a page of the site (an address under `launchUrl`) |
| `Then the map should be shown` | Waits until the map is on the page, has a size, its tiles in view are loaded and it is at rest |

```gherkin
Scenario: The map opens on Europe
  Given I am on "/"
  Then the map should be shown
  And the map should have 6 markers
  And the zoom level of the map should be 4
```

## From nothing to a green run

What the machine needs: git and Node.js 24 or later with npm; for the container way, Docker and
[DDEV](https://ddev.com) too. The app runs in one DDEV project (one web container with Node.js 24, capped at 1 GB; the
server needs about 50 MB), or on this machine's Node.js.

**1. The app.** Each way makes the same app: the test app of the pack on Leaflet 1.9.4, served by its server. There are
no accounts.

The pack's own build script (the one CI runs) makes it in a DDEV project:

```bash
git clone https://github.com/webship/leaflet-steps.git
SITE_DIR="$PWD/app" leaflet-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://leafletsteps.ddev.site`. Without containers, the same script serves it with this
machine's Node.js (the server keeps running; its process id is in `app/app.pid`):

```bash
SITE_DIR="$PWD/app" SERVE=host PORT=6171 leaflet-steps/.github/scripts/build-ddev-site.sh
```

That app answers at `http://127.0.0.1:6171`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for
this map library builds the same app in a sites folder and wires this pack into the testing setup of the site. A new
workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-leaflet --with-needs
bash core/scripts/plugins.sh --activate leaflet --with-needs
bash core/scripts/plugins.sh --install leaflet
bash dev/cmd-leaflet-project.sh leafletsite --install
bash dev/cmd-tools-testing.sh leafletsite --run
```

That app answers at `https://leafletsite.ddev.site`. It has no accounts either.

**2. A test project.**

```bash
mkdir map-tests && cd map-tests
npm init -y
npm install --save-dev webship-js @webship-js/leaflet-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, give the world its address, and give the
map steps a wait budget (`timeouts.step`, 10 seconds by default; tiles after a zoom can take a while):

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/leaflet-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://leafletsteps.ddev.site',
  // The test app has no accounts.
  users: {},
  // The wait lengths of webship-js's waitBudget, in ms; the map steps use step.
  timeouts: { lookup: 5000, step: 10000, page: 30000 },
  // Or a budget for the map steps alone, in seconds (WEBSHIP_LEAFLET_WAIT wins over it):
  // leaflet: { wait: 10 },
  // … webship-js's own parameters (screenshot …)
},
```

Browser console noise: none. The test app logs no error, so its suite runs with `javascript.mode` `'fail'`. This
repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/leaflet-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The capitals map
  Scenario: Open a popup and switch the background
    Given I am on "/"
    And the map should be shown
    When I open the popup of the marker "Paris"
    Then the popup should have the heading "Paris"
    And the popup should read "Capital of France, on the Seine."
    When I close the popup
    And I choose the "Dark" base layer
    Then the "Dark" base layer should be chosen
    And the map should be shown
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://leafletsteps.ddev.site npx cucumber-js
LAUNCH_URL=http://127.0.0.1:6171 npx cucumber-js                 # the app served without containers
LAUNCH_URL=https://leafletsite.ddev.site npx cucumber-js          # the Workspace's app
npx cucumber-js tests/features/zoom.feature                      # one feature
CUCUMBER_TAGS=@layers npx cucumber-js                            # one tag
```

The pack's features are written for its test app (its pages, places and layers). For your own site, write the same
steps with your markers, layers and places.

## Install

```bash
npm install --save-dev webship-js @webship-js/leaflet-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-leaflet`](https://github.com/webship/workspace-leaflet) plugin builds the test app and wires
this pack into its tests: see [its Install section](https://github.com/webship/workspace-leaflet#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails. `the map` is the only map of the page; `the "Overview" map` is the map with that name (its
`aria-label`, the text its `aria-labelledby` points to, its `title` or its `id`). Every step takes either.

### The map

| Step | What it checks or does |
| --- | --- |
| `Then the map should be shown` / `the "Overview" map should be shown` | On the page, with a size, tiles in view loaded, at rest |
| `Then the page should show 2 maps` | The visible maps of the page |
| `Then the credits of the map should read "Grid tiles drawn by the test app"` / `should not read …` | The attribution in its corner |
| `When I drag the map 200 pixels to the left` / `to the right` / `up` / `down` | The pointer drags it from its middle; waits until it is at rest |

### Zoom

| Step | What it checks or does |
| --- | --- |
| `When I zoom in on the map` / `zoom out …` / `zoom in on the map 2 times` | The zoom buttons; waits for the new level and its tiles |
| `When I double-click the map` | Zooms in one level on its middle |
| `Then the zoom level of the map should be 4` / `at least 4` / `at most 8` | The zoom level (needs the map object, see below) |
| `Then zooming in on the map should not be available` / `zooming out … should be available` | `aria-disabled` of the zoom button |

### Markers and tooltips

| Step | What it checks or does |
| --- | --- |
| `Then the map should have 6 markers` / `no markers` | Every marker on the map, in view or not |
| `Then the map view should show 1 marker` | The markers whose middle is inside the map |
| `Then the map should have the markers "London, Paris"` | Markers by name, in any order |
| `Then the map view should show the marker "Paris"` / `should not show …` | A marker in view, or out of view (or not on the map) |
| `When I click the marker "Paris"` / `… on the "Overview" map` | A marker in view |
| `When I point at the marker "Rome"` | The pointer over it |
| `Then the map should show the tooltip "Rome, a capital"` / `should not show …` | A tooltip shown |

A marker is found by its alternative text: the `alt` (or `title`) option of the marker, which the library puts on the
marker's image, with role button. A marker without one has no name a person or a step can use.

### Popups

| Step | What it checks or does |
| --- | --- |
| `When I open the popup of the marker "Paris"` | Clicks the marker, waits until the popup has faded in and the map has moved to show it |
| `Then the map should show a popup` / `no popup` | A popup open |
| `Then the popup should read "Capital of France"` / `should not read …` | Its text |
| `Then the popup should have the heading "Paris"` | Its first heading |
| `When I close the popup` | Its close button ("Close popup"), then it is gone |

### The layers control

| Step | What it checks or does |
| --- | --- |
| `When I choose the "Dark" base layer` | The pointer over the control, the radio button, the pointer away; waits for the new tiles |
| `When I turn on the "Mountain ranges" layer` / `turn off …` | The same with a layer's checkbox |
| `Then the "Light" base layer should be chosen` / `should not be chosen` | The radio button |
| `Then the "Capitals" layer should be on` / `off` | The checkbox |
| `Then the map should offer the base layers "Light, Dark"` / `the layers "Capitals, Rivers"` | The entries, in order |

### Shapes and the view

| Step | What it checks or does |
| --- | --- |
| `Then the map should have 2 shapes` / `no shapes` | Areas, lines and circles drawn (layers that are on) |
| `When I click the shape "Alps"` | A point the map draws the shape at, in view and not covered |
| `Then the map view should show the shape "Alps"` / `should not show …` | Its bounds and the view's overlap |
| `Then the map view should show the place 48.8566, 2.3522` / `should not show …` | Latitude, longitude in the view |
| `Then the map should be centred on 48.8566, 2.3522` (or `centered`) | Within 10 pixels of the middle of the map |

A shape is named by the `name`, `title` or `label` of its GeoJSON feature's properties.

## The map object

What a person sees is read from the page. Three things are not in the page: the zoom level, the coordinates of the
view, and the names of shapes. For those the steps reach the map object, the way the page's own code does:

- a global variable that holds it (`var map = L.map(…)` in a classic script), or
- the library loaded as a global script (`window.L`): the steps then press Shift on the map once, a real key press
  that does nothing on a map, and note which map handles it.

A page that bundles the library as a module and keeps the map to itself gives no way to it: the steps that need it
fail with a message that says so. Keep the map in a global variable in the test build (`window.map = map`).

## Rules of a suite

- **Name your maps and markers**: give a map an `aria-label` or an `aria-labelledby` (a person and a screen reader
  need it too), and each marker the `alt` or `title` option.
- **Serve your own tiles in CI.** A public tile server is slow, limited, and not yours to load in every run; a tile
  that does not load fails `the map should be shown`. Serve a small tile set (or drawn tiles, as the test app does)
  from the site under test.
- **Waits are the map's own**: a step that zooms, drags or switches a layer waits until the map is at rest; one that
  reads waits until what it expects is there, at most the wait budget (`leaflet.wait`, else `minWaitTime.page`).

## What a map does that a suite meets

- Markers stay in the page when they are out of view: "in view" is computed from where they are drawn.
- Opening a popup can move the map so the popup fits: the steps wait until it is at rest.
- The layers control opens under the pointer and hides its toggle button: a click on the toggle lands on the list.
  The steps point at the control, choose, and move the pointer away, as a person does.
- A popup and a tooltip fade in; a tooltip's full opacity is 0.9.
- A flight (`flyTo`) moves the map frame by frame for a second or more: the view steps wait until it is at rest.

## The test app

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the app in a DDEV
project of type `generic`, with no database container, the web container capped at 1 GB; or, with `SERVE=host`, on
this machine's Node.js:

1. the test app of [`site/`](site), with Leaflet pinned to one release (`LEAFLET_VERSION`, 1.9.4 by default): the page
   "Capitals of Europe" (six markers with popups and tooltips, the GeoJSON layers "Mountain ranges" and "Rivers", the
   base layers "Light" and "Dark", the buttons "Show Paris", "Show Rome" and "Show all capitals") and the page "Two maps"
   (an "Overview" map with one rectangle, and a "Paris sights" map with three markers, both in global variables);
2. served by [`site/serve.mjs`](site/serve.mjs) (Node.js only, no package) as a daemon of the web container on port
   6171 (the router sends the project's address to it). It draws each tile on request as SVG and keeps nothing.

The shapes are rough outlines drawn for the test app, not geography. The test app ships in the npm package too
(`site/`): the Webship Workspace's builder takes it from there.

Settings: `PROJECT_NAME`, `SITE_DIR`, `LEAFLET_VERSION`, `SERVE`, `PORT`, `MEMORY_LIMIT`, `START_LOCK`; `COUNTS_ONLY=1`
prints what the app holds.

## Not covered

- Leaflet 2.0 (in beta on 2026-12-21): its module build keeps no global object; the steps that read the page hold,
  the zoom level, view and shape steps need the map in a global variable.
- Shapes drawn on a canvas (`preferCanvas`): counted through the map object, not clickable by the steps.
- Plugins: marker clusters, drawing and editing tools, full screen, geocoder search, heat maps.
- Keyboard use of the map (arrow keys, + and −), box zoom, touch gestures, and the scroll wheel.
- Other map libraries.

## Licence

MIT, see [LICENSE](LICENSE). The test app is our own code under the same licence; Leaflet is BSD-2-Clause.

---

Logo: the Leaflet icon from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), filled with the brand colour the
set lists (#199900).
