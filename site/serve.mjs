// Serves the test app with node:http only: no package of its own, no outside request.
//
//   /                        the pages of public/
//   /vendor/leaflet/...      the map library, from node_modules/leaflet/dist (npm install puts it there)
//   /tiles/<style>/<z>/<x>/<y>.svg
//                            map tiles drawn here, on request: a plain background with the lines of latitude
//                            and longitude and their degrees. Styles: light, dark. No tile server, no
//                            map data of anybody else's, nothing fetched from the network.
//   /api/health              {"ok":true}
//
// A path that is no file answers 404. PORT (6171) and HOST (0.0.0.0) change where it listens; ROOT the folder
// of the app (this folder by default).
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.ROOT || dirname(fileURLToPath(import.meta.url)));
const pub = join(root, 'public');
const vendor = join(root, 'node_modules', 'leaflet', 'dist');
const port = Number(process.env.PORT || 6171);
const host = process.env.HOST || '0.0.0.0';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const STYLES = {
  light: { background: '#f4f1ea', minor: '#e4ddcf', major: '#c8bda6', text: '#7d7260' },
  dark: { background: '#1d2430', minor: '#28323f', major: '#3e4b5c', text: '#8796a8' },
};

/** The step between two lines of the grid, in degrees, at a zoom level. */
function gridStep(z) {
  if (z <= 2) return 30;
  if (z <= 4) return 10;
  if (z === 5) return 5;
  if (z <= 7) return 1;
  if (z <= 9) return 0.5;
  return 0.1;
}

const lonToX = (lon, z) => ((lon + 180) / 360) * 256 * 2 ** z;
const latToY = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 256 * 2 ** z;
};
const xToLon = (x, z) => (x / (256 * 2 ** z)) * 360 - 180;
const yToLat = (y, z) => {
  const n = Math.PI - (2 * Math.PI * y) / (256 * 2 ** z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};
const degrees = (value, positive, negative) => {
  const text = Math.abs(value).toFixed(Math.abs(value) % 1 ? 1 : 0);
  return value === 0 ? '0°' : `${text}°${value > 0 ? positive : negative}`;
};

/** One tile: the background, the lines of latitude and longitude that cross it, their degrees, and its address. */
function tile(style, z, x, y) {
  const colours = STYLES[style];
  const step = gridStep(z);
  const left = x * 256;
  const top = y * 256;
  const lines = [];
  const labels = [];
  const west = xToLon(left, z);
  const east = xToLon(left + 256, z);
  for (let lon = Math.ceil(west / step) * step; lon <= east; lon += step) {
    const px = (lonToX(lon, z) - left).toFixed(1);
    const major = Math.abs(lon / (step * 5) - Math.round(lon / (step * 5))) < 1e-9;
    lines.push(`<line x1="${px}" y1="0" x2="${px}" y2="256" stroke="${major ? colours.major : colours.minor}" stroke-width="${major ? 1.5 : 1}"/>`);
    labels.push(`<text x="${(Number(px) + 3).toFixed(1)}" y="250">${degrees(Number(lon.toFixed(4)), 'E', 'W')}</text>`);
  }
  const north = yToLat(top, z);
  const south = yToLat(top + 256, z);
  for (let lat = Math.ceil(south / step) * step; lat <= north; lat += step) {
    const py = (latToY(lat, z) - top).toFixed(1);
    const major = Math.abs(lat / (step * 5) - Math.round(lat / (step * 5))) < 1e-9;
    lines.push(`<line x1="0" y1="${py}" x2="256" y2="${py}" stroke="${major ? colours.major : colours.minor}" stroke-width="${major ? 1.5 : 1}"/>`);
    labels.push(`<text x="3" y="${(Number(py) - 3).toFixed(1)}">${degrees(Number(lat.toFixed(4)), 'N', 'S')}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">`
    + `<rect width="256" height="256" fill="${colours.background}"/>${lines.join('')}`
    + `<g font-family="sans-serif" font-size="10" fill="${colours.text}">${labels.join('')}</g></svg>`;
}

function send(res, status, type, body) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-cache' }).end(body);
}

createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (url.pathname === '/api/health') return send(res, 200, types['.json'], JSON.stringify({ ok: true }));
  const tileMatch = url.pathname.match(/^\/tiles\/(light|dark)\/(\d{1,2})\/(\d+)\/(\d+)\.svg$/);
  if (tileMatch) {
    const [, style, z, x, y] = tileMatch.map((part, i) => (i > 1 ? Number(part) : part));
    if (z > 18 || x >= 2 ** z || y >= 2 ** z) return send(res, 404, 'text/plain', 'No such tile.');
    return send(res, 200, types['.svg'], tile(style, z, x, y));
  }
  let base = pub;
  let rest = url.pathname;
  if (rest.startsWith('/vendor/leaflet/')) {
    base = vendor;
    rest = rest.slice('/vendor/leaflet'.length);
  }
  let path = normalize(join(base, decodeURIComponent(rest)));
  if (!path.startsWith(base)) return send(res, 403, 'text/plain', 'Forbidden');
  try {
    if (statSync(path).isDirectory()) path = join(path, 'index.html');
    statSync(path);
  } catch {
    return send(res, 404, 'text/html; charset=utf-8', '<!DOCTYPE html><title>Not found</title><h1>Not found</h1>');
  }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  createReadStream(path).pipe(res);
  return undefined;
}).listen(port, host, () => console.log(`Serving ${pub} on http://${host}:${port}`));
