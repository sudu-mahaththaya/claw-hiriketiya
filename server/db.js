import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { dateParts, formatColomboTime } from './time.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

/* Load .env from the project root when it exists (Node 20.12+ built-in). */
try {
  process.loadEnvFile(path.join(rootDir, '.env'));
} catch (error) {
  if (error?.code !== 'ENOENT') console.warn('[claw] Could not load .env:', error?.message || error);
}

export const DEFAULT_SETTINGS = {
  whatsapp_number: '94706633633',
  email: 'clawhiriketiya@gmail.com',
  map_url: 'https://www.google.com/maps/search/?api=1&query=CLAW+Hiriketiya',
  location_label: '219 Hiriketiya Rd, Dikwella, Sri Lanka',
  facebook_followers: '11K',
};

export const ENTRY_RULES_SEED = [
  'Live MyTickets QR only - no screenshots or forwarded QR.',
  'Physical NIC or passport required.',
  'Tickets are non-refundable, entry only.',
  'Under 5 prohibited.',
  'Ages 5 to 17 dining hours only with a guardian.',
  'Nightclub age rules apply.',
  'Sound and strobe lighting advisory.',
  'Please check your ticket or WhatsApp to confirm.',
];

const ID_RULE_SEED =
  'Physical NIC or passport required, plus your live MyTickets QR. Screenshots are not accepted.';
const AGE_RULE_SEED =
  'Under 5 prohibited. Ages 5 to 17 dining hours only with a guardian. Nightclub age rules apply.';

/** scrypt password hash stored as "saltHex:hashHex". */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  try {
    const [saltHex, hashHex] = String(stored).split(':');
    if (!saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS staff_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT 'image/webp',
  kind TEXT NOT NULL DEFAULT 'image',
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL DEFAULT 0,
  poster TEXT NOT NULL DEFAULT '',
  storage TEXT NOT NULL DEFAULT 'upload',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS artists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  flyer TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  instagram TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  headline TEXT NOT NULL,
  announcement TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  hero_image TEXT NOT NULL DEFAULT '',
  ticket_url TEXT NOT NULL DEFAULT '',
  ticket_note TEXT NOT NULL DEFAULT '',
  ticket_status TEXT NOT NULL DEFAULT 'on_sale',
  door_note TEXT NOT NULL DEFAULT '',
  id_rule TEXT NOT NULL DEFAULT '',
  age_rule TEXT NOT NULL DEFAULT '',
  entry_rules TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS event_artists (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  artist_id INTEGER NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  set_time TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, artist_id)
);
CREATE TABLE IF NOT EXISTS event_faqs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS archive_flyers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  src TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS gallery_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  src TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS site_content (
  section TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'table',
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL,
  time TEXT NOT NULL DEFAULT '',
  guests TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS staff_activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES staff_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  placement TEXT NOT NULL DEFAULT '',
  event_id INTEGER,
  path TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT 'desktop',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_starts ON events(starts_at);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_type ON analytics_events(type);
CREATE INDEX IF NOT EXISTS idx_reservations_created ON reservations(created_at);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
CREATE INDEX IF NOT EXISTS idx_staff_activity_created ON staff_activity(created_at);

CREATE TABLE IF NOT EXISTS ticket_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price REAL NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 0,
  sold INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_type_id INTEGER NOT NULL REFERENCES ticket_types(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  buyer_name TEXT NOT NULL DEFAULT '',
  buyer_email TEXT NOT NULL DEFAULT '',
  buyer_phone TEXT NOT NULL DEFAULT '',
  qr_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'valid',
  checked_in_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ticket_types_event ON ticket_types(event_id);
CREATE INDEX IF NOT EXISTS idx_tickets_event ON tickets(event_id);
CREATE INDEX IF NOT EXISTS idx_tickets_qr ON tickets(qr_code);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
`;


const SEED_MEDIA = [
  ['hero-pavilion.webp', 'Pavilion artwork — 01 January 2027'],
  ['dj-shey.webp', 'DJ SHEY flyer'],
  ['ze-silva.webp', 'ZE SILVA flyer'],
  ['archive-nye-pavilion.webp', 'NYE 2026 pavilion flyer'],
  ['archive-nye-portrait.webp', 'NYE 2026 portrait flyer'],
  ['red-texture.webp', 'Red texture'],
  ['claw-logo.webp', 'CLAW logo'],
  ['club-wave.webp', 'The wave — CLAW golden facade'],
  ['club-climb.webp', 'The climb — spiral stairs and sign'],
  ['club-kraken-door.webp', 'The Kraken door'],
  ['club-woven.webp', 'Woven by hand'],
  ['club-ring-lounge.webp', 'The ring — lounge bar'],
  ['club-cocktail.webp', 'First round'],
  ['club-red-lounge.webp', 'Red lounge, star-lit ceiling'],
  ['club-dance-floor.webp', 'The dance floor'],
  ['club-lights-up.webp', 'Lights up'],
  ['club-after-dark.webp', 'Hiriketiya after dark'],
  ['club-day-beach.webp', 'Hiriketiya by day'],
  ['club-night-floor.webp', 'CLAW after dark'],
  ['club-behind-decks.webp', 'Behind the decks'],
  ['club-room-moving.webp', 'The room in motion'],
  ['club-hero-poster.webp', 'Hero video poster'],
];

/* Default Club gallery shown until staff change it in Staff -> Gallery. */
const GALLERY_SEED = [
  ['/images/club-wave.webp', 'The wave — CLAW’s golden facade', 'CLAW’s golden wave-shaped facade at night'],
  ['/images/club-climb.webp', 'The climb — follow the sign', 'Spiral staircase with the CLAW sign'],
  ['/images/club-kraken-door.webp', 'The Kraken door', 'The Kraken door at CLAW Hiriketiya'],
  ['/images/club-woven.webp', 'Woven by hand', 'Woven lamps and detail inside CLAW'],
  ['/images/club-ring-lounge.webp', 'The ring — lounge bar', 'The ring bar in the lounge'],
  ['/images/club-cocktail.webp', 'First round', 'A cocktail at the CLAW bar'],
  ['/images/club-red-lounge.webp', 'Red lounge, star-lit ceiling', 'Red lounge under a star-lit ceiling'],
  ['/images/club-dance-floor.webp', 'The dance floor', 'The CLAW dance floor with light beams'],
  ['/images/club-lights-up.webp', 'Lights up', 'Lights and beams over the club floor'],
  ['/images/club-after-dark.webp', 'Hiriketiya after dark', 'CLAW Hiriketiya after dark'],
];

function seedFaqs({ weekday, longDate, doorsLabel, endLabel, headline, shortDate }) {
  return [
    ['When is it?', `${weekday} ${longDate}, ${doorsLabel} to ${endLabel}.`],
    ['Where is CLAW?', 'Hiriketiya, Sri Lanka. Message us on WhatsApp to confirm the entrance.'],
    ['How do I get tickets?', 'Book on MyTickets.lk using any Tickets button on this page.'],
    ['What is the price?', 'Prices and availability are shown on MyTickets.lk.'],
    ['What are the set times?', `Set times TBA. ${headline} all night, ${doorsLabel} to ${endLabel}.`],
    ['How do I book a VIP table?', 'Use the VIP section above or WhatsApp +94 70 663 3633.'],
    ['What ID do I need?', ID_RULE_SEED],
    ['Is there a dress code?', 'Not published here - please check your ticket or ask on WhatsApp.'],
    ['How do I contact CLAW?', `WhatsApp +94 70 663 3633 or clawhiriketiya@gmail.com.`],
  ];
}

/** Fresh FAQ template for a new night, with the date and headline already filled in. */
export function buildDefaultFaqs(startsAt, endsAt, headline) {
  const dates = dateParts(startsAt);
  return seedFaqs({
    weekday: dates.weekday,
    longDate: dates.longDate,
    shortDate: dates.shortDate,
    doorsLabel: formatColomboTime(startsAt),
    endLabel: formatColomboTime(endsAt),
    headline,
  });
}

export async function openDatabase() {
  const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(rootDir, 'data');
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const dbPath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(dataDir, 'claw.sqlite');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  // Migrate older databases to the new media columns.
  for (const stmt of [
    "ALTER TABLE media ADD COLUMN kind TEXT NOT NULL DEFAULT 'image'",
    "ALTER TABLE media ADD COLUMN poster TEXT NOT NULL DEFAULT ''",
  ]) {
    try { db.exec(stmt); } catch { /* column already exists */ }
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  }

  const now = new Date().toISOString();
  if (db.prepare('SELECT COUNT(*) AS n FROM staff_users').get().n === 0) {
    const username = process.env.STAFF_USERNAME || 'staff';
    const password = process.env.STAFF_PASSWORD || 'claw-staff-2027';
    db.prepare('INSERT INTO staff_users (username, password_hash, created_at) VALUES (?, ?, ?)').run(
      username,
      hashPassword(password),
      now,
    );
    if (!process.env.STAFF_PASSWORD) {
      console.warn(
        '[claw] Staff login uses the development default (staff / claw-staff-2027). Set STAFF_USERNAME and STAFF_PASSWORD before launch.',
      );
    }
  }

  await seedOnce(db);
  await registerSeedMedia(db);
  seedGallery(db);

  return { db, dataDir, uploadsDir, rootDir };
}

async function seedOnce(db) {
  const seeded = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
  if (seeded) return;
  const now = new Date().toISOString();

  // Built-in artwork is registered in the media library once.
  if (db.prepare('SELECT COUNT(*) AS n FROM media').get().n === 0) {
    const insertMedia = db.prepare(
      'INSERT INTO media (filename, original_name, mime, width, height, bytes, storage, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    );
    for (const [filename, originalName] of SEED_MEDIA) {
      const file = path.join(rootDir, 'public', 'images', filename);
      if (!fs.existsSync(file)) continue;
      let width = 0;
      let height = 0;
      try {
        const meta = await sharp(file).metadata();
        width = meta.width || 0;
        height = meta.height || 0;
      } catch {
        /* dimensions are optional */
      }
      insertMedia.run(filename, originalName, 'image/webp', width, height, fs.statSync(file).size, 'seed', now);
    }
  }

  if (db.prepare('SELECT COUNT(*) AS n FROM events').get().n > 0) {
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', ?)").run(now);
    return;
  }

  const insertEvent = db.prepare(`
    INSERT INTO events
      (slug, headline, announcement, starts_at, ends_at, hero_image, ticket_url, ticket_note, ticket_status,
       door_note, id_rule, age_rule, entry_rules, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const eventIdBySlug = (slug) => Number(db.prepare('SELECT id FROM events WHERE slug = ?').get(slug).id);

  const seedEvent = (event, faqs, lineup = [], archiveFlyers = []) => {
    const info = insertEvent.run(
      event.slug,
      event.headline,
      event.announcement,
      event.startsAt,
      event.endsAt,
      event.heroImage,
      event.ticketUrl,
      event.ticketNote,
      event.ticketStatus,
      'Physical NIC or passport required.',
      ID_RULE_SEED,
      AGE_RULE_SEED,
      JSON.stringify(ENTRY_RULES_SEED),
      now,
      now,
    );
    const eventId = Number(info.lastInsertRowid);
    const insertFaq = db.prepare('INSERT INTO event_faqs (event_id, question, answer, sort_order) VALUES (?, ?, ?, ?)');
    faqs.forEach(([question, answer], i) => insertFaq.run(eventId, question, answer, i));
    const insertLineup = db.prepare(
      'INSERT INTO event_artists (event_id, artist_id, set_time, sort_order) VALUES (?, ?, ?, ?)',
    );
    lineup.forEach(([artistId, setTime], i) => insertLineup.run(eventId, artistId, setTime, i));
    const insertFlyer = db.prepare(
      'INSERT INTO archive_flyers (event_id, src, caption, sort_order) VALUES (?, ?, ?, ?)',
    );
    archiveFlyers.forEach(([src, caption], i) => insertFlyer.run(eventId, src, caption, i));
    return eventId;
  };

  // Main launch night: 01 January 2027, 9PM to 6AM, Sri Lanka time.
  const main = {
    slug: '2027-01-01',
    headline: 'DJ SHEY x ZE SILVA',
    announcement: 'First night of the year.',
    startsAt: '2027-01-01T15:30:00.000Z',
    endsAt: '2027-01-02T00:30:00.000Z',
    heroImage: '/images/hero-pavilion.webp',
    ticketUrl: 'https://mytickets.lk/events/claw-nightclub-hiriketiya',
    ticketNote: 'Prices and availability are shown on MyTickets.lk',
    ticketStatus: 'on_sale',
  };
  seedEvent(
    main,
    seedFaqs({
      weekday: 'Friday',
      longDate: '01 January 2027',
      shortDate: '01 Jan 2027',
      doorsLabel: '9PM',
      endLabel: '6AM',
      headline: main.headline,
    }),
  );

  // The NYE 2026 flyers stay on file as the first archived night.
  const nye = {
    slug: '2026-12-31-nye',
    headline: 'NYE 2026',
    announcement: 'Kept on file.',
    startsAt: '2026-12-31T15:30:00.000Z',
    endsAt: '2027-01-01T00:30:00.000Z',
    heroImage: '/images/archive-nye-pavilion.webp',
    ticketUrl: '',
    ticketNote: 'Tickets for this night are closed.',
    ticketStatus: 'on_sale',
  };
  seedEvent(
    nye,
    seedFaqs({
      weekday: 'Thursday',
      longDate: '31 December 2026',
      shortDate: '31 Dec 2026',
      doorsLabel: '9PM',
      endLabel: '6AM',
      headline: nye.headline,
    }),
    [],
    [['/images/archive-nye-portrait.webp', 'ARCHIVED - NYE 2026']],
  );

  const insertArtist = db.prepare(
    'INSERT INTO artists (name, flyer, bio, instagram, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const sheyId = Number(insertArtist.run('DJ SHEY', '/images/dj-shey.webp', '', '', now, now).lastInsertRowid);
  const zeId = Number(insertArtist.run('ZE SILVA', '/images/ze-silva.webp', '', '', now, now).lastInsertRowid);
  const lineup = db.prepare('INSERT INTO event_artists (event_id, artist_id, set_time, sort_order) VALUES (?, ?, ?, ?)');
  const mainId = eventIdBySlug(main.slug);
  lineup.run(mainId, sheyId, '', 0);
  lineup.run(mainId, zeId, '', 1);

  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', ?)").run(now);
}


/* Register any built-in artwork that is not yet in the media library. Safe on every start. */
async function registerSeedMedia(db) {
  const exists = db.prepare("SELECT 1 FROM media WHERE filename = ? AND storage = 'seed'");
  const insert = db.prepare(
    'INSERT INTO media (filename, original_name, mime, width, height, bytes, storage, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const now = new Date().toISOString();
  for (const [filename, originalName] of SEED_MEDIA) {
    if (exists.get(filename)) continue;
    const file = path.join(rootDir, 'public', 'images', filename);
    if (!fs.existsSync(file)) continue;
    let width = 0;
    let height = 0;
    try {
      const meta = await sharp(file).metadata();
      width = meta.width || 0;
      height = meta.height || 0;
    } catch {
      /* dimensions are optional */
    }
    insert.run(filename, originalName, 'image/webp', width, height, fs.statSync(file).size, 'seed', now);
  }
}

/* Seed the Club gallery once. If staff later remove every item, the empty list stays empty. */
function seedGallery(db) {
  const seeded = db.prepare("SELECT value FROM meta WHERE key = 'gallery_seeded'").get();
  if (seeded) return;
  const now = new Date().toISOString();
  if (db.prepare('SELECT COUNT(*) AS n FROM gallery_items').get().n === 0) {
    const insert = db.prepare(
      'INSERT INTO gallery_items (src, caption, alt, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    GALLERY_SEED.forEach(([src, caption, alt], i) => insert.run(src, caption, alt, i, now, now));
  }
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('gallery_seeded', ?)").run(now);
}
