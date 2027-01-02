import express from 'express';
import compression from 'compression';
import LRU from 'lru-cache';
import { DatabaseSync } from 'node:sqlite';
import multer from 'multer';
import sharp from 'sharp';
import nodemailer from 'nodemailer';
import Stripe from 'stripe';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import {
  openDatabase,
  verifyPassword,
  hashPassword,
  DEFAULT_SETTINGS,
  ENTRY_RULES_SEED,
  buildDefaultFaqs,
} from './db.js';
import {
  dateKey,
  dateParts,
  eventTimesFromLocal,
  formatColomboTime,
  slugify,
  timeKey,
} from './time.js';

const { db, dataDir, uploadsDir, rootDir } = await openDatabase();

const DEFAULT_SITE_CONTENT = {
  experience: {
    eyebrow: '02 — Experience',
    heading: 'One address.\nThree ways to night.',
    lead:
      'CLAW is a restaurant, a lounge and a club under a single sculpted roof. Start where you like — most nights, you’ll end up on the floor.',
    cards: [
      {
        img: '/images/club-cocktail.webp',
        alt: 'A red cocktail under the lights at CLAW',
        num: 'I · RESTAURANT',
        title: 'Restaurant',
        text: 'The night begins at the table. Settle in, eat well and let the music from upstairs pull you on.',
        cta: 'Request a table',
        href: '#reserve',
      },
      {
        img: '/images/club-red-lounge.webp',
        alt: "CLAW's red lounge with fairy lights and a neon ring",
        num: 'II · LOUNGE',
        title: 'Lounge',
        text: 'A room washed in red, under a ceiling of stars. Drinks, conversation and a view of the floor as it fills.',
        cta: 'Request the lounge',
        href: '#reserve',
      },
      {
        img: '/images/club-night-floor.webp',
        alt: "CLAW's club floor with beams, mirror balls and a neon arch",
        num: 'III · CLUB',
        title: 'Club',
        text: 'Beams, mirror balls and a sound system that carries the rhythm of the ocean. This is where Hiriketiya dances.',
        cta: 'Tickets & VIP',
        href: '#tickets',
      },
    ],
  },
  tickets: {
    eyebrow: '03 — Tickets & VIP',
    heading: 'Tickets for the night.\nA table for the whole evening.',
    lead:
      'Tickets are sold through our official ticketing partner today. Direct ticketing on CLAW is being prepared — until it arrives, every ticket link on this page takes you to the official listing.',
    phaseOneTitle: 'Tickets via mytickets.lk',
    phaseOneText: 'Tickets for CLAW nights are sold through our official ticketing partner',
    phaseTwoTitle: 'Ticketing on CLAW',
    phaseTwoText:
      'Direct ticketing with instant confirmation — the next step for CLAW. When it opens, tickets will be bought right here.',
    vipEyebrow: 'VIP — VIP tables',
    vipHeading: "Tell us the night. We’ll reply with options.",
    vipTiers: [
      { title: 'VIP table on the floor', text: 'A table in the middle of the room, steps from the dance floor.' },
      { title: 'Lounge table', text: 'The red lounge and its ceiling of stars — drinks with a view of the floor.' },
      { title: 'Dinner in the restaurant', text: 'Start the evening at a table before the music takes over.' },
    ],
    vipNote:
      'Options and availability are confirmed by our team on WhatsApp. No prices are listed here because they depend on the night.',
  },
  visit: {
    eyebrow: '06 — Reservations',
    heading: 'Request your night.',
    lead:
      "Tell us when you’re coming and where you’d like to be — the restaurant, the lounge or a table on the club floor. Your request opens in WhatsApp with everything filled in.",
    hoursText: 'Vary by event. Event times are shown on each flyer — for any other night, ask on WhatsApp.',
  },
  faq: [
    {
      q: 'Where exactly is CLAW?',
      a: 'CLAW is in Hiriketiya, on Sri Lanka’s south coast. The entrance is up the spiral staircase beneath the CLAW sign, inside the gold-lit wave-shaped building. Use the map link in the contact list.',
    },
    {
      q: 'How do I buy tickets?',
      a: 'Tickets for CLAW’s ticketed events are sold through our official ticketing partner, mytickets.lk. That page has the latest line-ups and door times.',
    },
    {
      q: 'Can I reserve a table?',
      a: 'You can send a reservation request or message us on WhatsApp with your date and group size. It is a request, not a confirmed booking — the team confirms by WhatsApp reply.',
    },
    {
      q: 'What time do you open?',
      a: 'Hours vary by event. The times for each event are printed on its flyer — for any other night, ask on WhatsApp.',
    },
    {
      q: 'How much are VIP tables?',
      a: 'Options depend on the night, so we quote each enquiry individually. Send a VIP enquiry on WhatsApp and the team will reply with what is available.',
    },
    {
      q: 'Do you host private celebrations?',
      a: 'For birthdays, group nights and other celebrations, send us the date, the occasion and your group size on WhatsApp and the team will let you know what is possible.',
    },
  ],
};

function seedSiteContent() {
  const now = new Date().toISOString();
  const insert = db.prepare('INSERT OR IGNORE INTO site_content (section, value, updated_at) VALUES (?, ?, ?)');
  for (const [section, value] of Object.entries(DEFAULT_SITE_CONTENT)) {
    insert.run(section, JSON.stringify(value), now);
  }
}
seedSiteContent();

function getSiteContent() {
  const rows = db.prepare('SELECT section, value FROM site_content').all();
  const result = structuredClone(DEFAULT_SITE_CONTENT);
  for (const row of rows) {
    if (!(row.section in result)) continue;
    try {
      const parsed = JSON.parse(row.value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) result[row.section] = { ...result[row.section], ...parsed };
      else if (Array.isArray(parsed) && row.section === 'faq') result[row.section] = parsed;
    } catch {
      /* keep the default section */
    }
  }
  return result;
}


function readSiteContentInput(body) {
  const raw = body && typeof body === 'object' ? body : {};
  const input = { ...raw };
  // Accept the nested content shape used by the staff editor as well as flat keys.
  if (raw.experience && typeof raw.experience === 'object') {
    const e = raw.experience;
    if (e.eyebrow !== undefined) { input.experienceEyebrow = e.eyebrow; input.eyebrow = e.eyebrow; }
    if (e.heading !== undefined) { input.experienceHeading = e.heading; input.heading = e.heading; }
    if (e.lead !== undefined) { input.experienceLead = e.lead; input.lead = e.lead; }
    if (e.cards !== undefined) { input.experienceCards = e.cards; input.cards = e.cards; }
  }
  if (raw.tickets && typeof raw.tickets === 'object') {
    const t = raw.tickets;
    if (t.eyebrow !== undefined) input.ticketsEyebrow = t.eyebrow;
    if (t.heading !== undefined) input.ticketsHeading = t.heading;
    if (t.lead !== undefined) input.ticketsLead = t.lead;
    if (t.phaseOneTitle !== undefined) input.phaseOneTitle = t.phaseOneTitle;
    if (t.phaseOneText !== undefined) input.phaseOneText = t.phaseOneText;
    if (t.phaseTwoTitle !== undefined) input.phaseTwoTitle = t.phaseTwoTitle;
    if (t.phaseTwoText !== undefined) input.phaseTwoText = t.phaseTwoText;
    if (t.vipEyebrow !== undefined) input.vipEyebrow = t.vipEyebrow;
    if (t.vipHeading !== undefined) input.vipHeading = t.vipHeading;
    if (t.vipTiers !== undefined) input.vipTiers = t.vipTiers;
    if (t.vipNote !== undefined) input.vipNote = t.vipNote;
  }
  if (raw.visit && typeof raw.visit === 'object') {
    const v = raw.visit;
    if (v.eyebrow !== undefined) input.visitEyebrow = v.eyebrow;
    if (v.heading !== undefined) input.visitHeading = v.heading;
    if (v.lead !== undefined) input.visitLead = v.lead;
    if (v.hoursText !== undefined) { input.visitHoursText = v.hoursText; input.hoursText = v.hoursText; }
  }
  if (raw.faq !== undefined) input.faq = raw.faq;
  const pick = (key, fallback) => (input[key] !== undefined ? input[key] : fallback);
  const current = getSiteContent();

  const readCard = (value, fallback, label) => {
    const base = fallback && typeof fallback === 'object' ? fallback : {};
    const src = pickImage(value?.img ?? value?.src, `${label} image`, base.img || base.src || '');
    return {
      img: src,
      alt: text(value?.alt ?? base.alt ?? '', { label: `${label} alt text`, max: 180 }),
      num: text(value?.num ?? base.num ?? '', { label: `${label} number`, max: 40 }),
      title: text(value?.title ?? base.title ?? '', { label: `${label} title`, max: 90, required: true }),
      text: text(value?.text ?? base.text ?? '', { label: `${label} text`, max: 500, multiline: true, required: true }),
      cta: text(value?.cta ?? base.cta ?? '', { label: `${label} button`, max: 40 }),
      href: safeHref(value?.href ?? base.href ?? '', `${label} link`, { max: 300 }),
    };
  };

  const readTier = (value, fallback) => {
    const base = fallback && typeof fallback === 'object' ? fallback : {};
    return {
      title: text(value?.title ?? base.title ?? '', { label: 'VIP title', max: 90, required: true }),
      text: text(value?.text ?? base.text ?? '', { label: 'VIP text', max: 300, multiline: true, required: true }),
    };
  };

  const experienceFallback = current.experience;
  const experienceCardsRaw = pick('experienceCards', pick('cards', experienceFallback.cards));
  if (!Array.isArray(experienceCardsRaw)) throw new HttpError('Experience cards must be a list.');
  if (experienceCardsRaw.length < 1 || experienceCardsRaw.length > 8) throw new HttpError('Use between 1 and 8 experience cards.');
  const experience = {
    eyebrow: text(pick('experienceEyebrow', pick('eyebrow', experienceFallback.eyebrow)), { label: 'Experience eyebrow', max: 60, required: true }),
    heading: text(pick('experienceHeading', pick('heading', experienceFallback.heading)), { label: 'Experience heading', max: 120, required: true, multiline: true }),
    lead: text(pick('experienceLead', pick('lead', experienceFallback.lead)), { label: 'Experience lead', max: 400, multiline: true, required: true }),
    cards: experienceCardsRaw.map((card, index) => readCard(card, experienceFallback.cards[index], `Experience card ${index + 1}`)),
  };

  const ticketsFallback = current.tickets;
  const tierRaw = pick('vipTiers', ticketsFallback.vipTiers);
  if (!Array.isArray(tierRaw)) throw new HttpError('VIP tiers must be a list.');
  if (tierRaw.length < 1 || tierRaw.length > 8) throw new HttpError('Use between 1 and 8 VIP tiers.');
  const tickets = {
    eyebrow: text(pick('ticketsEyebrow', ticketsFallback.eyebrow), { label: 'Tickets eyebrow', max: 60, required: true }),
    heading: text(pick('ticketsHeading', ticketsFallback.heading), { label: 'Tickets heading', max: 140, required: true, multiline: true }),
    lead: text(pick('ticketsLead', ticketsFallback.lead), { label: 'Tickets lead', max: 500, multiline: true, required: true }),
    phaseOneTitle: text(pick('phaseOneTitle', ticketsFallback.phaseOneTitle), { label: 'Phase one title', max: 90, required: true }),
    phaseOneText: text(pick('phaseOneText', ticketsFallback.phaseOneText), { label: 'Phase one text', max: 240, multiline: true, required: true }),
    phaseTwoTitle: text(pick('phaseTwoTitle', ticketsFallback.phaseTwoTitle), { label: 'Phase two title', max: 90, required: true }),
    phaseTwoText: text(pick('phaseTwoText', ticketsFallback.phaseTwoText), { label: 'Phase two text', max: 240, multiline: true, required: true }),
    vipEyebrow: text(pick('vipEyebrow', ticketsFallback.vipEyebrow), { label: 'VIP eyebrow', max: 60, required: true }),
    vipHeading: text(pick('vipHeading', ticketsFallback.vipHeading), { label: 'VIP heading', max: 140, required: true, multiline: true }),
    vipTiers: tierRaw.map((tier, index) => readTier(tier, ticketsFallback.vipTiers[index])),
    vipNote: text(pick('vipNote', ticketsFallback.vipNote), { label: 'VIP note', max: 300, multiline: true, required: true }),
  };

  const visitFallback = current.visit;
  const visit = {
    eyebrow: text(pick('visitEyebrow', visitFallback.eyebrow), { label: 'Visit eyebrow', max: 60, required: true }),
    heading: text(pick('visitHeading', visitFallback.heading), { label: 'Visit heading', max: 120, required: true, multiline: true }),
    lead: text(pick('visitLead', visitFallback.lead), { label: 'Visit lead', max: 500, multiline: true, required: true }),
    hoursText: text(pick('visitHoursText', pick('hoursText', visitFallback.hoursText)), { label: 'Hours text', max: 240, multiline: true, required: true }),
  };

  const faqFallback = current.faq;
  const faqRaw = pick('faq', faqFallback);
  if (!Array.isArray(faqRaw)) throw new HttpError('FAQ must be a list.');
  if (faqRaw.length > 40) throw new HttpError('You can have at most 40 questions.');
  const faq = faqRaw.map((item, index) => ({
    q: text(item?.q ?? item?.question, { label: `Question ${index + 1}`, max: 180, required: true }),
    a: text(item?.a ?? item?.answer, { label: `Answer ${index + 1}`, max: 1200, multiline: true, required: true }),
  }));

  return { experience, tickets, visit, faq };
}

function pickImage(value, label, fallback = '') {
  const cleaned = text(value === undefined || value === null ? fallback : value, { label, max: 300 });
  if (!cleaned) return fallback || '';
  const row = findMediaBySrc(cleaned);
  if (!row) throw new HttpError(`${label} must be chosen from the media library.`);
  return cleaned;
}
const distDir = path.join(rootDir, 'dist');
/**
 * Sends a ticket confirmation email if SMTP is configured.
 * Silently skips if SMTP env vars are missing.
 */
async function sendTicketEmail(to, subject, html) {
  const host = process.env.SMTP_HOST;
  if (!host || !to) return;
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === '1',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || 'CLAW Hiriketiya <noreply@clawhiriketiya.com>',
      to,
      subject,
      html,
    });
  } catch (err) {
    console.warn('[claw] Email send failed:', err?.message || err);
  }
}

const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

const app = express();

/* Reject non-numeric or non-positive route ids before they reach a handler. */
app.param('id', (req, res, next, value) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    return res.status(400).json({ error: 'That id is not valid.' });
  }
  next();
});
const PORT = Number(process.env.PORT || 8787);
const COOKIE_NAME = 'claw_staff';
const SESSION_DAYS = 7;
const TICKET_STATUSES = new Set(['on_sale', 'sold_out', 'doors_only']);
const TRACK_TYPES = new Set(['ticket_click', 'whatsapp_click', 'map_click', 'vip_click', 'calendar_click']);

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(compression({ threshold: 1024, level: 6 }));

const publicCache = new LRU({ max: 200, maxAge: 15000 });
function clearPublicCache() { publicCache.reset(); }

/* Security headers for every response. */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://www.google-analytics.com https://analytics.google.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

/* Simple in-memory rate limiter factory. */
function createRateLimiter({ windowMs, max, keyPrefix = '' }) {
  const store = new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = keyPrefix + ip;
    const now = Date.now();
    let entry = store.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    if (store.size > 5000) {
      for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
    }
    next();
  };
}

const apiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 300 });
app.use('/api', apiLimiter);

/* Block cross-origin browser writes to the API (defense in depth on top of SameSite cookies). */
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const host = String(req.headers.host || '');
    const origin = String(req.headers.origin || '');
    const referer = String(req.headers.referer || '');
    let sourceHost = '';
    if (origin) {
      try { sourceHost = new URL(origin).host; } catch { sourceHost = ''; }
    } else if (referer) {
      try { sourceHost = new URL(referer).host; } catch { sourceHost = ''; }
    }
    const stripPort = (h) => String(h || '').split(':')[0].toLowerCase();
    const localHosts = new Set(['localhost', '127.0.0.1', 'theclaw.lk']);
    const srcName = stripPort(sourceHost);
    const hostName = stripPort(host);
    const sameHost = srcName && hostName && srcName === hostName;
    const bothLocal = srcName && hostName && localHosts.has(srcName) && localHosts.has(hostName);
    if (sourceHost && host && !sameHost && !bothLocal) {
      return res.status(403).json({ error: 'Cross-origin request blocked.' });
    }
  }
  next();
});

/* Block cross-site form posts to the JSON API. */
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const ct = String(req.headers['content-type'] || '');
    if (ct && !ct.includes('application/json') && !ct.includes('multipart/form-data')) {
      return res.status(415).json({ error: 'Unsupported content type.' });
    }
    if (!ct) return res.status(415).json({ error: 'Unsupported content type.' });
  }
  if (req.method === 'DELETE') {
    const ct = String(req.headers['content-type'] || '');
    if (ct && !ct.includes('application/json') && !ct.includes('multipart/form-data')) {
      return res.status(415).json({ error: 'Unsupported content type.' });
    }
  }
  next();
});

app.use('/api/staff', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) clearPublicCache();
  next();
});

app.use('/api/public', (req, res, next) => {
  if (req.method === 'GET') res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  next();
});

const staffWriteLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 120, keyPrefix: 'staffwrite:' });
app.use('/api/staff', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return staffWriteLimiter(req, res, next);
  next();
});

app.use(express.json({ limit: '1mb' }));

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const nowIso = () => new Date().toISOString();
const parseJsonArray = (value) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function text(value, { label = 'Field', max = 300, required = false, multiline = false } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw new HttpError(`${label} must be text.`);
  const cleaned = (multiline ? value.replace(/\r\n/g, '\n').trim() : value.replace(/\s+/g, ' ').trim());
  if (required && !cleaned) throw new HttpError(`${label} is required.`);
  if (cleaned.length > max) throw new HttpError(`${label} is too long (maximum ${max} characters).`);
  return cleaned;
}

function optionalUrl(value, label, { max = 600 } = {}) {
  const cleaned = text(value, { label, max });
  if (!cleaned) return '';
  let url;
  try {
    url = new URL(cleaned);
  } catch {
    throw new HttpError(`${label} must be a full web address starting with https://.`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new HttpError(`${label} must start with https://.`);
  }
  return url.toString();
}

function safeHref(value, label, { max = 300 } = {}) {
  const cleaned = text(value, { label, max });
  if (!cleaned) return '';
  if (cleaned.startsWith('#') || cleaned.startsWith('/')) {
    if (cleaned.startsWith('//')) throw new HttpError(`${label} must be a safe link.`);
    return cleaned;
  }
  let url;
  try {
    url = new URL(cleaned);
  } catch {
    throw new HttpError(`${label} must be a safe link.`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new HttpError(`${label} must start with https:// or be a page link.`);
  }
  return url.toString();
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) && !Number.isNaN(new Date(String(value) + 'T00:00:00Z').getTime()) && new Date(String(value) + 'T00:00:00Z').toISOString().slice(0, 10) === String(value);
}

function cleanStringList(value, { label, maxItems = 30, maxLength = 300 } = {}) {
  if (!Array.isArray(value)) throw new HttpError(`${label} must be a list.`);
  if (value.length > maxItems) throw new HttpError(`${label} can have at most ${maxItems} items.`);
  const items = [];
  for (const raw of value) {
    if (typeof raw !== 'string') throw new HttpError(`${label} must contain text only.`);
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    if (cleaned.length > maxLength) throw new HttpError(`${label} items must be ${maxLength} characters or fewer.`);
    items.push(cleaned);
  }
  return items;
}

function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in settings) settings[row.key] = row.value;
  }
  return settings;
}

function mediaToJson(row) {
  const url = row.storage === 'seed' ? `/images/${row.filename}` : `/uploads/${row.filename}`;
  const posterUrl = row.poster ? (row.storage === 'seed' ? `/images/${row.poster}` : `/uploads/${row.poster}`) : '';
  return {
    id: Number(row.id),
    filename: row.filename,
    originalName: row.original_name,
    mime: row.mime,
    kind: row.kind || (String(row.mime || '').startsWith('video/') ? 'video' : 'image'),
    width: Number(row.width),
    height: Number(row.height),
    bytes: Number(row.bytes),
    storage: row.storage,
    builtIn: row.storage === 'seed',
    url,
    poster: posterUrl,
    createdAt: row.created_at,
  };
}

function listMedia() {
  return db
    .prepare("SELECT * FROM media ORDER BY CASE storage WHEN 'seed' THEN 1 ELSE 0 END, id DESC")
    .all()
    .map(mediaToJson);
}

function galleryToJson(row) {
  return {
    id: Number(row.id),
    src: row.src,
    caption: row.caption,
    alt: row.alt,
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listGallery() {
  return db.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC, id ASC').all().map(galleryToJson);
}

function findMediaBySrc(src) {
  if (!src || typeof src !== 'string') return null;
  const match = /^\/(images|uploads)\/([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(src);
  if (!match) return null;
  return (
    db
      .prepare('SELECT * FROM media WHERE filename = ? AND storage = ?')
      .get(match[2], match[1] === 'images' ? 'seed' : 'upload') || null
  );
}

function mediaSrc(value, label) {
  const cleaned = text(value, { label, max: 300 });
  if (!cleaned) return '';
  const row = findMediaBySrc(cleaned);
  if (!row) throw new HttpError(`${label} must be chosen from the media library.`);
  return cleaned;
}

/* ------------------------------------------------------------------ */
/* Serializers                                                         */
/* ------------------------------------------------------------------ */

function getLineup(eventId) {
  return db
    .prepare(
      `SELECT a.id, a.name, a.flyer, a.bio, a.instagram, ea.set_time, ea.sort_order
       FROM event_artists ea
       JOIN artists a ON a.id = ea.artist_id
       WHERE ea.event_id = ?
       ORDER BY ea.sort_order ASC, ea.artist_id ASC`,
    )
    .all(eventId)
    .map((row) => ({
      id: Number(row.id),
      name: row.name,
      flyer: row.flyer,
      bio: row.bio,
      instagram: row.instagram,
      setTime: row.set_time,
      sortOrder: Number(row.sort_order),
    }));
}

function getFaqs(eventId) {
  return db
    .prepare('SELECT id, question, answer FROM event_faqs WHERE event_id = ? ORDER BY sort_order ASC, id ASC')
    .all(eventId)
    .map((row) => ({ id: Number(row.id), question: row.question, answer: row.answer }));
}

function getArchiveFlyers(eventId) {
  return db
    .prepare('SELECT id, src, caption FROM archive_flyers WHERE event_id = ? ORDER BY sort_order ASC, id ASC')
    .all(eventId)
    .map((row) => ({ id: Number(row.id), src: row.src, caption: row.caption }));
}

function serializeEvent(row, nowMs = Date.now()) {
  const startsMs = new Date(row.starts_at).getTime();
  const endsMs = new Date(row.ends_at).getTime();
  const status = nowMs >= endsMs ? 'archived' : nowMs >= startsMs ? 'live' : 'upcoming';
  const dates = dateParts(row.starts_at);
  const artists = getLineup(row.id);
  const archiveFlyers = getArchiveFlyers(row.id);
  const gallery = [];
  const seen = new Set();
  const addGallery = (src, caption, alt) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    gallery.push({ src, caption: caption || '', alt: alt || caption || 'CLAW Hiriketiya artwork' });
  };
  if (row.hero_image) {
    addGallery(row.hero_image, `ARCHIVED - ${row.headline.toUpperCase()}`, `${row.headline} archived flyer`);
  }
  archiveFlyers.forEach((flyer) => addGallery(flyer.src, flyer.caption, `${flyer.caption || row.headline} flyer`));
  artists.forEach((artist) => {
    if (artist.flyer) addGallery(artist.flyer, artist.name.toUpperCase(), `${artist.name} flyer`);
  });

  return {
    id: Number(row.id),
    slug: row.slug,
    path: `/events/${row.slug}`,
    headline: row.headline,
    announcement: row.announcement,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    date: dates.dateKey,
    doorsTime: timeKey(row.starts_at),
    endTime: timeKey(row.ends_at),
    doorsLabel: formatColomboTime(row.starts_at),
    endLabel: formatColomboTime(row.ends_at),
    ...dates,
    heroImage: row.hero_image,
    ticketUrl: row.ticket_url,
    ticketNote: row.ticket_note,
    ticketStatus: row.ticket_status,
    ticketsOnSale: status !== 'archived' && row.ticket_status === 'on_sale' && Boolean(row.ticket_url),
    doorNote: row.door_note,
    idRule: row.id_rule,
    ageRule: row.age_rule,
    entryRules: parseJsonArray(row.entry_rules),
    artists,
    faqs: getFaqs(row.id),
    archiveFlyers,
    gallery,
    status,
    archived: status === 'archived',
    isLive: status === 'live',
    campaign: `claw_${dates.dateKey.replace(/-/g, '_')}`,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listEvents(nowMs = Date.now()) {
  const rows = db.prepare('SELECT * FROM events').all();
  const events = rows.map((row) => serializeEvent(row, nowMs));
  const upcoming = events
    .filter((event) => event.status !== 'archived')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
  const archive = events
    .filter((event) => event.status === 'archived')
    .sort((a, b) => new Date(b.endsAt).getTime() - new Date(a.endsAt).getTime());
  return { upcoming, archive };
}

function serializeArtist(row) {
  const eventCount = db.prepare('SELECT COUNT(*) AS n FROM event_artists WHERE artist_id = ?').get(row.id).n;
  return {
    id: Number(row.id),
    name: row.name,
    flyer: row.flyer,
    bio: row.bio,
    instagram: row.instagram,
    eventCount: Number(eventCount),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fallbackFaqs(startsAt, endsAt, headline) {
  return buildDefaultFaqs(startsAt, endsAt, headline);
}

/* ------------------------------------------------------------------ */
/* Staff authentication                                                */
/* ------------------------------------------------------------------ */

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(value);
      } catch {
        out[key] = value;
      }
    }
  }
  return out;
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

function currentUser(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) return null;
  const session = db
    .prepare(
      `SELECT s.token_hash, s.expires_at, u.id, u.username
       FROM sessions s JOIN staff_users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(sha256(token));
  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(session.token_hash);
    return null;
  }
  return { id: Number(session.id), username: session.username, tokenHash: session.token_hash };
}

function requireStaff(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
  req.staff = user;
  next();
}

const loginFailures = new Map();
function checkLoginLimit(ip) {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || entry.resetAt <= now) return;
  if (entry.count >= 8) throw new HttpError('Too many attempts. Please wait 15 minutes and try again.', 429);
}
function noteLoginFailure(ip) {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || entry.resetAt <= now) loginFailures.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  else entry.count += 1;
  if (loginFailures.size > 2000) {
    for (const [key, value] of loginFailures) if (value.resetAt <= now) loginFailures.delete(key);
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: nowIso() });
});

app.get('/api/public/home', (req, res) => {
  const key = req.originalUrl;
  const cached = publicCache.get(key);
  if (cached) return res.json(cached);
  const nowMs = Date.now();
  const { upcoming, archive } = listEvents(nowMs);
  const primary = upcoming[0] || archive[0] || null;
  const mode = upcoming.length ? 'active' : archive.length ? 'archive' : 'empty';
  const payload = {
    now: new Date(nowMs).toISOString(),
    settings: getSettings(),
    gallery: listGallery(),
    content: getSiteContent(),
    primary,
    upcoming,
    archive,
    mode,
  };
  publicCache.set(key, payload);
  res.json(payload);
});

app.get('/api/public/events', (req, res) => {
  const key = req.originalUrl;
  const cached = publicCache.get(key);
  if (cached) return res.json(cached);
  const nowMs = Date.now();
  const { upcoming, archive } = listEvents(nowMs);
  const payload = { now: new Date(nowMs).toISOString(), settings: getSettings(), gallery: listGallery(), content: getSiteContent(), upcoming, archive };
  publicCache.set(key, payload);
  res.json(payload);
});

app.get('/api/public/events/:slug', (req, res) => {
  const key = req.originalUrl;
  const cached = publicCache.get(key);
  if (cached) return res.json(cached);
  const nowMs = Date.now();
  const row = db.prepare('SELECT * FROM events WHERE slug = ?').get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'That night was not found.' });
  const { upcoming, archive } = listEvents(nowMs);
  const payload = {
    now: new Date(nowMs).toISOString(),
    settings: getSettings(),
    gallery: listGallery(),
    content: getSiteContent(),
    event: serializeEvent(row, nowMs),
    upcoming,
    archive,
  };
  publicCache.set(key, payload);
  res.json(payload);
});

const trackLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 60, keyPrefix: 'track:' });
app.post('/api/track', trackLimiter, (req, res) => {
  const body = req.body || {};
  const type = String(body.type || '');
  if (!TRACK_TYPES.has(type)) return res.status(204).end();
  const placement = String(body.placement || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'unknown';
  const pathValue = String(body.path || '/').slice(0, 180);
  const rawEventId = Number(body.eventId);
  const eventRow = Number.isInteger(rawEventId) ? db.prepare('SELECT id FROM events WHERE id = ?').get(rawEventId) : null;
  const ua = String(req.headers['user-agent'] || '');
  const device = /Mobi|Android|iPhone|iPod|Windows Phone/i.test(ua) ? 'mobile' : 'desktop';
  db.prepare(
    'INSERT INTO analytics_events (type, placement, event_id, path, device, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(type, placement, eventRow ? Number(eventRow.id) : null, pathValue, device, nowIso());
  res.status(204).end();
});

/* ------------------------------------------------------------------ */
/* Staff API — auth                                                    */
/* ------------------------------------------------------------------ */

app.post('/api/staff/login', (req, res) => {
  const ip = req.ip || 'unknown';
  checkLoginLimit(ip);
  const username = text(req.body?.username, { label: 'Username', max: 80, required: true });
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) throw new HttpError('Password is required.');
  const user = db.prepare('SELECT * FROM staff_users WHERE username = ?').get(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    noteLoginFailure(ip);
    throw new HttpError('The username or password is not correct.', 401);
  }
  loginFailures.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
    sha256(token),
    user.id,
    expiresAt,
    nowIso(),
  );
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_DAYS * 86400 * 1000,
  });
  res.json({ user: { id: Number(user.id), username: user.username } });
});

app.post('/api/staff/logout', (req, res) => {
  const token = parseCookies(req)[COOKIE_NAME];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.status(204).end();
});

app.get('/api/staff/me', requireStaff, (req, res) => {
  res.json({ user: { id: req.staff.id, username: req.staff.username } });
});

/* ------------------------------------------------------------------ */
/* Staff API — overview                                                */
/* ------------------------------------------------------------------ */

app.get('/api/staff/overview', requireStaff, (req, res) => {
  const nowMs = Date.now();
  const { upcoming, archive } = listEvents(nowMs);
  const artists = db
    .prepare('SELECT * FROM artists ORDER BY name COLLATE NOCASE ASC')
    .all()
    .map(serializeArtist);
  res.json({
    now: new Date(nowMs).toISOString(),
    settings: getSettings(),
    events: [...upcoming, ...archive],
    upcomingCount: upcoming.length,
    archiveCount: archive.length,
    artists,
    media: listMedia(),
    gallery: listGallery(),
    content: getSiteContent(),
  });
});

/* ------------------------------------------------------------------ */
/* Staff API — events                                                  */
/* ------------------------------------------------------------------ */

function eventBaseFromRow(row) {
  return {
    headline: row.headline,
    announcement: row.announcement,
    date: dateKey(row.starts_at),
    doors: timeKey(row.starts_at),
    end: timeKey(row.ends_at),
    heroImage: row.hero_image,
    ticketUrl: row.ticket_url,
    ticketNote: row.ticket_note,
    ticketStatus: row.ticket_status,
    doorNote: row.door_note,
    idRule: row.id_rule,
    ageRule: row.age_rule,
    entryRules: parseJsonArray(row.entry_rules),
  };
}

function readEventInput(body, base) {
  const input = body && typeof body === 'object' ? body : {};
  const pick = (key, fallback) => (input[key] !== undefined ? input[key] : fallback);
  const headline = text(pick('headline', base.headline), { label: 'Headline', max: 90, required: true });
  const announcement = text(pick('announcement', base.announcement), { label: 'Announcement line', max: 240 });
  const date = text(pick('date', base.date), { label: 'Date', max: 10, required: true });
  const doors = text(pick('doors', base.doors), { label: 'Doors time', max: 5, required: true });
  const end = text(pick('end', base.end), { label: 'End time', max: 5, required: true });
  const times = eventTimesFromLocal(date, doors, end);
  const heroImage = mediaSrc(pick('heroImage', base.heroImage), 'Flyer image');
  const ticketUrl = optionalUrl(pick('ticketUrl', base.ticketUrl), 'Ticket link');
  const ticketNote = text(pick('ticketNote', base.ticketNote), { label: 'Ticket note', max: 240 });
  const ticketStatusRaw = pick('ticketStatus', base.ticketStatus);
  const ticketStatus = TICKET_STATUSES.has(ticketStatusRaw) ? ticketStatusRaw : 'on_sale';
  const doorNote = text(pick('doorNote', base.doorNote), { label: 'Door note', max: 300 });
  const idRule = text(pick('idRule', base.idRule), { label: 'ID rules', max: 500 });
  const ageRule = text(pick('ageRule', base.ageRule), { label: 'Age rules', max: 600 });
  const entryRulesRaw = pick('entryRules', base.entryRules);
  const entryRules = cleanStringList(entryRulesRaw, { label: 'Entry rules', maxItems: 30, maxLength: 320 });
  return {
    headline,
    announcement,
    startsAt: times.startsAt,
    endsAt: times.endsAt,
    heroImage,
    ticketUrl,
    ticketNote,
    ticketStatus,
    doorNote,
    idRule,
    ageRule,
    entryRules,
  };
}

function uniqueSlug(base) {
  const root = slugify(base) || 'night';
  let candidate = root;
  let n = 2;
  while (db.prepare('SELECT 1 FROM events WHERE slug = ?').get(candidate)) {
    candidate = `${root}-${n++}`;
  }
  return candidate;
}

app.post('/api/staff/events', requireStaff, (req, res) => {
  const body = req.body || {};
  const settings = getSettings();
  const base = {
    headline: '',
    announcement: '',
    date: dateKey(Date.now()),
    doors: '21:00',
    end: '06:00',
    heroImage: '',
    ticketUrl: '',
    ticketNote: 'Prices and availability are shown on MyTickets.lk',
    ticketStatus: 'on_sale',
    doorNote: 'Physical NIC or passport required.',
    idRule:
      'Physical NIC or passport required, plus your live MyTickets QR. Screenshots are not accepted.',
    ageRule:
      'Under 5 prohibited. Ages 5 to 17 dining hours only with a guardian. Nightclub age rules apply.',
    entryRules: ENTRY_RULES_SEED,
  };
  const copySource =
    body.copyFromId !== undefined && body.copyFromId !== null && body.copyFromId !== ''
      ? db.prepare('SELECT * FROM events WHERE id = ?').get(Number(body.copyFromId))
      : null;
  if (copySource && body.copyFromId !== 'blank') {
    const sourceBase = eventBaseFromRow(copySource);
    base.heroImage = copySource.hero_image || '';
    base.ticketNote = sourceBase.ticketNote;
    base.doorNote = sourceBase.doorNote;
    base.idRule = sourceBase.idRule;
    base.ageRule = sourceBase.ageRule;
    base.entryRules = sourceBase.entryRules;
  }
  const data = readEventInput({ ...body, copyFromId: undefined }, base);
  const slug = uniqueSlug(dateKey(data.startsAt));
  const now = nowIso();

  db.exec('BEGIN');
  try {
    const info = db
      .prepare(
        `INSERT INTO events
          (slug, headline, announcement, starts_at, ends_at, hero_image, ticket_url, ticket_note, ticket_status,
           door_note, id_rule, age_rule, entry_rules, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        slug,
        data.headline,
        data.announcement,
        data.startsAt,
        data.endsAt,
        data.heroImage,
        data.ticketUrl,
        data.ticketNote,
        data.ticketStatus,
        data.doorNote,
        data.idRule,
        data.ageRule,
        JSON.stringify(data.entryRules),
        now,
        now,
      );
    const eventId = Number(info.lastInsertRowid);
    if (copySource) {
      const lineup = db
        .prepare('SELECT artist_id, set_time, sort_order FROM event_artists WHERE event_id = ? ORDER BY sort_order ASC')
        .all(copySource.id);
      const insertLineup = db.prepare(
        'INSERT INTO event_artists (event_id, artist_id, set_time, sort_order) VALUES (?, ?, ?, ?)',
      );
      lineup.forEach((item, i) => insertLineup.run(eventId, item.artist_id, item.set_time, i));
    }
    const insertFaq = db.prepare('INSERT INTO event_faqs (event_id, question, answer, sort_order) VALUES (?, ?, ?, ?)');
    fallbackFaqs(data.startsAt, data.endsAt, data.headline).forEach(([question, answer], i) =>
      insertFaq.run(eventId, question, answer, i),
    );
    db.exec('COMMIT');
    const row = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
    res.status(201).json({ event: serializeEvent(row) });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

app.put('/api/staff/events/:id', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('That night was not found.', 404);
  const base = eventBaseFromRow(row);
  const body = { ...(req.body || {}) };
  delete body.copyFromId;
  const data = readEventInput(body, base);
  db.prepare(
    `UPDATE events SET headline = ?, announcement = ?, starts_at = ?, ends_at = ?, hero_image = ?, ticket_url = ?,
       ticket_note = ?, ticket_status = ?, door_note = ?, id_rule = ?, age_rule = ?, entry_rules = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    data.headline,
    data.announcement,
    data.startsAt,
    data.endsAt,
    data.heroImage,
    data.ticketUrl,
    data.ticketNote,
    data.ticketStatus,
    data.doorNote,
    data.idRule,
    data.ageRule,
    JSON.stringify(data.entryRules),
    nowIso(),
    row.id,
  );
  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(row.id);
  res.json({ event: serializeEvent(updated) });
});

app.delete('/api/staff/events/:id', requireStaff, (req, res) => {
  const result = db.prepare('DELETE FROM events WHERE id = ?').run(Number(req.params.id));
  if (!result.changes) throw new HttpError('That night was not found.', 404);
  res.status(204).end();
});

app.put('/api/staff/events/:id/lineup', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('That night was not found.', 404);
  const items = req.body?.items;
  if (!Array.isArray(items)) throw new HttpError('Lineup must be a list.');
  if (items.length > 24) throw new HttpError('A lineup can have at most 24 artists.');
  const seen = new Set();
  const cleaned = items.map((item) => {
    const artistId = Number(item?.artistId);
    if (!Number.isInteger(artistId) || !db.prepare('SELECT 1 FROM artists WHERE id = ?').get(artistId)) {
      throw new HttpError('One of the selected artists no longer exists.');
    }
    if (seen.has(artistId)) throw new HttpError('Each artist can appear only once per night.');
    seen.add(artistId);
    return { artistId, setTime: text(item?.setTime, { label: 'Set time', max: 24 }) };
  });
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM event_artists WHERE event_id = ?').run(row.id);
    const insert = db.prepare(
      'INSERT INTO event_artists (event_id, artist_id, set_time, sort_order) VALUES (?, ?, ?, ?)',
    );
    cleaned.forEach((item, i) => insert.run(row.id, item.artistId, item.setTime, i));
    db.prepare('UPDATE events SET updated_at = ? WHERE id = ?').run(nowIso(), row.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ event: serializeEvent(db.prepare('SELECT * FROM events WHERE id = ?').get(row.id)) });
});

app.put('/api/staff/events/:id/faqs', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('That night was not found.', 404);
  const items = req.body?.items;
  if (!Array.isArray(items)) throw new HttpError('FAQ must be a list.');
  if (items.length > 40) throw new HttpError('You can have at most 40 questions.');
  const cleaned = items.map((item, i) => ({
    question: text(item?.question, { label: `Question ${i + 1}`, max: 180, required: true }),
    answer: text(item?.answer, { label: `Answer ${i + 1}`, max: 1200, required: true, multiline: true }),
  }));
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM event_faqs WHERE event_id = ?').run(row.id);
    const insert = db.prepare('INSERT INTO event_faqs (event_id, question, answer, sort_order) VALUES (?, ?, ?, ?)');
    cleaned.forEach((item, i) => insert.run(row.id, item.question, item.answer, i));
    db.prepare('UPDATE events SET updated_at = ? WHERE id = ?').run(nowIso(), row.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ event: serializeEvent(db.prepare('SELECT * FROM events WHERE id = ?').get(row.id)) });
});

app.put('/api/staff/events/:id/archive-flyers', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('That night was not found.', 404);
  const items = req.body?.items;
  if (!Array.isArray(items)) throw new HttpError('Archive flyers must be a list.');
  if (items.length > 20) throw new HttpError('You can add at most 20 archive flyers per night.');
  const cleaned = items.map((item) => ({
    src: mediaSrc(item?.src, 'Archive flyer'),
    caption: text(item?.caption, { label: 'Archive caption', max: 90 }),
  }));
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM archive_flyers WHERE event_id = ?').run(row.id);
    const insert = db.prepare('INSERT INTO archive_flyers (event_id, src, caption, sort_order) VALUES (?, ?, ?, ?)');
    cleaned.forEach((item, i) => insert.run(row.id, item.src, item.caption, i));
    db.prepare('UPDATE events SET updated_at = ? WHERE id = ?').run(nowIso(), row.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ event: serializeEvent(db.prepare('SELECT * FROM events WHERE id = ?').get(row.id)) });
});

/* ------------------------------------------------------------------ */
/* Staff API — artists                                                 */
/* ------------------------------------------------------------------ */

function readArtistInput(body, base = { name: '', flyer: '', bio: '', instagram: '' }) {
  const input = body && typeof body === 'object' ? body : {};
  const pick = (key) => (input[key] !== undefined ? input[key] : base[key]);
  const name = text(pick('name'), { label: 'Artist name', max: 80, required: true });
  const flyer = mediaSrc(pick('flyer'), 'Artist flyer');
  const bio = text(pick('bio'), { label: 'Short profile', max: 300, multiline: true });
  const instagram = optionalUrl(pick('instagram'), 'Instagram link', { max: 300 });
  return { name, flyer, bio, instagram };
}

app.post('/api/staff/artists', requireStaff, (req, res) => {
  const data = readArtistInput(req.body);
  const now = nowIso();
  const info = db
    .prepare('INSERT INTO artists (name, flyer, bio, instagram, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(data.name, data.flyer, data.bio, data.instagram, now, now);
  const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ artist: serializeArtist(row) });
});

app.put('/api/staff/artists/:id', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('Artist not found.', 404);
  const data = readArtistInput(req.body, row);
  db.prepare('UPDATE artists SET name = ?, flyer = ?, bio = ?, instagram = ?, updated_at = ? WHERE id = ?').run(
    data.name,
    data.flyer,
    data.bio,
    data.instagram,
    nowIso(),
    row.id,
  );
  res.json({ artist: serializeArtist(db.prepare('SELECT * FROM artists WHERE id = ?').get(row.id)) });
});

app.delete('/api/staff/artists/:id', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('Artist not found.', 404);
  const used = db.prepare('SELECT COUNT(*) AS n FROM event_artists WHERE artist_id = ?').get(row.id).n;
  if (used > 0) throw new HttpError('Remove this artist from lineups before deleting the profile.', 409);
  db.prepare('DELETE FROM artists WHERE id = ?').run(row.id);
  res.status(204).end();
});

/* ------------------------------------------------------------------ */
/* Staff API — Club gallery                                            */
/* ------------------------------------------------------------------ */

function readGalleryInput(body, base = { src: '', caption: '', alt: '' }) {
  const input = body && typeof body === 'object' ? body : {};
  const pick = (key) => (input[key] !== undefined ? input[key] : base[key]);
  const src = mediaSrc(pick('src'), 'Gallery image');
  if (!src) throw new HttpError('Choose an image from the media library.');
  const caption = text(pick('caption'), { label: 'Caption', max: 120 });
  const alt = text(pick('alt'), { label: 'Alt text', max: 160 });
  return { src, caption, alt };
}

app.get('/api/staff/gallery', requireStaff, (req, res) => {
  res.json({ gallery: listGallery() });
});

app.post('/api/staff/gallery', requireStaff, (req, res) => {
  const data = readGalleryInput(req.body);
  const now = nowIso();
  const nextOrder = Number(db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM gallery_items').get().n);
  const info = db
    .prepare('INSERT INTO gallery_items (src, caption, alt, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(data.src, data.caption, data.alt, nextOrder, now, now);
  const row = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ item: galleryToJson(row), gallery: listGallery() });
});

app.put('/api/staff/gallery/order', requireStaff, (req, res) => {
  const rawIds = req.body?.ids;
  if (!Array.isArray(rawIds)) throw new HttpError('Gallery order must be a list of item ids.');
  const ids = rawIds.map((value) => Number(value));
  const existing = db.prepare('SELECT id FROM gallery_items ORDER BY sort_order ASC, id ASC').all().map((row) => Number(row.id));
  const sameSet =
    ids.length === existing.length &&
    new Set(ids).size === ids.length &&
    existing.every((id) => ids.includes(id));
  if (!sameSet) throw new HttpError('The gallery list changed. Refresh the page and try again.', 409);
  const update = db.prepare('UPDATE gallery_items SET sort_order = ?, updated_at = ? WHERE id = ?');
  const now = nowIso();
  db.exec('BEGIN');
  try {
    ids.forEach((id, index) => update.run(index, now, id));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  res.json({ gallery: listGallery() });
});

app.put('/api/staff/gallery/:id', requireStaff, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id);
  if (!row) throw new HttpError('Gallery image not found.', 404);
  const data = readGalleryInput(req.body, row);
  db.prepare('UPDATE gallery_items SET src = ?, caption = ?, alt = ?, updated_at = ? WHERE id = ?').run(
    data.src,
    data.caption,
    data.alt,
    nowIso(),
    row.id,
  );
  res.json({ item: galleryToJson(db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(row.id)), gallery: listGallery() });
});

app.delete('/api/staff/gallery/:id', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('Gallery image not found.', 404);
  db.prepare('DELETE FROM gallery_items WHERE id = ?').run(row.id);
  res.status(204).end();
});

/* ------------------------------------------------------------------ */
/* Staff API — site content                                            */
/* ------------------------------------------------------------------ */

app.get('/api/staff/site-content', requireStaff, (req, res) => {
  res.json({ content: getSiteContent() });
});

app.put('/api/staff/site-content', requireStaff, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const content = readSiteContentInput(body.content !== undefined ? body.content : body);
  const now = nowIso();
  const upsert = db.prepare(
    'INSERT INTO site_content (section, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(section) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
  );
  db.exec('BEGIN');
  try {
    for (const [section, value] of Object.entries(content)) {
      upsert.run(section, JSON.stringify(value), now);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  logActivity(req.staff.id, 'site_content', 'Updated site content');
  res.json({ content: getSiteContent() });
});

/* ------------------------------------------------------------------ */
/* Staff API — media                                                   */
/* ------------------------------------------------------------------ */

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const mime = String(file.mimetype || '');
    const ok = /^image\/(jpeg|png|webp|avif|gif|tiff)$/i.test(mime) || /^video\/(mp4|quicktime|webm|ogg|mov|x-matroska)$/i.test(mime);
    if (!ok) {
      cb(new HttpError('Upload an image (JPG, PNG, WebP, AVIF, GIF) or a video (MP4, MOV, WebM).', 400));
      return;
    }
    cb(null, true);
  },
});

app.get('/api/staff/media', requireStaff, (req, res) => {
  res.json({ media: listMedia() });
});

app.post('/api/staff/media', requireStaff, upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError('Choose an image or video to upload.');
  const originalName = String(req.file.originalname || 'upload').slice(0, 200);
  const mimetype = String(req.file.mimetype || '');
  const isVideo = mimetype.startsWith('video/');

  // Try the Rust media optimizer first (faster, smaller output). Fall back to
  // sharp/ffmpeg if the binary is not available.
  const rustBin = process.env.RUST_MEDIA_OPTIMIZER || path.join(rootDir, 'rust', 'media-optimizer', 'target', 'release', 'media-optimizer');
  const hasRust = fs.existsSync(rustBin);

  let resultRow;
  if (hasRust) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claw-upload-'));
    const inputPath = path.join(tmp, 'input' + (path.extname(originalName) || (isVideo ? '.mp4' : '.bin')));
    fs.writeFileSync(inputPath, req.file.buffer);
    const outDir = path.join(tmp, 'out');
    fs.mkdirSync(outDir);
    let rustResult;
    try {
      rustResult = await new Promise((resolve, reject) => {
        const cp = spawn(rustBin, [inputPath, outDir, 'auto'], { stdio: ['ignore', 'pipe', 'pipe'] });
        let stdout = '';
        let stderr = '';
        cp.stdout.on('data', (d) => { stdout += d.toString(); });
        cp.stderr.on('data', (d) => { stderr += d.toString(); });
        cp.on('close', (code) => {
          if (code !== 0) reject(new Error(stderr || 'optimizer failed'));
          else {
            try { resolve(JSON.parse(stdout.trim().split('\n').pop())); }
            catch (e) { reject(e); }
          }
        });
      });
    } catch (err) {
      rustResult = null;
    }
    if (rustResult && rustResult.filename) {
      const srcFile = path.join(outDir, rustResult.filename);
      const finalName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${rustResult.filename}`;
      const finalPath = path.join(uploadsDir, finalName);
      if (fs.existsSync(srcFile)) { fs.copyFileSync(srcFile, finalPath); fs.unlinkSync(srcFile); }
      let posterFinal = '';
      if (rustResult.poster) {
        const posterSrc = path.join(outDir, rustResult.poster);
        const posterName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${rustResult.poster}`;
        const posterPath = path.join(uploadsDir, posterName);
        if (fs.existsSync(posterSrc)) { fs.copyFileSync(posterSrc, posterPath); fs.unlinkSync(posterSrc); posterFinal = posterName; }
      }
      const kind = rustResult.kind || (isVideo ? 'video' : 'image');
      const mime = rustResult.mime || (isVideo ? 'video/mp4' : 'image/webp');
      const info = db
        .prepare(
          "INSERT INTO media (filename, original_name, mime, kind, width, height, bytes, poster, storage, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'upload', ?)",
        )
        .run(finalName, originalName, mime, kind, rustResult.width || 0, rustResult.height || 0, rustResult.bytes || 0, posterFinal, nowIso());
      resultRow = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(info.lastInsertRowid));
      // cleanup tmp
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
    }
  }

  if (!resultRow) {
    // Fallback path (sharp for images, ffmpeg for videos).
    if (!isVideo) {
      const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.webp`;
      const outputPath = path.join(uploadsDir, filename);
      let info;
      try {
        info = await sharp(req.file.buffer, { animated: false, limitInputPixels: 25000000 })
          .rotate()
          .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 88 })
          .toFile(outputPath);
      } catch {
        throw new HttpError('That file could not be read as an image.');
      }
      const result = db
        .prepare(
          "INSERT INTO media (filename, original_name, mime, kind, width, height, bytes, storage, created_at) VALUES (?, ?, 'image/webp', 'image', ?, ?, ?, 'upload', ?)",
        )
        .run(filename, originalName, info.width || 0, info.height || 0, info.size || 0, nowIso());
      resultRow = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(result.lastInsertRowid));
    } else {
      // ffmpeg fallback
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claw-vid-'));
      const inputPath = path.join(tmp, 'input.mp4');
      fs.writeFileSync(inputPath, req.file.buffer);
      const stem = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const filename = `${stem}.mp4`;
      const outputPath = path.join(uploadsDir, filename);
      const posterName = `${stem}-poster.webp`;
      const posterPath = path.join(uploadsDir, posterName);
      // spawnSync already imported
      const r = spawnSync('ffmpeg', ['-y', '-i', inputPath, '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'fast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', outputPath], { stdio: 'ignore' });
      if (r.status !== 0) throw new HttpError('That file could not be read as a video.');
      // thumbnail
      spawnSync('ffmpeg', ['-y', '-ss', '1', '-i', inputPath, '-frames:v', '1', '-vf', "scale='min(640,iw)':-2", posterPath.replace('.webp', '.jpg')], { stdio: 'ignore' });
      // convert thumb to webp via sharp if exists
      let posterFinal = '';
      const jpgThumb = posterPath.replace('.webp', '.jpg');
      if (fs.existsSync(jpgThumb)) {
        try {
          await sharp(jpgThumb).webp({ quality: 85 }).toFile(posterPath);
          fs.unlinkSync(jpgThumb);
          posterFinal = posterName;
        } catch { posterFinal = ''; }
      }
      const bytes = fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0;
      const result = db
        .prepare(
          "INSERT INTO media (filename, original_name, mime, kind, width, height, bytes, poster, storage, created_at) VALUES (?, ?, 'video/mp4', 'video', 0, 0, ?, ?, 'upload', ?)",
        )
        .run(filename, originalName, bytes, posterFinal, nowIso());
      resultRow = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(result.lastInsertRowid));
      try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
    }
  }

  if (!resultRow) throw new HttpError('Upload failed.');
  res.status(201).json({ media: mediaToJson(resultRow) });
});

app.delete('/api/staff/media/:id', requireStaff, (req, res) => {
  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(req.params.id));
  if (!row) throw new HttpError('Image not found.', 404);
  if (row.storage === 'seed') throw new HttpError('Built-in artwork stays in the library.', 400);
  const url = mediaToJson(row).url;
  const inUse =
    db.prepare('SELECT COUNT(*) AS n FROM artists WHERE flyer = ?').get(url).n +
    db.prepare('SELECT COUNT(*) AS n FROM events WHERE hero_image = ?').get(url).n +
    db.prepare('SELECT COUNT(*) AS n FROM archive_flyers WHERE src = ?').get(url).n +
    db.prepare('SELECT COUNT(*) AS n FROM gallery_items WHERE src = ?').get(url).n +
    db.prepare('SELECT COUNT(*) AS n FROM site_content WHERE value LIKE ?').get(`%${url}%`).n;
  if (inUse > 0) throw new HttpError('This image is in use on the site. Remove it from that spot first.', 409);
  db.prepare('DELETE FROM media WHERE id = ?').run(row.id);
  const safeName = path.basename(row.filename);
  const filePath = path.join(uploadsDir, safeName);
  if (filePath.startsWith(uploadsDir) && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  if (row.poster) {
    const posterPath = path.join(uploadsDir, path.basename(row.poster));
    if (posterPath.startsWith(uploadsDir) && fs.existsSync(posterPath)) fs.unlinkSync(posterPath);
  }
  res.status(204).end();
});

/* ------------------------------------------------------------------ */
/* Staff API — settings                                                */
/* ------------------------------------------------------------------ */

app.put('/api/staff/settings', requireStaff, (req, res) => {
  const body = req.body || {};
  const current = getSettings();
  const next = { ...current };
  if (body.whatsapp_number !== undefined) {
    const digits = String(body.whatsapp_number).replace(/[\s+\-()]/g, '');
    if (!/^\d{10,15}$/.test(digits)) throw new HttpError('WhatsApp number must be 10 to 15 digits with the country code.');
    next.whatsapp_number = digits;
  }
  if (body.email !== undefined) {
    const email = text(body.email, { label: 'Email', max: 160, required: true });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError('Enter a valid email address.');
    next.email = email;
  }
  if (body.map_url !== undefined) next.map_url = optionalUrl(body.map_url, 'Map link', { max: 600 });
  if (next.map_url === '') throw new HttpError('Map link is required.');
  if (body.location_label !== undefined) {
    next.location_label = text(body.location_label, { label: 'Location line', max: 90, required: true });
  }
  if (body.facebook_followers !== undefined) {
    next.facebook_followers = text(body.facebook_followers, { label: 'Facebook followers', max: 20 });
  }
  const update = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const key of Object.keys(DEFAULT_SETTINGS)) update.run(key, next[key]);
  logActivity(req.staff.id, 'settings', 'Updated contact details');
  res.json({ settings: next });
});

/* ------------------------------------------------------------------ */
/* Staff API — analytics                                               */
/* ------------------------------------------------------------------ */

app.get('/api/staff/analytics', requireStaff, (req, res) => {
  const allowedDays = new Set([7, 30, 90, 3650]);
  const days = allowedDays.has(Number(req.query.days)) ? Number(req.query.days) : 30;
  const since = new Date(Date.now() - days * 86400 * 1000).toISOString();
  const rows = db
    .prepare(
      `SELECT a.type, a.placement, a.event_id, a.device, a.created_at, e.headline, e.slug
       FROM analytics_events a LEFT JOIN events e ON e.id = a.event_id
       WHERE a.created_at >= ? ORDER BY a.id DESC`,
    )
    .all(since);
  const totals = { ticket: 0, whatsapp: 0, map: 0, vip: 0, calendar: 0, all: 0 };
  const placements = new Map();
  const devices = { mobile: 0, desktop: 0 };
  const events = new Map();
  const byDay = new Map();
  for (const row of rows) {
    const key = row.type.replace('_click', '');
    if (!(key in totals)) continue;
    totals[key] += 1;
    totals.all += 1;
    if (!placements.has(row.placement)) {
      placements.set(row.placement, { placement: row.placement, ticket: 0, whatsapp: 0, map: 0, vip: 0, calendar: 0, total: 0 });
    }
    const p = placements.get(row.placement);
    p[key] += 1;
    p.total += 1;
    devices[row.device === 'mobile' ? 'mobile' : 'desktop'] += 1;
    const eventKey = row.event_id ? String(row.event_id) : 'general';
    if (!events.has(eventKey)) {
      events.set(eventKey, {
        eventId: row.event_id ? Number(row.event_id) : null,
        headline: row.headline || 'Site-wide / general',
        slug: row.slug || null,
        ticket: 0,
        whatsapp: 0,
        map: 0,
        vip: 0,
        calendar: 0,
        total: 0,
      });
    }
    const e = events.get(eventKey);
    e[key] += 1;
    e.total += 1;
    const day = dateKey(row.created_at);
    if (!byDay.has(day)) byDay.set(day, { date: day, ticket: 0, whatsapp: 0, map: 0 });
    if (key === 'ticket' || key === 'whatsapp' || key === 'map') byDay.get(day)[key] += 1;
  }
  res.json({
    days,
    totals,
    byPlacement: [...placements.values()].sort((a, b) => b.total - a.total),
    byDevice: devices,
    byEvent: [...events.values()].sort((a, b) => b.total - a.total),
    byDay: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
  });
});

/* ------------------------------------------------------------------ */
/* SEO: robots, sitemap, HTML head injection                           */
/* ------------------------------------------------------------------ */

function siteOrigin(req) {
  const configured = process.env.SITE_URL && process.env.SITE_URL !== 'https://theclaw.lk' ? process.env.SITE_URL : '';
  const origin = configured || req.protocol + '://' + req.get('host');
  return origin.replace(/\/$/, '');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function absoluteUrl(origin, src) {
  if (!src) return `${origin}/images/hero-pavilion.webp`;
  return src.startsWith('http') ? src : `${origin}${src}`;
}

function seoForRoute(req) {
  const origin = siteOrigin(req);
  const nowMs = Date.now();
  const pathname = req.path;
  let title = 'CLAW Hiriketiya | Dance Club and Nightclub';
  let description =
    'CLAW Hiriketiya, dance club and nightclub in Hiriketiya, Sri Lanka. See upcoming nights, artists, tickets and the archive.';
  let image = absoluteUrl(origin, '');
  let canonical = origin + (pathname === '/' ? '/' : pathname);
  let jsonLd = null;
  let noindex = false;

  if (pathname === '/staff' || pathname.startsWith('/staff/')) {
    title = 'Staff Desk | CLAW Hiriketiya';
    noindex = true;
  } else if (pathname === '/' || pathname === '/club' || pathname === '/club/' || pathname === '/experience') {
    const settings = getSettings();
    title = 'CLAW Hiriketiya — Restaurant · Lounge · Club | Events & Table Requests';
    description =
      "CLAW Hiriketiya: restaurant, lounge and nightclub on Sri Lanka's south coast. Next night, tickets and VIP tables, gallery and table requests. By day, follow the waves. By night, follow the crab.";
    image = absoluteUrl(origin, '/images/club-og.jpg');
    const clubHome = pathname === '/';
    canonical = clubHome ? `${origin}/` : `${origin}/club`;
    jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'NightClub',
      name: 'CLAW Hiriketiya',
      alternateName: 'CLAW Restaurant · Lounge · Club',
      url: canonical,
      image: [absoluteUrl(origin, '/images/club-og.jpg'), absoluteUrl(origin, '/images/club-wave.webp')],
      description,
      telephone: `+${settings.whatsapp_number}`,
      email: settings.email,
      address: { '@type': 'PostalAddress', streetAddress: '219 Hiriketiya Road', addressLocality: 'Dikwella', addressCountry: 'LK' },
      sameAs: ['https://mytickets.lk/events/claw-nightclub-hiriketiya'],
    };
  } else if (pathname === '/events' || pathname === '/events/') {
    title = 'Nights at CLAW Hiriketiya | Upcoming and Archive';
    description =
      'Upcoming CLAW Hiriketiya nights and past flyers in the archive. Hiriketiya, Sri Lanka. Tickets via MyTickets.lk when on sale.';
  } else {
    let event = null;
    if (pathname === '/') {
      const { upcoming, archive } = listEvents(nowMs);
      event = upcoming[0] || archive[0] || null;
    } else {
      const match = /^\/events\/([^/]+)\/?$/.exec(pathname);
      if (match) {
        const row = db.prepare('SELECT * FROM events WHERE slug = ?').get(decodeURIComponent(match[1]));
        if (row) event = serializeEvent(row, nowMs);
      }
    }
    if (event) {
      const name = `CLAW Hiriketiya | ${event.headline} - ${event.shortDate}`;
      const when = `${event.weekday} ${event.longDate}, ${event.doorsLabel} to ${event.endLabel}`;
      title = event.archived ? `Archive - ${event.headline} | CLAW Hiriketiya` : name;
      description = event.archived
        ? `Past night at CLAW Hiriketiya: ${event.headline}, ${event.longDate}. Flyers and details are kept in the archive.`
        : `CLAW Hiriketiya, dance club and nightclub in Hiriketiya, Sri Lanka. ${event.headline}, ${when}.${
            event.ticketsOnSale ? ' Tickets via MyTickets.lk.' : ''
          }`;
      image = absoluteUrl(origin, event.heroImage || event.artists.find((a) => a.flyer)?.flyer || '');
      const images = [event.heroImage, ...event.artists.map((a) => a.flyer)].filter(Boolean).map((src) => absoluteUrl(origin, src));
      if (!event.archived) {
        const performer = event.artists.map((artist) => ({ '@type': 'PerformingGroup', name: artist.name }));
        const offers =
          event.ticketUrl && event.ticketStatus !== 'doors_only'
            ? {
                '@type': 'Offer',
                url: event.ticketUrl,
                availability:
                  event.ticketStatus === 'sold_out' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
              }
            : undefined;
        jsonLd = {
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: `CLAW Hiriketiya — ${event.headline}`,
          startDate: event.startsAt,
          endDate: event.endsAt,
          eventStatus: 'https://schema.org/EventScheduled',
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          description,
          url: `${origin}/events/${event.slug}`,
          image: [...new Set(images)],
          location: {
            '@type': 'Place',
            name: 'CLAW Hiriketiya',
            address: { '@type': 'PostalAddress', streetAddress: '219 Hiriketiya Road', addressLocality: 'Dikwella', addressCountry: 'LK' },
          },
          organizer: { '@type': 'Organization', name: 'CLAW Hiriketiya', url: origin },
          ...(performer.length ? { performer } : {}),
          ...(offers ? { offers } : {}),
        };
      }
    }
  }

  const meta = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    noindex ? '<meta name="robots" content="noindex, nofollow" />' : `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:site_name" content="CLAW Hiriketiya" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
  ];
  if (jsonLd) {
    meta.push(`<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`);
  }
  return meta.join('\n    ');
}

app.get('/robots.txt', (req, res) => {
  const origin = siteOrigin(req);
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /staff\n\nSitemap: ${origin}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = siteOrigin(req);
  const rows = db.prepare('SELECT slug, updated_at FROM events ORDER BY starts_at DESC').all();
  const urls = [
    `<url><loc>${escapeHtml(origin)}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${escapeHtml(origin)}/events</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`,
    `<url><loc>${escapeHtml(origin)}/club</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`,
    ...rows.map(
      (row) =>
        `<url><loc>${escapeHtml(origin)}/events/${encodeURIComponent(row.slug)}</loc><lastmod>${escapeHtml(
          new Date(row.updated_at).toISOString().slice(0, 10),
        )}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`,
    ),
  ];
  res
    .type('application/xml')
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
});


/* ------------------------------------------------------------------ */
/* Public API — tickets                                                */
/* ------------------------------------------------------------------ */

app.get('/api/public/tickets/:eventId', (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) throw new HttpError('That event id is not valid.', 400);
  const event = db.prepare('SELECT id FROM events WHERE id = ?').get(eventId);
  if (!event) throw new HttpError('That night was not found.', 404);
  const types = db.prepare('SELECT * FROM ticket_types WHERE event_id = ? ORDER BY id ASC').all(eventId)
    .map((r) => ({
      id: r.id,
      name: r.name,
      price: r.price,
      quantity: r.quantity,
      sold: r.sold,
      available: Math.max(0, r.quantity - r.sold),
      description: r.description,
    }));
  res.json({ ticketTypes: types });
});

app.post('/api/tickets/payment-intent', async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const ticketTypeId = Number(body.ticketTypeId);
  const qty = Number(body.quantity || 1);
  if (!Number.isInteger(ticketTypeId) || ticketTypeId <= 0) throw new HttpError('Choose a valid ticket type.', 400);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw new HttpError('Quantity must be between 1 and 10.', 400);

  const tt = db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(ticketTypeId);
  if (!tt) throw new HttpError('That ticket type was not found.', 404);
  if (tt.sold + qty > tt.quantity) throw new HttpError('Not enough tickets available.', 409);

  const amount = Math.round(tt.price * qty * 100); // cents
  if (amount <= 0) {
    // Free tickets — no payment needed
    res.json({ clientSecret: null, free: true });
    return;
  }

  if (!stripe) {
    // Demo mode — simulate success
    res.json({ clientSecret: 'demo_' + crypto.randomUUID(), free: false, demo: true });
    return;
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount,
    currency: 'lkr',
    metadata: { ticketTypeId: String(ticketTypeId), quantity: String(qty) },
  });
  res.json({ clientSecret: paymentIntent.client_secret, free: false });
});

app.post('/api/tickets/purchase', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const ticketTypeId = Number(body.ticketTypeId);
  if (!Number.isInteger(ticketTypeId) || ticketTypeId <= 0) throw new HttpError('Choose a valid ticket type.', 400);
  const qty = Number(body.quantity || 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) throw new HttpError('Quantity must be between 1 and 10.', 400);
  const name = text(body.name, { label: 'Name', max: 120, required: true });
  const email = text(body.email, { label: 'Email', max: 160 });
  const phone = text(body.phone, { label: 'Phone', max: 40 });

  const tt = db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(ticketTypeId);
  if (!tt) throw new HttpError('That ticket type was not found.', 404);
  if (tt.sold + qty > tt.quantity) throw new HttpError('Not enough tickets available.', 409);

  const now = nowIso();
  const tickets = [];
  for (let i = 0; i < qty; i++) {
    const qr = crypto.randomUUID();
    const info = db.prepare(
      'INSERT INTO tickets (ticket_type_id, event_id, buyer_name, buyer_email, buyer_phone, qr_code, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(ticketTypeId, tt.event_id, name, email, phone, qr, 'valid', now, now);
    tickets.push({ id: Number(info.lastInsertRowid), qrCode: qr });
  }
  db.prepare('UPDATE ticket_types SET sold = sold + ?, updated_at = ? WHERE id = ?').run(qty, now, ticketTypeId);
  logActivity(null, 'ticket_purchase', `${qty} ticket(s) purchased for event ${tt.event_id}`);

  // Send confirmation email if buyer provided an email and SMTP is configured.
  if (email) {
    const qrList = tickets.map((t) => `<li>Ticket #${t.id}: ${t.qrCode}</li>`).join('');
    const html = `<h2>Your CLAW tickets are confirmed!</h2>
      <p>${qty} × ${tt.name}</p>
      <p>Show these QR codes at the door. Screenshots are not accepted.</p>
      <ul>${qrList}</ul>
      <p>See you at CLAW Hiriketiya!</p>`;
    void sendTicketEmail(email, `Your CLAW tickets — ${tt.name}`, html);
  }

  res.status(201).json({ tickets, ticketType: { id: tt.id, name: tt.name, price: tt.price } });
});

/* ------------------------------------------------------------------ */
/* Staff API — tickets                                                 */
/* ------------------------------------------------------------------ */

app.get('/api/staff/ticket-types', requireStaff, (req, res) => {
  const eventId = req.query.eventId ? Number(req.query.eventId) : null;
  let rows;
  if (eventId && Number.isInteger(eventId) && eventId > 0) {
    rows = db.prepare('SELECT * FROM ticket_types WHERE event_id = ? ORDER BY id ASC').all(eventId);
  } else {
    rows = db.prepare('SELECT * FROM ticket_types ORDER BY event_id ASC, id ASC').all();
  }
  res.json({ ticketTypes: rows.map((r) => ({ ...r, available: Math.max(0, r.quantity - r.sold) })) });
});

app.post('/api/staff/ticket-types', requireStaff, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const eventId = Number(body.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) throw new HttpError('Choose a valid event.', 400);
  const event = db.prepare('SELECT id FROM events WHERE id = ?').get(eventId);
  if (!event) throw new HttpError('That event was not found.', 404);
  const name = text(body.name, { label: 'Name', max: 80, required: true });
  const price = Number(body.price || 0);
  if (!Number.isFinite(price) || price < 0) throw new HttpError('Price must be 0 or more.', 400);
  const quantity = Number(body.quantity || 0);
  if (!Number.isInteger(quantity) || quantity < 0) throw new HttpError('Quantity must be 0 or more.', 400);
  const description = text(body.description || '', { label: 'Description', max: 200 });
  const now = nowIso();
  const info = db.prepare(
    'INSERT INTO ticket_types (event_id, name, price, quantity, sold, description, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)',
  ).run(eventId, name, price, quantity, description, now, now);
  const row = db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(Number(info.lastInsertRowid));
  logActivity(req.staff.id, 'ticket_type_create', `Created ticket type ${name} for event ${eventId}`);
  res.status(201).json({ ticketType: { ...row, available: row.quantity - row.sold } });
});

app.put('/api/staff/ticket-types/:id', requireStaff, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError('That id is not valid.', 400);
  const row = db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(id);
  if (!row) throw new HttpError('That ticket type was not found.', 404);
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = body.name !== undefined ? text(body.name, { label: 'Name', max: 80, required: true }) : row.name;
  const price = body.price !== undefined ? Number(body.price) : row.price;
  if (!Number.isFinite(price) || price < 0) throw new HttpError('Price must be 0 or more.', 400);
  const quantity = body.quantity !== undefined ? Number(body.quantity) : row.quantity;
  if (!Number.isInteger(quantity) || quantity < row.sold) throw new HttpError('Quantity cannot be less than sold.', 400);
  const description = body.description !== undefined ? text(body.description, { label: 'Description', max: 200 }) : row.description;
  const now = nowIso();
  db.prepare('UPDATE ticket_types SET name = ?, price = ?, quantity = ?, description = ?, updated_at = ? WHERE id = ?').run(name, price, quantity, description, now, id);
  const updated = db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(id);
  logActivity(req.staff.id, 'ticket_type_update', `Updated ticket type ${id}`);
  res.json({ ticketType: { ...updated, available: updated.quantity - updated.sold } });
});

app.delete('/api/staff/ticket-types/:id', requireStaff, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError('That id is not valid.', 400);
  const row = db.prepare('SELECT * FROM ticket_types WHERE id = ?').get(id);
  if (!row) throw new HttpError('That ticket type was not found.', 404);
  if (row.sold > 0) throw new HttpError('Cannot delete a ticket type with sold tickets.', 409);
  db.prepare('DELETE FROM ticket_types WHERE id = ?').run(id);
  logActivity(req.staff.id, 'ticket_type_delete', `Deleted ticket type ${id}`);
  res.status(204).send();
});

app.get('/api/staff/tickets', requireStaff, (req, res) => {
  const eventId = req.query.eventId ? Number(req.query.eventId) : null;
  let rows;
  if (eventId && Number.isInteger(eventId) && eventId > 0) {
    rows = db.prepare('SELECT t.*, tt.name AS type_name, tt.price FROM tickets t JOIN ticket_types tt ON tt.id = t.ticket_type_id WHERE t.event_id = ? ORDER BY t.created_at DESC').all(eventId);
  } else {
    rows = db.prepare('SELECT t.*, tt.name AS type_name, tt.price FROM tickets t JOIN ticket_types tt ON tt.id = t.ticket_type_id ORDER BY t.created_at DESC').all();
  }
  res.json({ tickets: rows });
});

app.post('/api/staff/tickets/check-in', requireStaff, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const qrCode = text(body.qrCode, { label: 'QR code', max: 100, required: true });
  const ticket = db.prepare('SELECT t.*, tt.name AS type_name FROM tickets t JOIN ticket_types tt ON tt.id = t.ticket_type_id WHERE t.qr_code = ?').get(qrCode);
  if (!ticket) throw new HttpError('Ticket not found.', 404);
  if (ticket.status === 'checked_in') throw new HttpError('Ticket already checked in.', 409);
  if (ticket.status !== 'valid') throw new HttpError('Ticket is not valid.', 400);
  const now = nowIso();
  db.prepare('UPDATE tickets SET status = ?, checked_in_at = ?, updated_at = ? WHERE id = ?').run('checked_in', now, now, ticket.id);
  logActivity(req.staff.id, 'ticket_checkin', `Checked in ticket ${ticket.id}`);
  res.json({ ticket: { ...ticket, status: 'checked_in', checked_in_at: now } });
});


/* ------------------------------------------------------------------ */
/* Staff API — reservations                                            */
/* ------------------------------------------------------------------ */

const RESERVATION_STATUSES = new Set(['new', 'contacted', 'confirmed', 'cancelled']);

function reservationToJson(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    name: row.name,
    phone: row.phone,
    email: row.email,
    date: row.date,
    time: row.time,
    guests: row.guests,
    area: row.area,
    notes: row.notes,
    eventId: row.event_id ? Number(row.event_id) : null,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const reservationAttempts = new Map();
function checkReservationLimit(ip) {
  const now = Date.now();
  const entry = reservationAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    reservationAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return;
  }
  entry.count += 1;
  if (entry.count > 20) throw new HttpError('Too many requests. Try again in a few minutes.', 429);
}

app.post('/api/reservations', (req, res) => {
  const ip = req.ip || 'unknown';
  checkReservationLimit(ip);
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = text(body.name, { label: 'Name', max: 120, required: true });
  const phone = text(body.phone, { label: 'Phone', max: 40 });
  const email = text(body.email, { label: 'Email', max: 160 });
  const date = text(body.date, { label: 'Date', max: 10, required: true });
  const dateParts = date.split('-');
  if (dateParts.length !== 3 || dateParts[0].length !== 4 || dateParts[1].length !== 2 || dateParts[2].length !== 2) throw new HttpError('Choose a valid date.');
  if (!validDate(date)) throw new HttpError('Choose a valid date.');
  const time = text(body.time, { label: 'Arrival time', max: 24 });
  const guests = text(body.guests, { label: 'Guests', max: 40 });
  const area = text(body.area, { label: 'Area', max: 40 });
  const notes = text(body.notes, { label: 'Notes', max: 500, multiline: true });
  const kindRaw = (text(body.kind, { label: 'Kind', max: 20 }) || 'table').toLowerCase();
  const RESERVATION_KINDS = new Set(['table', 'vip', 'general']);
  if (!RESERVATION_KINDS.has(kindRaw)) throw new HttpError('That request type is not valid.');
  const kind = kindRaw;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError('Enter a valid email address.');
  if (phone && !/^[-+()\s\d]{7,40}$/.test(phone)) throw new HttpError('Enter a valid phone number.');
  const rawEventId = Number(body.eventId);
  const eventRow = Number.isInteger(rawEventId) ? db.prepare('SELECT id FROM events WHERE id = ?').get(rawEventId) : null;
  const now = nowIso();
  const info = db
    .prepare(
      'INSERT INTO reservations (kind, name, phone, email, date, time, guests, area, notes, event_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run(kind, name, phone, email, date, time, guests, area, notes, eventRow ? Number(eventRow.id) : null, 'new', now, now);
  const row = db.prepare('SELECT * FROM reservations WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ reservation: reservationToJson(row) });
});

app.get('/api/staff/reservations', requireStaff, (req, res) => {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !RESERVATION_STATUSES.has(status)) throw new HttpError('That status is not valid.');
  const rows = status
    ? db.prepare('SELECT * FROM reservations WHERE status = ? ORDER BY created_at DESC, id DESC').all(status)
    : db.prepare('SELECT * FROM reservations ORDER BY created_at DESC, id DESC').all();
  res.json({ reservations: rows.map(reservationToJson) });
});

app.put('/api/staff/reservations/:id/status', requireStaff, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  if (!row) throw new HttpError('That request was not found.', 404);
  const status = text(req.body?.status, { label: 'Status', max: 20, required: true });
  if (!RESERVATION_STATUSES.has(status)) throw new HttpError('That status is not valid.');
  db.prepare('UPDATE reservations SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), id);
  logActivity(req.staff.id, 'reservation_status', `Reservation ${id} marked ${status}`);
  res.json({ reservation: reservationToJson(db.prepare('SELECT * FROM reservations WHERE id = ?').get(id)) });
});

app.get('/api/staff/reservations/export.csv', requireStaff, (req, res) => {
  const rows = db.prepare('SELECT * FROM reservations ORDER BY created_at DESC, id DESC').all();
  const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const header = ['id', 'created_at', 'status', 'kind', 'name', 'phone', 'email', 'date', 'time', 'guests', 'area', 'notes', 'event_id'];
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.created_at,
        row.status,
        row.kind,
        row.name,
        row.phone,
        row.email,
        row.date,
        row.time,
        row.guests,
        row.area,
        row.notes,
        row.event_id ?? '',
      ]
        .map(escapeCsv)
        .join(','),
    );
  }
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="claw-reservations-${stamp}.csv"`);
  res.send(lines.join('\r\n') + '\r\n');
});

/* ------------------------------------------------------------------ */
/* Staff API — operations and backup                                   */
/* ------------------------------------------------------------------ */

function logActivity(userId, action, detail = '') {
  try {
    db.prepare('INSERT INTO staff_activity (user_id, action, detail, created_at) VALUES (?, ?, ?, ?)').run(
      userId ?? null,
      text(action, { label: 'Action', max: 80, required: true }),
      text(detail, { label: 'Detail', max: 500 }),
      nowIso(),
    );
  } catch {
    /* activity notes must never block the main action */
  }
}

app.get('/api/staff/activity', requireStaff, (req, res) => {
  const rows = db
    .prepare(
      'SELECT a.id, a.user_id, a.action, a.detail, a.created_at, u.username FROM staff_activity a LEFT JOIN staff_users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 100',
    )
    .all();
  res.json({
    activity: rows.map((row) => ({
      id: Number(row.id),
      userId: row.user_id ? Number(row.user_id) : null,
      username: row.username || 'system',
      action: row.action,
      detail: row.detail,
      createdAt: row.created_at,
    })),
  });
});

app.get('/api/staff/backup', requireStaff, (req, res) => {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  const filePath = process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : path.join(dataDir, 'claw.sqlite');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  res.download(filePath, `claw-backup-${stamp}.sqlite`);
});

const restoreUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
app.post('/api/staff/restore', requireStaff, restoreUpload.single('file'), (req, res) => {
  if (!req.file) throw new HttpError('Choose a backup file to restore.');
  const tempPath = path.join(dataDir, `restore-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.sqlite`);
  fs.writeFileSync(tempPath, req.file.buffer);
  let source;
  try {
    source = new DatabaseSync(tempPath, { readOnly: true });
    const integrityRow = source.prepare('PRAGMA integrity_check').get();
    if (!integrityRow || String(integrityRow.integrity_check).toLowerCase() !== 'ok') {
      throw new HttpError('That file is not a valid CLAW backup.', 400);
    }
    const requiredTables = ['settings', 'media', 'artists', 'events', 'gallery_items', 'site_content'];
    const existing = source
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => String(row.name));
    for (const table of requiredTables) {
      if (!existing.includes(table)) throw new HttpError('That file is not a CLAW backup.', 400);
    }
    const restoreTables = [
      'settings',
      'media',
      'artists',
      'events',
      'event_artists',
      'event_faqs',
      'archive_flyers',
      'gallery_items',
      'site_content',
      'analytics_events',
      'reservations',
      'staff_activity',
    ];
    db.exec('PRAGMA foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      for (const table of restoreTables) {
        if (!existing.includes(table)) continue;
        db.prepare(`DELETE FROM ${table}`).run();
        const columns = source.prepare(`PRAGMA table_info(${table})`).all().map((row) => String(row.name));
        if (columns.some((column) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(column))) throw new HttpError('That backup file is not valid.', 400);
        if (columns.length === 0) continue;
        const placeholders = columns.map(() => '?').join(', ');
        const insert = db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`);
        const rows = source.prepare(`SELECT ${columns.map((column) => `"${column}"`).join(', ')} FROM ${table}`).all();
        for (const row of rows) insert.run(...columns.map((column) => row[column]));
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    } finally {
      db.exec('PRAGMA foreign_keys = ON');
    }
    logActivity(req.staff.id, 'restore', 'Database restored from an uploaded backup file.');
    res.json({ ok: true, restoredTables: restoreTables.filter((table) => existing.includes(table)) });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError('That backup file could not be read.', 400);
  } finally {
    try {
      if (source) source.close();
    } catch {
      /* ignore close errors */
    }
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  }
});


/* ------------------------------------------------------------------ */
/* Static assets and HTML shell                                        */
/* ------------------------------------------------------------------ */

app.use('/uploads', express.static(uploadsDir, { maxAge: '30d', index: false, dotfiles: 'deny' }));
app.use(express.static(distDir, { index: false, maxAge: '1h' }));

const indexHtmlPath = path.join(distDir, 'index.html');
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
  if (path.extname(req.path)) return next();
  if (!fs.existsSync(indexHtmlPath)) return next();
  let html = fs.readFileSync(indexHtmlPath, 'utf8');
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/i, '');
  html = html.replace(/<meta name="description"[^>]*>\s*/i, '');
  html = html.replace('<!--app-head-->', seoForRoute(req));
  res.type('html').set('Cache-Control', 'no-cache').send(html);
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((req, res) => {
  res.status(404).type('text/plain').send('Not found');
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? 'That file is larger than 120 MB. Choose a smaller file.' : 'Upload failed. Try one file at a time.';
    return res.status(400).json({ error: message });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request was not valid JSON.' });
  const status = err instanceof HttpError ? err.status : Number(err?.status) || 500;
  if (status >= 500) console.error('[claw] Request failed:', err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : err.message });
});

if (!fs.existsSync(indexHtmlPath)) {
  console.warn('[claw] dist/index.html is not built yet. Run "npm run build" for the production site, or use "npm run dev".');
}

const httpServer = app.listen(PORT, '0.0.0.0', () => {
  console.log(`[claw] API and site server listening on http://localhost:${PORT}`);
  console.log(`[claw] Data folder: ${dataDir}`);
});
httpServer.requestTimeout = 120000;
httpServer.headersTimeout = 125000;

const shutdown = (signal) => {
  console.log(`[claw] ${signal} received, shutting down.`);
  httpServer.close(() => {
    try { db.close(); } catch {}
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => { console.error('[claw] uncaughtException:', err); });
process.on('unhandledRejection', (err) => { console.error('[claw] unhandledRejection:', err); });
