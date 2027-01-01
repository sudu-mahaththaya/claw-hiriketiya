#!/usr/bin/env node
/* Build the read-only GitHub Pages demo.
   - uses base /claw-hiriketiya/ (project Pages URL)
   - snapshots public event data from the local API into demo-data.json
   - rewrites /images/... paths to the project base
   - writes 404.html for direct SPA routes and .nojekyll for Pages
*/
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TARGET = process.env.DEPLOY_TARGET === 'infinityfree' ? 'infinityfree' : 'github';
const OUT_DIR = process.env.STATIC_OUT || (TARGET === 'infinityfree' ? 'dist-infinityfree' : 'dist-pages');
const OUT = path.join(ROOT, OUT_DIR);
const BASE = process.env.STATIC_BASE || (TARGET === 'infinityfree' ? '/' : '/claw-hiriketiya/');
const API = process.env.DEMO_API || 'http://127.0.0.1:8787';
const PAGES_URL = process.env.STATIC_URL || (TARGET === 'infinityfree' ? 'https://theclaw.rf.gd/' : 'https://sudu-mahaththaya.github.io/claw-hiriketiya/');

function mapImagePaths(value) {
  if (typeof value === 'string') {
    return value.startsWith('/images/') ? `${BASE}${value.slice(1)}` : value;
  }
  if (Array.isArray(value)) return value.map(mapImagePaths);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapImagePaths(v)]));
  }
  return value;
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

const eventsList = await getJson(`${API}/api/public/events`);
const allEvents = [...eventsList.upcoming, ...eventsList.archive];
const bySlug = {};
for (const event of allEvents) {
  bySlug[event.slug] = await getJson(`${API}/api/public/events/${encodeURIComponent(event.slug)}`);
}
const snapshot = mapImagePaths({ events: eventsList, bySlug });
fs.mkdirSync(ROOT, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true });
const snapshotPath = path.join(ROOT, 'public', 'demo-data.json');
fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));
console.log(`Snapshot: ${allEvents.length} events`);

try {
  execSync('npm run build', {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_BASE: BASE,
      VITE_STATIC_DEMO: '1',
      VITE_OUT_DIR: OUT_DIR,
    },
  });
} finally {
  fs.rmSync(snapshotPath, { force: true });
}

/* Rewrite hard-coded /images/ URLs without touching paths that already carry the base. */
let rewritten = 0;
if (BASE !== '/') {
  const prefix = BASE.slice(0, -1);
  const imagePattern = new RegExp(`(?<!${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})/images/`, 'g');
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(file);
      } else if (/\.(html|js|css)$/.test(entry.name)) {
        const before = fs.readFileSync(file, 'utf8');
        const after = before.replace(imagePattern, `${BASE}images/`);
        if (after !== before) {
          fs.writeFileSync(file, after);
          rewritten += 1;
        }
      }
    }
  };
  walk(OUT);
}

/* Add social preview tags for the public demo URL. */
for (const name of ['index.html', '404.html']) {
  const file = path.join(OUT, name);
  if (!fs.existsSync(path.join(OUT, 'index.html'))) throw new Error('Build did not create index.html');
  let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
  if (!html.includes('og:image')) {
    html = html.replace('</head>', `    <link rel="canonical" href="${PAGES_URL}" />\n    <meta property="og:title" content="CLAW Hiriketiya — Restaurant · Lounge · Club" />\n    <meta property="og:description" content="Restaurant, lounge and club in Hiriketiya, Sri Lanka. Next night, tickets, VIP tables, gallery and table requests." />\n    <meta property="og:image" content="${PAGES_URL}images/club-og.jpg" />\n    <meta property="og:type" content="website" />\n    <meta property="og:url" content="${PAGES_URL}" />\n    <meta name="twitter:card" content="summary_large_image" />\n  </head>`);
  }
  fs.writeFileSync(file, html);
}
fs.copyFileSync(path.join(OUT, 'index.html'), path.join(OUT, '404.html'));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
if (process.env.STATIC_HTACCESS === '1') {
  fs.writeFileSync(
    path.join(OUT, '.htaccess'),
    'Options -MultiViews\nRewriteEngine On\nRewriteBase /\nRewriteCond %{REQUEST_FILENAME} !-f\nRewriteCond %{REQUEST_FILENAME} !-d\nRewriteRule ^ index.html [L]\n',
  );
}
console.log(`Pages build ready: ${OUT} (${rewritten} files rebased)`);
