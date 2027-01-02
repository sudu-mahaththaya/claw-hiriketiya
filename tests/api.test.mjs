import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 18799;
const dataDir = mkdtempSync(path.join(tmpdir(), 'claw-test-'));
let server;
let cookie = '';

function url(p) { return `http://127.0.0.1:${PORT}${p}`; }

async function waitForHealth(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url('/api/health'));
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not start');
}

before(async () => {
  server = spawn('node', ['server/index.js'], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_DIR: dataDir,
      DB_PATH: path.join(dataDir, 'claw.sqlite'),
      STAFF_USERNAME: 'staff',
      STAFF_PASSWORD: 'testpass123',
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', (d) => process.stderr.write(d));
  await waitForHealth();
});

after(async () => {
  if (server) server.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 300));
  try { rmSync(dataDir, { recursive: true, force: true }); } catch {}
});

test('health endpoint returns ok', async () => {
  const res = await fetch(url('/api/health'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
});

test('security headers are present', async () => {
  const res = await fetch(url('/api/health'));
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.ok(res.headers.get('content-security-policy'));
});

test('staff login fails with wrong password', async () => {
  const res = await fetch(url('/api/staff/login'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'staff', password: 'wrong' }),
  });
  assert.equal(res.status, 401);
});

test('staff login succeeds with correct password and sets cookie', async () => {
  const res = await fetch(url('/api/staff/login'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'staff', password: 'testpass123' }),
  });
  assert.equal(res.status, 200);
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie && setCookie.includes('claw_staff'));
  cookie = setCookie.split(';')[0];
});

test('staff me requires authentication', async () => {
  const res = await fetch(url('/api/staff/me'));
  assert.equal(res.status, 401);
});

test('staff me works with cookie', async () => {
  const res = await fetch(url('/api/staff/me'), { headers: { cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.user.username, 'staff');
});

test('public home returns content and settings', async () => {
  const res = await fetch(url('/api/public/home'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.content);
  assert.ok(body.settings);
  assert.ok(Array.isArray(body.upcoming));
});

test('reservation requires name', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ date: '2027-01-01' }),
  });
  assert.equal(res.status, 400);
});

test('reservation with valid data succeeds', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Guest', date: '2027-01-01', kind: 'table', guests: '2' }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.ok(body.reservation && body.reservation.id);
});

test('reservation rejects invalid kind', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Guest', date: '2027-01-01', kind: 'hack' }),
  });
  assert.equal(res.status, 400);
});

test('track rejects unknown content type via 415', async () => {
  const res = await fetch(url('/api/track'), {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: 'x',
  });
  assert.equal(res.status, 415);
});

test('track accepts valid event', async () => {
  const res = await fetch(url('/api/track'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'map_click', placement: 'test' }),
  });
  assert.equal(res.status, 204);
});

test('built-in media cannot be deleted', async () => {
  const listRes = await fetch(url('/api/staff/media'), { headers: { cookie } });
  const list = await listRes.json();
  const builtIn = list.media.find((m) => m.builtIn);
  assert.ok(builtIn);
  const res = await fetch(url(`/api/staff/media/${builtIn.id}`), { method: 'DELETE', headers: { cookie } });
  assert.equal(res.status, 400);
});

test('reservations list requires auth', async () => {
  const res = await fetch(url('/api/staff/reservations'));
  assert.equal(res.status, 401);
});

test('reservations list works with auth', async () => {
  const res = await fetch(url('/api/staff/reservations'), { headers: { cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.reservations));
});

test('csv export requires auth', async () => {
  const res = await fetch(url('/api/staff/reservations/export.csv'));
  assert.equal(res.status, 401);
});

test('backup requires auth', async () => {
  const res = await fetch(url('/api/staff/backup'));
  assert.equal(res.status, 401);
});

test('restore rejects non-database file', async () => {
  const form = new FormData();
  form.append('file', new Blob(['not a db']), 'x.txt');
  const res = await fetch(url('/api/staff/restore'), {
    method: 'POST',
    headers: { cookie },
    body: form,
  });
  // multer accepts any file; handler validates -> 400
  assert.equal(res.status, 400);
});

test('login endpoint rejects non-json content type', async () => {
  const res = await fetch(url('/api/staff/login'), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'username=staff&password=testpass123',
  });
  assert.equal(res.status, 415);
});

test('invalid route id returns 400', async () => {
  const res = await fetch(url('/api/staff/media/not-a-number'), { method: 'DELETE', headers: { cookie } });
  assert.equal(res.status, 400);
});

test('cross-origin write is blocked', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
    body: JSON.stringify({ name: 'Test Guest', date: '2027-01-01' }),
  });
  assert.equal(res.status, 403);
});

test('reservation with invalid date is rejected', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Guest', date: '2027-13-40' }),
  });
  assert.equal(res.status, 400);
});

test('reservation rejects invalid phone number', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Guest', date: '2027-01-01', phone: 'abc' }),
  });
  assert.equal(res.status, 400);
});

test('reservation rejects invalid email address', async () => {
  const res = await fetch(url('/api/reservations'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Guest', date: '2027-01-01', email: 'not-an-email' }),
  });
  assert.equal(res.status, 400);
});

test('site content requires auth', async () => {
  const res = await fetch(url('/api/staff/site-content'));
  assert.equal(res.status, 401);
});

test('site content reads with auth', async () => {
  const res = await fetch(url('/api/staff/site-content'), { headers: { cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.content && body.content.experience);
});

test('site content rejects unsafe href', async () => {
  const res = await fetch(url('/api/staff/site-content'), {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ experience: { cards: [{ title: 'X', text: 'Y', href: 'javascript:alert(1)' }] } }),
  });
  assert.equal(res.status, 400);
});

test('site content saves nested content', async () => {
  const res = await fetch(url('/api/staff/site-content'), {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ experience: { eyebrow: '02 — Test', heading: 'Hello.\nWorld.', lead: 'Lead text here.', cards: [{ title: 'Card One', text: 'Card text.', href: '#reserve' }] } }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.content.experience.eyebrow, '02 — Test');
  assert.equal(body.content.experience.cards[0].href, '#reserve');
});

test('events creation requires auth', async () => {
  const res = await fetch(url('/api/staff/events'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ headline: 'Test Event', slug: 'test-event', date: '2027-02-01' }),
  });
  assert.equal(res.status, 401);
});

test('gallery requires auth', async () => {
  const res = await fetch(url('/api/staff/gallery'));
  assert.equal(res.status, 401);
});

test('media list requires auth', async () => {
  const res = await fetch(url('/api/staff/media'));
  assert.equal(res.status, 401);
});

test('analytics requires auth', async () => {
  const res = await fetch(url('/api/staff/analytics'));
  assert.equal(res.status, 401);
});

test('settings update requires auth', async () => {
  const res = await fetch(url('/api/staff/settings'), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ whatsapp_number: '94700000000' }),
  });
  assert.equal(res.status, 401);
});

test('activity endpoint works with auth', async () => {
  const res = await fetch(url('/api/staff/activity'), { headers: { cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.activity));
});

test('public ticket types require valid event id', async () => {
  const res = await fetch(url('/api/public/tickets/99999'));
  assert.equal(res.status, 404);
});

test('ticket purchase requires valid ticket type', async () => {
  const res = await fetch(url('/api/tickets/purchase'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ticketTypeId: 99999, quantity: 1, name: 'Test Buyer' }),
  });
  assert.equal(res.status, 404);
});

test('ticket purchase validates quantity', async () => {
  const res = await fetch(url('/api/tickets/purchase'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ticketTypeId: 1, quantity: -1, name: 'Test Buyer' }),
  });
  assert.equal(res.status, 400);
});

test('staff ticket types require auth', async () => {
  const res = await fetch(url('/api/staff/ticket-types'));
  assert.equal(res.status, 401);
});

test('staff tickets require auth', async () => {
  const res = await fetch(url('/api/staff/tickets'));
  assert.equal(res.status, 401);
});

test('ticket check-in requires auth', async () => {
  const res = await fetch(url('/api/staff/tickets/check-in'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ qrCode: 'fake-qr' }),
  });
  assert.equal(res.status, 401);
});

test('csv export content type is csv', async () => {
  const res = await fetch(url('/api/staff/reservations/export.csv'), { headers: { cookie } });
  assert.equal(res.status, 200);
  assert.ok(String(res.headers.get('content-type') || '').includes('text/csv'));
});
