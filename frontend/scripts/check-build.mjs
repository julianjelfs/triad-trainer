// I11: the built app can still be installed and opened offline. Run after
// `vite build`: the page links its manifest, a service worker is generated,
// and the bundle registers it.
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const fail = (why) => {
  console.error(`check-build: ${why}`);
  process.exit(1);
};

const html = readFileSync('dist/index.html', 'utf8');
if (!html.includes('rel="manifest"') || !html.includes('/manifest.webmanifest')) fail('index.html does not link the manifest');
if (!existsSync('dist/sw.js')) fail('no service worker was generated');
const bundle = readdirSync('dist/assets')
  .filter((f) => f.endsWith('.js'))
  .map((f) => readFileSync(`dist/assets/${f}`, 'utf8'))
  .join('\n');
if (!bundle.includes('serviceWorker') || !bundle.includes('sw.js')) fail('the bundle does not register the service worker');
console.log('check-build: manifest linked, service worker generated and registered');
