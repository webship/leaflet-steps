// The capitals map. The map lives in this function only (no global variable): the steps find it from the page.
(function () {
  'use strict';

  var credit = 'Grid tiles drawn by the test app';
  var light = L.tileLayer('/tiles/light/{z}/{x}/{y}.svg', { minZoom: 3, maxZoom: 10, attribution: credit });
  var dark = L.tileLayer('/tiles/dark/{z}/{x}/{y}.svg', { minZoom: 3, maxZoom: 10, attribution: credit });

  var map = L.map('capitals-map', { center: [47.5, 7], zoom: 4, minZoom: 3, maxZoom: 10, layers: [light] });

  var capitals = [
    { name: 'London', at: [51.5074, -0.1278], text: 'Capital of the United Kingdom, on the Thames.' },
    { name: 'Paris', at: [48.8566, 2.3522], text: 'Capital of France, on the Seine.' },
    { name: 'Berlin', at: [52.52, 13.405], text: 'Capital of Germany, on the Spree.' },
    { name: 'Madrid', at: [40.4168, -3.7038], text: 'Capital of Spain, on the Manzanares.' },
    { name: 'Rome', at: [41.9028, 12.4964], text: 'Capital of Italy, on the Tiber.' },
    { name: 'Vienna', at: [48.2082, 16.3738], text: 'Capital of Austria, on the Danube.' }
  ];
  var byName = {};
  var markers = capitals.map(function (capital) {
    byName[capital.name] = capital;
    return L.marker(capital.at, { title: capital.name, alt: capital.name })
      .bindPopup('<h3>' + capital.name + '</h3><p>' + capital.text + '</p>')
      .bindTooltip(capital.name + ', a capital');
  });
  var capitalsLayer = L.featureGroup(markers).addTo(map);

  function shapes(file) {
    var layer = L.geoJSON(null, {
      style: function (feature) { return { color: feature.properties.colour, weight: 3, fillOpacity: 0.25 }; },
      onEachFeature: function (feature, shape) {
        shape.bindPopup('<h3>' + feature.properties.name + '</h3><p>' + feature.properties.description + '</p>');
      }
    });
    fetch(file).then(function (answer) { return answer.json(); }).then(function (data) { layer.addData(data); });
    return layer;
  }
  var mountains = shapes('/data/mountain-ranges.geojson');
  var rivers = shapes('/data/rivers.geojson').addTo(map);
  // A background picture of the relief, drawn as an image overlay: it has a style and bounds, but it is not a shape.
  L.imageOverlay('/data/relief.svg', [[43.5, 0], [52, 18]], { opacity: 0.6, interactive: false, alt: 'Relief' }).addTo(map);

  L.control.layers({ Light: light, Dark: dark }, { Capitals: capitalsLayer, 'Mountain ranges': mountains, Rivers: rivers }).addTo(map);
  L.control.scale().addTo(map);

  document.querySelectorAll('[data-place]').forEach(function (button) {
    button.addEventListener('click', function () {
      var place = button.getAttribute('data-place');
      if (place === 'all') map.flyToBounds(capitalsLayer.getBounds(), { padding: [30, 30] });
      else map.flyTo(byName[place].at, 8);
    });
  });
}());
