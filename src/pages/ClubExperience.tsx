import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import '../club.css';
import { api, track } from '../lib/api';
import { displayPhone, ticketUrl, whatsappLink } from '../lib/links';
import type { EventItem, PublicEventsResponse, Settings } from '../lib/types';
import { DEFAULT_SITE_CONTENT } from '../lib/content';

const FALLBACK_SETTINGS: Settings = {
  whatsapp_number: '94706633633',
  email: 'clawhiriketiya@gmail.com',
  map_url: 'https://www.google.com/maps/search/?api=1&query=CLAW+Hiriketiya',
  location_label: 'Hiriketiya, Sri Lanka',
  facebook_followers: '11K',
};
const TICKETS_FALLBACK = 'https://mytickets.lk/events/claw-nightclub-hiriketiya';
const MAPS_FALLBACK = 'https://www.google.com/maps/search/?api=1&query=CLAW+Hiriketiya';

/* Gallery order, captions and wide-tile classes from the supplied design reference. */
const GALLERY_FALLBACK: { img: string; cap: string; cls: string }[] = [
  { img: '/images/club-wave.webp', cap: 'The wave — CLAW’s golden facade', cls: 'w2' },
  { img: '/images/club-climb.webp', cap: 'The climb — follow the sign', cls: '' },
  { img: '/images/club-kraken-door.webp', cap: 'The Kraken door', cls: '' },
  { img: '/images/club-woven.webp', cap: 'Woven by hand', cls: 'w2' },
  { img: '/images/club-ring-lounge.webp', cap: 'The ring — lounge bar', cls: '' },
  { img: '/images/club-cocktail.webp', cap: 'First round', cls: 'w2' },
  { img: '/images/club-red-lounge.webp', cap: 'Red lounge, star-lit ceiling', cls: '' },
  { img: '/images/club-dance-floor.webp', cap: 'The dance floor', cls: 'w2' },
  { img: '/images/club-lights-up.webp', cap: 'Lights up', cls: 'w2' },
  { img: '/images/club-after-dark.webp', cap: 'Hiriketiya after dark', cls: 'w2' },
];

const VIP_TIERS = [
  { key: 'VIP table — club floor', title: 'VIP table on the floor', text: 'A table in the middle of the room, steps from the dance floor.' },
  { key: 'Lounge table', title: 'Lounge table', text: 'The red lounge and its ceiling of stars — drinks with a view of the floor.' },
  { key: 'Dinner table — restaurant', title: 'Dinner in the restaurant', text: 'Start the evening at a table before the music takes over.' },
];
const VIP_GUESTS = ['2 guests', '4 guests', '6 guests', '8 guests', '10+ guests'];

const TICKER_WORDS = ['Restaurant', 'Lounge', 'Club', 'Hiriketiya', 'By night, follow the crab', 'Live music', 'Cocktails', 'South Coast'];
const ARRIVAL_TIMES = ['7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM', 'After midnight'];
const GUEST_OPTIONS = ['2 guests', '3 guests', '4 guests', '5 guests', '6 guests', '7 guests', '8 guests', '9 guests', '10 guests', 'More than 10 (group)'];
const AREAS = ['Restaurant', 'Lounge', 'Club', 'VIP'];

/** Returns a CSS custom property for staggered animation delay. */
const delayStyle = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;

/** Returns today's date in Colombo timezone as YYYY-MM-DD. */
function colomboToday(): string {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

/** Returns the number of days between a date key and today. */
function dayDiff(dateKey: string): number {
  return Math.round((Date.parse(`${dateKey}T00:00:00Z`) - Date.parse(`${colomboToday()}T00:00:00Z`)) / 86400000);
}

/** Formats a YYYY-MM-DD date key into a long readable date. */
function longDateFromKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** Live countdown to the doors time of the next night. */
/**
 * Live countdown component showing time remaining until an event starts.
 */
function NextCountdown({ startsAt, title }: { startsAt: string; title: string }) {
  const target = Date.parse(startsAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const ms = target - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const d = Math.floor(ms / 86400000);
  const h = Math.floor(ms / 3600000) % 24;
  const m = Math.floor(ms / 60000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="club-count" role="timer" aria-label={`Countdown to ${title}`}>
      <div><b>{d}</b><small>Days</small></div>
      <div><b>{pad(h)}</b><small>Hours</small></div>
      <div><b>{pad(m)}</b><small>Minutes</small></div>
      <div><b>{pad(s)}</b><small>Seconds</small></div>
    </div>
  );
}

type ReserveDraft = {
  name: string;
  phone: string;
  date: string;
  time: string;
  guests: string;
  area: string;
  notes: string;
};

export default function ClubExperiencePage() {
  const [data, setData] = useState<PublicEventsResponse | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('next');
  const [showTop, setShowTop] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [toast, setToast] = useState<{ title: string; text: string } | null>(null);
  const [heroVideoReady, setHeroVideoReady] = useState(false);
  const [vipDate, setVipDate] = useState('');
  const [vipGuests, setVipGuests] = useState('4 guests');
  const [draft, setDraft] = useState<ReserveDraft>(() => ({
    name: '',
    phone: '',
    date: colomboToday(),
    time: '8:00 PM',
    guests: '4 guests',
    area: 'Restaurant',
    notes: '',
  }));
  const [invalid, setInvalid] = useState<{ name?: boolean; date?: boolean }>({});
  const [savingReservation, setSavingReservation] = useState(false);
  const closeLbRef = useRef<HTMLButtonElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const toastTimer = useRef<number | null>(null);

  const settings = data?.settings || FALLBACK_SETTINGS;
  const content = data?.content || DEFAULT_SITE_CONTENT;
  const upcoming = data?.upcoming || [];
  const archive = data?.archive || [];
  /* Staff -> Gallery can change order, captions and images. Keep the design tiles as fallback. */
  const galleryItems = Array.isArray(data?.gallery)
    ? data.gallery.map((item, i) => ({
        img: item.src,
        cap: item.caption || `CLAW Hiriketiya ${i + 1}`,
        alt: item.alt || item.caption || 'CLAW Hiriketiya',
        cls: i === 0 || i === 3 || i === 5 || i === 7 || i >= 8 ? 'w2' : '',
      }))
    : GALLERY_FALLBACK.map((item) => ({ ...item, alt: item.cap }));
  const livePrimary = upcoming[0] || null;
  const ticketsBase = livePrimary?.ticketUrl || TICKETS_FALLBACK;
  const waDirect = whatsappLink(settings, 'Hello CLAW, I have a question about CLAW Hiriketiya.');
  const waNext = whatsappLink(settings, 'Hello CLAW Hiriketiya, when is the next event? Please let me know.');
  const vipEffectiveDate = vipDate || livePrimary?.dateKey || colomboToday();
  const previewMode = new URLSearchParams(window.location.search).get('preview');
  const primary = useMemo(() => {
    if (!livePrimary) return null;
    if (previewMode === 'sold-out') return { ...livePrimary, ticketStatus: 'sold_out' as const, ticketsOnSale: false };
    if (previewMode === 'doors-only') return { ...livePrimary, ticketStatus: 'doors_only' as const, ticketsOnSale: false };
    if (previewMode === 'after-event') return { ...livePrimary, status: 'archived' as const, archived: true, isLive: false };
    if (previewMode === 'empty') return null;
    return livePrimary;
  }, [livePrimary, previewMode]);

  /* Load live events so Next Night, Tickets and Past nights always match the staff desk. */
  useEffect(() => {
    let cancelled = false;
    api<PublicEventsResponse>('/api/public/events')
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Page title for client-side navigation (the server injects the same tags on first load). */
  useEffect(() => {
    document.title = 'CLAW Hiriketiya — Restaurant · Lounge · Club | Events & Table Requests';
    const description =
      "CLAW Hiriketiya: restaurant, lounge and nightclub on Sri Lanka's south coast. By day, follow the waves. By night, follow the crab.";
    const meta = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (meta) meta.setAttribute('content', description);
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  /* Hero background loop from the CLAW promo film. The poster shows on slow connections,
     with reduced motion, or when the browser blocks autoplay. */
  useEffect(() => {
    const video = heroVideoRef.current;
    if (!video) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    const conn = nav.connection;
    const dataSaver = Boolean(conn && (conn.saveData || /(^|\b)(slow-2g|2g)\b/.test(conn.effectiveType || '')));
    if (reduceMotion || dataSaver) return;

    let cancelled = false;
    let observer: IntersectionObserver | null = null;
    const play = () => {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(() => undefined);
    };
    const onReady = () => {
      if (!cancelled) setHeroVideoReady(true);
    };
    const onError = () => {
      if (cancelled) return;
      setHeroVideoReady(false);
      video.removeAttribute('src');
    };
    const onVisibility = () => {
      if (document.hidden) video.pause();
      else play();
    };

    video.addEventListener('canplay', onReady);
    video.addEventListener('error', onError);
    document.addEventListener('visibilitychange', onVisibility);
    video.src = '/images/club-hero.mp4';
    video.load();
    play();
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => entries.forEach((entry) => (entry.isIntersecting ? play() : video.pause())),
        { threshold: 0.05 },
      );
      observer.observe(video);
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
      video.pause();
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onError);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  /* Scroll state: sticky nav, back-to-top button. */
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      setShowTop(window.scrollY > 900);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('hashchange', onScroll);
    const raf = window.requestAnimationFrame(onScroll);
    const timer = window.setTimeout(onScroll, 350);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('hashchange', onScroll);
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, []);

  /* Active nav link. */
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const ids = ['next', 'experience', 'tickets', 'gallery', 'past', 'visit'];
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActiveSection(entry.target.id)),
      { rootMargin: '-35% 0px -55% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [data]);

  /* Set aria-current="page" on active nav links */
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const links = document.querySelectorAll<HTMLElement>(
      '.club-nav-links a, .club-nav-cta a',
    );
    const ids = ['next', 'experience', 'tickets', 'gallery', 'past', 'visit'];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Remove aria-current from all links first
            links.forEach((l) => l.removeAttribute('aria-current'));
            // Set on the matching link
            const matching = Array.from(links).find((l) => {
              const id = l.getAttribute('href')?.replace('#', '');
              return id && ids.includes(id);
            });
            if (matching) matching.setAttribute('aria-current', 'page');
          }
        });
      },
      { rootMargin: '-35% 0px -55% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [data, activeSection]);

  /* Reveal on scroll for anything not yet shown (also new cards after data loads). */
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.club-page .club-reveal:not(.in)'));
    if (nodes.length === 0) return;
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach((node) => node.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        }),
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    nodes.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, [data, openFaq]);

  /* Drawer + lightbox: scroll lock and keyboard. */
  useEffect(() => {
    if (!drawerOpen && lightbox === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = lightbox !== null ? window.setTimeout(() => closeLbRef.current?.focus(), 40) : undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        if (lightbox !== null) setLightbox(null);
      }
      if (lightbox !== null) {
        if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % galleryItems.length));
        if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + galleryItems.length) % galleryItems.length));
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      if (timer) window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen, lightbox, galleryItems.length]);

  const showToast = useCallback((title: string, text: string) => {
    setToast({ title, text });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5200);
  }, []);

  const closeDrawer = () => setDrawerOpen(false);
  const galleryItem = lightbox !== null ? galleryItems[lightbox] ?? null : null;

  const reserveMessage = useMemo(() => {
    const notes = draft.notes.trim();
    const phone = draft.phone.trim();
    return `Hello CLAW Hiriketiya, I'd like to request a table.\n\nName: ${draft.name.trim()}\nDate: ${longDateFromKey(draft.date)}\nArrival: ${draft.time}\nGuests: ${draft.guests}\nArea: ${draft.area}${phone ? `\nPhone: ${phone}` : ''}${notes ? `\nNotes: ${notes}` : ''}\n\nThis is a request — please confirm availability by reply.`;
  }, [draft]);

  const vipMessage = useCallback(
    (type: string) =>
      `Hello CLAW Hiriketiya, I'd like to enquire about a VIP table.\n\nType: ${type}\nPreferred date: ${longDateFromKey(vipEffectiveDate)}\nGuests: ${vipGuests}\n\nPlease let me know the options for this night.`,
    [vipEffectiveDate, vipGuests],
  );


  const saveReservationDraft = useCallback(async (payload: Record<string, unknown>) => {
    try {
      await api('/api/reservations', { method: 'POST', body: payload });
      return true;
    } catch {
      return false;
    }
  }, []);

  const enquireVip = useCallback(
    async (type: string, index: number) => {
      const saved = await saveReservationDraft({
        kind: 'vip',
        name: 'VIP enquiry',
        date: vipEffectiveDate,
        guests: vipGuests,
        area: 'VIP',
        notes: `VIP table enquiry: ${type}`,
        eventId: primary?.id ?? null,
      });
      const url = whatsappLink(settings, vipMessage(type));
      window.open(url, '_blank', 'noopener,noreferrer');
      track('vip_click', `club_vip_${index + 1}`, primary?.id);
      showToast(saved ? 'VIP enquiry saved.' : 'WhatsApp is opening.', saved ? 'Your enquiry was saved before WhatsApp opened.' : 'The draft could not be saved, but WhatsApp is opening.');
    },
    [primary, settings, vipEffectiveDate, vipGuests, saveReservationDraft, showToast, vipMessage],
  );

  const submitReserve = async (e: FormEvent) => {
    e.preventDefault();
    const nextInvalid = { name: !draft.name.trim(), date: !draft.date };
    setInvalid(nextInvalid);
    if (nextInvalid.name || nextInvalid.date) {
      window.setTimeout(() => document.getElementById(nextInvalid.name ? 'club-rName' : 'club-rDate')?.focus(), 20);
      return;
    }
    setSavingReservation(true);
    const saved = await saveReservationDraft({
      kind: 'table',
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      date: draft.date,
      time: draft.time,
      guests: draft.guests,
      area: draft.area,
      notes: draft.notes.trim(),
      eventId: primary?.id ?? null,
    });
    const url = whatsappLink(settings, reserveMessage);
    window.open(url, '_blank', 'noopener,noreferrer');
    track('whatsapp_click', 'club_reserve', primary?.id);
    showToast(
      saved ? 'Request saved.' : 'Request ready.',
      saved
        ? 'Your request was saved. WhatsApp is opening — press send. The team confirms by reply.'
        : 'WhatsApp is opening — press send. The draft could not be saved, but you can still send it.',
    );
    setSavingReservation(false);
  };

  const emailReserve = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const nextInvalid = { name: !draft.name.trim(), date: !draft.date };
    setInvalid(nextInvalid);
    if (nextInvalid.name || nextInvalid.date) {
      window.setTimeout(() => document.getElementById(nextInvalid.name ? 'club-rName' : 'club-rDate')?.focus(), 20);
      return;
    }
    const href = `mailto:${settings.email}?subject=${encodeURIComponent('Table request — CLAW Hiriketiya')}&body=${encodeURIComponent(reserveMessage)}`;
    window.location.href = href;
  };

  const liveLabel = primary?.isLive ? 'Live' : 'Next';
  const heroNext = primary
    ? `${primary.headline} · ${primary.weekday.slice(0, 3)}, ${primary.longDate} · ${primary.doorsLabel}`
    : data
      ? 'New nights announced soon'
      : 'Loading…';

  const nextBadge = !primary
    ? { label: 'Announced soon', live: false }
    : primary.isLive
      ? { label: 'Happening now', live: true }
      : primary.ticketStatus === 'sold_out'
        ? { label: 'Sold out', live: false }
        : dayDiff(primary.dateKey) === 0
          ? { label: 'Tonight', live: true }
          : primary.ticketStatus === 'doors_only'
            ? { label: 'Doors only', live: false }
            : primary.ticketsOnSale
              ? { label: 'Tickets available', live: false }
              : { label: 'Announced soon', live: false };

  const ticketState = !primary
    ? 'Announced soon.'
    : primary.ticketsOnSale
      ? `Available for ${primary.headline}.`
      : primary.ticketStatus === 'sold_out'
        ? 'Sold out for the next night.'
        : primary.ticketStatus === 'doors_only'
          ? 'Doors only for the next night.'
          : 'Tickets announced soon.';

  const faqs = content.faq.map((item) => ({ q: item.q, a: item.a }));

  return (
    <div className="club-page" id="top">
      <div className="club-grain" aria-hidden="true" />
      <a className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-[var(--gold)] focus:px-4 focus:py-2 focus:text-black" href="#club-main">
        Skip to content
      </a>

      {/* Nav */}
      <header className={`club-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="club-wrap">
          <a className="club-brand" href="#top" aria-label="CLAW Hiriketiya — The Club, back to top">
            <img
              src="/images/club-logo.png"
              alt="CLAW"
              width={470}
              height={181}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
            <span className="club-brand-sub">Hiriketiya</span>
          </a>
          <nav className="club-nav-links" aria-label="Primary">
            <a href="#next" className={activeSection === 'next' ? 'active' : ''}>Next Night</a>
            <a href="#experience" className={activeSection === 'experience' ? 'active' : ''}>Experience</a>
            <a href="#tickets" className={activeSection === 'tickets' ? 'active' : ''}>Tickets &amp; VIP</a>
            <a href="#gallery" className={activeSection === 'gallery' ? 'active' : ''}>Gallery</a>
            <a href="#visit" className={activeSection === 'visit' ? 'active' : ''}>Visit</a>
          </nav>
          <div className="club-nav-cta">
            <a className="club-btn club-btn-gold" href="#reserve">Reserve a table</a>
            <button
              type="button"
              className="club-burger"
              id="club-burger"
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
              aria-controls="club-drawer"
              onClick={() => setDrawerOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className={`club-drawer ${drawerOpen ? 'open' : ''}`} id="club-drawer" aria-hidden={!drawerOpen}>
        <nav aria-label="Mobile">
          <a href="#next" onClick={closeDrawer}>Next Night</a>
          <a href="#experience" onClick={closeDrawer}>Experience</a>
          <a href="#tickets" onClick={closeDrawer}>Tickets &amp; VIP</a>
          <a href="#gallery" onClick={closeDrawer}>Gallery</a>
          <a href="#past" onClick={closeDrawer}>Past nights</a>
          <a href="#visit" onClick={closeDrawer}>Visit</a>
          <a href="#reserve" onClick={closeDrawer}>Reserve</a>
        </nav>
        <div className="club-drawer-contact">
          <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
          <br />
          <a href={`mailto:${settings.email}`}>{settings.email}</a>
        </div>
      </div>

      <main id="club-main">
        {/* Hero */}
        <section className={`club-hero ${heroVideoReady ? 'has-video' : ''}`} aria-label="CLAW Hiriketiya">
          <img className="club-hero-bg" src="/images/club-hero-poster.webp" alt="" aria-hidden="true" loading="eager" fetchPriority="high" decoding="async" />
          <video
            ref={heroVideoRef}
            className="club-hero-video"
            muted
            playsInline
            loop
            preload="none"
            poster="/images/club-hero-poster.webp"
            aria-hidden="true"
            tabIndex={-1}
          />
          <div className="club-hero-shade" aria-hidden="true" />
          <div className="club-hero-inner">
            <p className="club-eyebrow">
              Restaurant · Lounge · Club <span aria-hidden="true">—</span> Hiriketiya, Sri Lanka
            </p>
            <h1>
              By day, follow the waves.
              <br />
              <em>By night, follow the crab.</em>
            </h1>
            <p className="club-lede">
              Dinner at the table, drinks in the red lounge, and a dance floor built around light — all under one golden
              roof on Sri Lanka&apos;s south coast.
            </p>
            <div className="club-hero-cta">
              <a className="club-btn club-btn-gold" href="#tickets">
                Tickets <ArrowRight aria-hidden="true" />
              </a>
              <a className="club-btn club-btn-ghost" href="#reserve">Request a table</a>
            </div>
          </div>
          <div className="club-hero-foot">
            <div className="club-wrap">
              <div className="next">
                <span className="club-pulse" aria-hidden="true" />
                <span className="lbl">{liveLabel}</span>
                {primary ? (
                  <Link to={primary.path}><b>{heroNext}</b></Link>
                ) : (
                  <b>{heroNext}</b>
                )}
              </div>
              <span className="club-scroll-cue" aria-hidden="true"><span /></span>
              <div className="phone">
                <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
              </div>
            </div>
          </div>
        </section>

        {/* Ticker */}
        <div className="club-ticker" aria-hidden="true">
          <div className="club-ticker-track">
            {[0, 1].map((half) => (
              <div key={half} style={{ display: 'flex' }}>
                {TICKER_WORDS.map((word) => (
                  <span key={`${half}-${word}`}>{word}</span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 01 Next night */}
        <section id="next">
          <div className="club-wrap">
            <div className="club-next-grid">
              <div className="club-flyer-frame club-reveal from-left">
                {primary?.heroImage || primary?.artists.find((a) => a.flyer)?.flyer ? (
                  <img
                    src={primary.heroImage || primary.artists.find((a) => a.flyer)?.flyer}
                    alt={`${primary.headline} — official event artwork`}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <img className="logo" src="/images/club-logo.png" alt="CLAW word-mark" width={470} height={181} loading="lazy" decoding="async" />
                )}
              </div>
              <div className="club-next-info club-reveal from-right">
                <p className="club-eyebrow">01 — Next night</p>
                <div className="club-badges">
                  <span className={`club-badge ${nextBadge.live ? 'live' : !primary ? 'soon' : ''}`}>
                    {nextBadge.live && <span className="club-pulse" aria-hidden="true" />}
                    {nextBadge.label}
                  </span>
                </div>

                {primary ? (
                  <>
                    <h2>{primary.headline}</h2>
                    <div className="club-next-meta">
                      <span><b>{primary.weekday}, {primary.longDate}</b></span>
                      <span>Event time <b>{primary.doorsLabel} to {primary.endLabel}</b></span>
                      <span>
                        Prices are listed on the{' '}
                        <a
                          href={primary.ticketUrl || TICKETS_FALLBACK}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('ticket_click', 'club_next_price', primary.id)}
                        >
                          ticketing page
                        </a>
                        .
                      </span>
                    </div>
                    {primary.isLive ? (
                      <p className="club-now-line">The night is underway until {primary.endLabel}.</p>
                    ) : (
                      <NextCountdown startsAt={primary.startsAt} title={primary.headline} />
                    )}
                    <div className="club-next-cta">
                      {primary.ticketsOnSale ? (
                        <a
                          className="club-btn club-btn-gold"
                          href={ticketUrl(primary, 'club_next')}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('ticket_click', 'club_next', primary.id)}
                        >
                          Get tickets on mytickets.lk <ArrowRight aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="club-btn club-btn-ghost is-disabled" aria-disabled="true">
                          {primary.ticketStatus === 'sold_out' ? 'Sold out' : primary.ticketStatus === 'doors_only' ? 'Doors only' : 'Tickets TBA'}
                        </span>
                      )}
                      <a className="club-btn club-btn-ghost" href="#reserve">Request a table</a>
                    </div>
                    <p className="club-next-note">
                      {primary.announcement ? `${primary.announcement} ` : ''}
                      {primary.ticketStatus === 'sold_out' ? (
                        <>Tables and VIP enquiries are still welcome — <a href="#tickets">ask about a table</a>.</>
                      ) : (
                        <>Need a table instead? <a href="#tickets">See VIP tables</a>.</>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <h2>New nights, <em>announced soon.</em></h2>
                    <div className="club-next-meta">
                      <span>The next event is being lined up. Ticket details will appear here the moment they are confirmed.</span>
                    </div>
                    <div className="club-next-cta">
                      <a className="club-btn club-btn-ghost" href={TICKETS_FALLBACK} target="_blank" rel="noopener noreferrer" onClick={() => track('ticket_click', 'club_next_check', null)}>
                        Check the ticketing page <ArrowRight aria-hidden="true" />
                      </a>
                      <a className="club-btn club-btn-ghost" href={waNext} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp_click', 'club_next_ask', null)}>
                        Ask on WhatsApp
                      </a>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 02 Experience */}
        <section id="experience">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div className="club-reveal">
                <p className="club-eyebrow">{content.experience.eyebrow}</p>
                <h2 className="club-h2">
                  {content.experience.heading.split('\n').map((line, index) => (
                    <span key={line}>
                      {index > 0 && <br />}
                      {index === content.experience.heading.split('\n').length - 1 ? <em>{line}</em> : line}
                    </span>
                  ))}
                </h2>
              </div>
              <p className="club-lead club-reveal" style={delayStyle(0.15)}>
                {content.experience.lead}
              </p>
            </div>

            <div className="club-diptych">
              <div className="club-dn club-dn-day club-reveal from-left">
                <img src="/images/club-day-beach.webp" alt="Surfboards stacked on Hiriketiya beach under the trees" loading="lazy" decoding="async" />
                <div className="club-dn-body">
                  <div className="num">Day</div>
                  <h3>Follow the <em>waves.</em></h3>
                  <p>Hiriketiya is a horseshoe bay of sand, surfboards and slow afternoons on the island&apos;s south coast.</p>
                </div>
              </div>
              <div className="club-dn club-dn-night club-reveal from-right" style={delayStyle(0.1)}>
                <img src="/images/club-night-floor.webp" alt="CLAW's dance floor under a red neon arch with light beams" loading="lazy" decoding="async" />
                <div className="club-dn-body">
                  <div className="num">Night</div>
                  <h3>Follow the <em>crab.</em></h3>
                  <p>When the sun drops, the golden building above the bay opens its doors — and the rhythm of the ocean comes alive on the dance floor.</p>
                </div>
              </div>
            </div>

            <div className="club-exp-grid">
              {content.experience.cards.map((card, i) => (
                <article key={card.title} className="club-card club-reveal" style={delayStyle(i * 0.12)}>
                  <div className="club-card-media">
                    <span className="club-card-num">{card.num}</span>
                    <img src={card.img} alt={card.alt} loading="lazy" decoding="async" />
                  </div>
                  <div className="club-card-body">
                    <h3>{card.title}</h3>
                    <p>{card.text}</p>
                    <a className="club-link" href={card.href}>
                      {card.cta} <ArrowRight aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 03 Tickets & VIP */}
        <section id="tickets">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div className="club-reveal">
                <p className="club-eyebrow">{content.tickets.eyebrow}</p>
                <h2 className="club-h2">
                  {content.tickets.heading.split('\n').map((line, index) => (
                    <span key={line}>
                      {index > 0 && <br />}
                      {index === content.tickets.heading.split('\n').length - 1 ? <em>{line}</em> : line}
                    </span>
                  ))}
                </h2>
              </div>
              <p className="club-lead club-reveal" style={delayStyle(0.15)}>
                {content.tickets.lead}
              </p>
            </div>

            <div className="club-tk-grid">
              <article className="club-tk active club-reveal">
                <div className="club-tk-phase">
                  <span>Phase one</span>
                  <span className="club-badge">Now live</span>
                </div>
                <h3>{content.tickets.phaseOneTitle}</h3>
                <p>
                  {content.tickets.phaseOneText}
                  {primary ? <> — currently for <b>{primary.headline}</b></> : null}. {ticketState}
                </p>
                <div className="club-price"><b>Price</b>Listed on the ticketing page.</div>
                {primary?.ticketsOnSale ? (
                  <a
                    className="club-btn club-btn-dark"
                    href={ticketUrl(primary, 'club_tickets')}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('ticket_click', 'club_tickets', primary.id)}
                  >
                    Get tickets on mytickets.lk <ArrowRight aria-hidden="true" />
                  </a>
                ) : primary ? (
                  <span className="club-btn club-btn-ghost is-disabled" aria-disabled="true">
                    {primary.ticketStatus === 'sold_out' ? 'Sold out' : primary.ticketStatus === 'doors_only' ? 'Doors only' : 'Tickets TBA'}
                  </span>
                ) : (
                  <a
                    className="club-btn club-btn-dark"
                    href={TICKETS_FALLBACK}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('ticket_click', 'club_tickets', null)}
                  >
                    Check the ticketing page <ArrowRight aria-hidden="true" />
                  </a>
                )}
              </article>

              <article className="club-tk club-reveal" style={delayStyle(0.12)}>
                <div className="club-tk-phase">
                  <span>Phase two</span>
                  <span className="club-badge soon">In preparation</span>
                </div>
                <h3>{content.tickets.phaseTwoTitle}</h3>
                <p>{content.tickets.phaseTwoText}</p>
                <div className="club-price"><b>Price</b>Listed on the ticketing page.</div>
                <span className="club-tk-preview">Announced soon</span>
              </article>
            </div>

            <div className="club-vip-head">
              <div className="club-reveal">
                <p className="club-eyebrow">{content.tickets.vipEyebrow}</p>
                <h3>{content.tickets.vipHeading}</h3>
              </div>
              <div className="club-vip-pick club-reveal" style={delayStyle(0.15)}>
                <div className="club-field">
                  <label htmlFor="vipDate">Preferred date</label>
                  <input
                    id="vipDate"
                    type="date"
                    value={vipEffectiveDate}
                    onChange={(e) => setVipDate(e.target.value)}
                    aria-describedby="vipDate-help"
                  />
                  <small id="vipDate-help" className="club-hint">
                    Select the date you'd like to enquire about
                  </small>
                </div>
                <div className="club-field">
                  <label htmlFor="vipGuests">Guests</label>
                  <select
                    id="vipGuests"
                    value={vipGuests}
                    onChange={(e) => setVipGuests(e.target.value)}
                    aria-label="Number of guests for VIP table enquiry"
                  >
                    {VIP_GUESTS.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="club-vip-grid">
              {content.tickets.vipTiers.map((v, i) => (
                <article key={`${v.title}-${i}`} className="club-vip club-reveal" style={delayStyle(i * 0.1)}>
                  <p className="club-eyebrow">{['I', 'II', 'III', 'IV', 'V'][i] || String(i + 1)} — Enquiry</p>
                  <h4>{v.title}</h4>
                  <p>{v.text}</p>
                  <button
                    type="button"
                    className="club-btn club-btn-ghost"
                    data-vip={v.title}
                    onClick={() => void enquireVip(v.title, i)}
                  >
                    Enquire on WhatsApp <ArrowRight aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
            <p className="club-vip-note">{content.tickets.vipNote}</p>
          </div>
        </section>

        {/* 04 Gallery */}
        <section id="gallery">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div className="club-reveal">
                <p className="club-eyebrow">04 — Gallery</p>
                <h2 className="club-h2">Inside the <em>Claw.</em></h2>
              </div>
              <p className="club-lead club-reveal" style={delayStyle(0.15)}>
                Frames from CLAW Hiriketiya — the facade, the Kraken door, the lounge and the floor. Select any image
                to view it full size.
              </p>
            </div>
            {galleryItems.length > 0 ? (
              <div className="club-g-grid">
                {galleryItems.map((item, i) => (
                  <button
                    key={`${item.img}-${i}`}
                    type="button"
                    className={`club-g club-reveal ${item.cls}`}
                    data-i={i}
                    aria-label={`View image: ${item.cap}`}
                    onClick={() => setLightbox(i)}
                  >
                    <img src={item.img} alt={item.alt} loading="lazy" decoding="async" />
                    <figcaption>{item.cap}</figcaption>
                  </button>
                ))}
              </div>
            ) : (
              <p className="club-past-empty">New frames, coming soon.</p>
            )}
          </div>
        </section>

        {/* 05 Past nights */}
        <section id="past">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div className="club-reveal">
                <p className="club-eyebrow">05 — Past nights</p>
                <h2 className="club-h2">Nights that <em>already happened.</em></h2>
              </div>
              <p className="club-lead club-reveal" style={delayStyle(0.15)}>
                Every event moves here once it has taken place, so the next night always sits at the top of the page.
              </p>
            </div>

            {archive.length > 0 ? (
              <div className="club-past-grid">
                {archive.map((event, i) => {
                  const flyer = event.heroImage || event.artists.find((a) => a.flyer)?.flyer || event.archiveFlyers[0]?.src;
                  return (
                    <article key={event.id} className="club-past club-reveal" style={delayStyle(i * 0.1)}>
                      <div className="club-flyer-frame">
                        {flyer ? (
                          <img src={flyer} alt={`${event.headline} — event artwork`} loading="lazy" decoding="async" />
                        ) : (
                          <img className="logo" src="/images/club-logo.png" alt="CLAW word-mark" loading="lazy" decoding="async" />
                        )}
                      </div>
                      <div className="club-past-body">
                        <span className="club-badge soon">Archived</span>
                        <h3>{event.headline}</h3>
                        <p>{event.weekday} {event.longDate} · {event.doorsLabel} to {event.endLabel}</p>
                        <p>{event.announcement || event.ticketNote || 'Kept in the CLAW archive.'}</p>
                        <Link className="club-link" to={event.path}>
                          View the night <ArrowRight aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="club-past-empty club-reveal">
                Past nights appear here automatically once an event has taken place.
              </p>
            )}
          </div>
        </section>

        {/* 06 Reservations */}
        <section id="reserve" className="club-reserve">
          <div className="club-wrap">
            <div className="club-res-grid">
              <div className="club-reveal from-left">
                <p className="club-eyebrow">{content.visit.eyebrow}</p>
                <h2 className="club-h2">{content.visit.heading}</h2>
                <p className="club-lead" style={{ marginTop: 18 }}>
                  {content.visit.lead}
                </p>
                <div className="club-contact-list">
                  <a
                    href={waDirect}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('whatsapp_click', 'club_contact', primary?.id)}
                  >
                    <span className="ico" aria-hidden="true"><MessageCircle size={18} /></span>
                    <div><small>WhatsApp</small><span>{displayPhone(settings.whatsapp_number)}</span></div>
                  </a>
                  <a href={`mailto:${settings.email}`}>
                    <span className="ico" aria-hidden="true"><Mail size={18} /></span>
                    <div><small>Email</small><span>{settings.email}</span></div>
                  </a>
                  <a href={`tel:+${settings.whatsapp_number}`}>
                    <span className="ico" aria-hidden="true"><Phone size={18} /></span>
                    <div><small>Phone</small><span>{displayPhone(settings.whatsapp_number)}</span></div>
                  </a>
                  <div>
                    <span className="ico" aria-hidden="true"><Clock size={18} /></span>
                    <div><small>Hours</small><span>{content.visit.hoursText}</span></div>
                  </div>
                </div>
              </div>

              <form className="club-form club-reveal from-right" id="club-reserveForm" noValidate onSubmit={submitReserve}>
                <h3>Reservation request</h3>
                <p>This is a request, not a confirmed booking. It opens WhatsApp with your details — the team confirms availability by WhatsApp reply.</p>
                <div className="club-f-row">
                  <div className={`club-field ${invalid.name ? 'invalid' : ''}`}>
                    <label htmlFor="club-rName">Name</label>
                    <input
                      id="club-rName"
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your name"
                      value={draft.name}
                      onChange={(e) => {
                        setDraft((d) => ({ ...d, name: e.target.value }));
                        if (invalid.name) setInvalid((v) => ({ ...v, name: false }));
                      }}
                      required
                      aria-describedby={invalid.name ? 'club-rName-error' : undefined}
                    />
                    <span id="club-rName-error" className="club-err" aria-live="polite">
                      {invalid.name ? 'Please tell us your name.' : ''}
                    </span>
                  </div>
                  <div className="club-field">
                    <label htmlFor="club-rPhone">Phone (optional)</label>
                    <input
                      id="club-rPhone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+94 …"
                      value={draft.phone}
                      onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                      aria-describedby="club-rPhone-help"
                    />
                    <small id="club-rPhone-help" className="club-hint">
                      e.g. +94 706 633 633
                    </small>
                  </div>
                </div>
                <div className="club-f-row">
                  <div className={`club-field ${invalid.date ? 'invalid' : ''}`}>
                    <label htmlFor="club-rDate">Date</label>
                    <input
                      id="club-rDate"
                      name="date"
                      type="date"
                      min={colomboToday()}
                      value={draft.date}
                      onChange={(e) => {
                        setDraft((d) => ({ ...d, date: e.target.value }));
                        if (invalid.date) setInvalid((v) => ({ ...v, date: false }));
                      }}
                      required
                      aria-describedby={invalid.date ? 'club-rDate-error' : undefined}
                    />
                    <span id="club-rDate-error" className="club-err" aria-live="polite">
                      {invalid.date ? 'Please choose a date.' : ''}
                    </span>
                  </div>
                  <div className="club-field">
                    <label htmlFor="club-rTime">Arrival time</label>
                    <select
                      id="club-rTime"
                      name="time"
                      value={draft.time}
                      onChange={(e) => setDraft((d) => ({ ...d, time: e.target.value }))}
                    >
                      {ARRIVAL_TIMES.map((time) => (
                        <option key={time}>{time}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="club-field">
                  <label htmlFor="club-rGuests">Guests</label>
                  <select
                    id="club-rGuests"
                    name="guests"
                    value={draft.guests}
                    onChange={(e) => setDraft((d) => ({ ...d, guests: e.target.value }))}
                  >
                    {GUEST_OPTIONS.map((guests) => (
                      <option key={guests}>{guests}</option>
                    ))}
                  </select>
                </div>
                <div className="club-field">
                  <span className="lbl" id="club-areaLabel">Where would you like to sit?</span>
                  <div className="club-seg" role="radiogroup" aria-labelledby="club-areaLabel">
                    {AREAS.map((area, i) => (
                      <span key={area} style={{ display: 'contents' }}>
                        <input
                          type="radio"
                          name="area"
                          id={`club-area-${i}`}
                          value={area}
                          checked={draft.area === area}
                          onChange={() => setDraft((d) => ({ ...d, area }))}
                          aria-checked={draft.area === area}
                        />
                        <label htmlFor={`club-area-${i}`}>{area}</label>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="club-field">
                  <label htmlFor="club-rNotes">Occasion or notes (optional)</label>
                  <textarea
                    id="club-rNotes"
                    name="notes"
                    rows={2}
                    placeholder="Birthday, bachelorette, dietary needs, a favourite table…"
                    value={draft.notes}
                    onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
                  />
                </div>
                <button type="submit" className="club-btn club-btn-gold" disabled={savingReservation}>
                  {savingReservation ? 'Saving request…' : 'Send request on WhatsApp'} <ArrowRight aria-hidden="true" />
                </button>
                <div className="club-form-foot">
                  <span>No payment is taken here.</span>
                  <a href="#" id="club-emailFallback" onClick={emailReserve}>Prefer email? Send the request instead</a>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* 07 Visit + FAQ */}
        <section id="visit">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div className="club-reveal">
                <p className="club-eyebrow">07 — Visit</p>
                <h2 className="club-h2">Hiriketiya, <em>Sri Lanka.</em></h2>
              </div>
              <p className="club-lead club-reveal" style={delayStyle(0.15)}>
                A horseshoe bay on the island&apos;s south coast. Look for the gold-lit wave facade — the entrance is up
                the spiral staircase, under the CLAW sign.
              </p>
            </div>
            <div className="club-visit-grid">
              <div className="club-vcard photo club-reveal from-left">
                <img src="/images/club-wave.webp" alt="CLAW's golden wave-shaped facade and spiral staircase at night" loading="lazy" decoding="async" />
                <div className="club-vcard-body">
                  <h3>The golden wave</h3>
                  <p>Sculpted in gold and lit from within — you&apos;ll know it when you see it.</p>
                </div>
              </div>
              <div className="club-vcard info club-reveal">
                <ul>
                  <li><small>Address</small><span>{settings.location_label}</span></li>
                  <li>
                    <small>WhatsApp / Phone</small>
                    <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
                  </li>
                  <li><small>Email</small><a href={`mailto:${settings.email}`}>{settings.email}</a></li>
                  <li>
                    <small>Tickets</small>
                    <a href={ticketsBase} target="_blank" rel="noopener noreferrer" onClick={() => track('ticket_click', 'club_visit', primary?.id)}>
                      mytickets.lk/events/claw-nightclub-hiriketiya
                    </a>
                  </li>
                  <li><small>Hours</small><span>Vary by event — ask on WhatsApp for tonight&apos;s timings.</span></li>
                </ul>
              </div>
              <div className="club-vcard map club-reveal from-right" style={delayStyle(0.15)}>
                <svg className="club-rings" viewBox="0 0 400 400" aria-hidden="true">
                  <circle className="club-ring" cx="200" cy="200" r="190" />
                  <circle className="club-ring" cx="200" cy="200" r="190" />
                  <circle className="club-ring" cx="200" cy="200" r="190" />
                  <circle cx="200" cy="200" r="120" fill="none" stroke="rgba(212,175,90,.18)" />
                  <circle cx="200" cy="200" r="60" fill="none" stroke="rgba(212,175,90,.18)" />
                </svg>
                <div className="club-vcard-body">
                  <div className="pin" aria-hidden="true" />
                  <h3>CLAW Hiriketiya</h3>
                  <p>South Coast · Sri Lanka</p>
                  <a
                    className="club-btn club-btn-ghost"
                    href={settings.map_url || MAPS_FALLBACK}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('map_click', 'club_map', primary?.id)}
                  >
                    <MapPin aria-hidden="true" /> Open in Google Maps
                  </a>
                </div>
              </div>
            </div>

            <h3 className="club-faq-title club-reveal">Questions, answered.</h3>
            <div className="club-faq">
              {faqs.map((faq, i) => {
                const open = openFaq === i;
                return (
                  <div key={faq.q} className="club-faq-item club-reveal">
                    <button
                      type="button"
                      className="club-faq-q"
                      aria-expanded={open}
                      aria-controls={`club-faq-a-${i}`}
                      id={`club-faq-q-${i}`}
                      onClick={() => setOpenFaq(open ? null : i)}
                    >
                      <span>{faq.q}</span>
                      <span className="ic" aria-hidden="true" />
                    </button>
                    <div
                      className={`club-faq-a ${open ? 'open' : ''}`}
                      id={`club-faq-a-${i}`}
                      role="region"
                      aria-labelledby={`club-faq-q-${i}`}
                      aria-hidden={!open}
                    >
                      <div><p>{faq.a}</p></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="club-footer">
        <div className="club-wrap">
          <div className="club-f-grid">
            <div className="club-f-brand">
              <p className="club-eyebrow">Hiriketiya</p>
              <img src="/images/club-logo.png" alt="CLAW word-mark" loading="lazy" decoding="async" />
              <div className="tag">Restaurant · Lounge · Club</div>
              <p>By day, follow the waves. By night, follow the crab.</p>
            </div>
            <div className="club-f-col">
              <h4>Explore</h4>
              <a href="#next">Next Night</a>
              <a href="#experience">Experience</a>
              <a href="#tickets">Tickets &amp; VIP</a>
              <a href="#gallery">Gallery</a>
              <a href="#past">Past nights</a>
              <a href="#reserve">Reservations</a>
              <a href="#visit">Visit</a>
            </div>
            <div className="club-f-col">
              <h4>Contact</h4>
              <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
              <a href={`mailto:${settings.email}`}>{settings.email}</a>
              <span>{settings.location_label}</span>
            </div>
            <div className="club-f-col">
              <h4>Tickets</h4>
              <a href={ticketsBase} target="_blank" rel="noopener noreferrer" onClick={() => track('ticket_click', 'club_footer', primary?.id)}>
                mytickets.lk
              </a>
              <span>Official ticketing partner</span>
              <Link to="/#past">All CLAW nights</Link>
              <Link to="/staff">Staff desk</Link>
            </div>
          </div>
          <div className="club-f-bottom">
            <span>© 2027 CLAW Hiriketiya. Restaurant · Lounge · Club.</span>
            <span>Photography &amp; film: CLAW Hiriketiya · Please enjoy responsibly.</span>
            <a href="#top">Back to top ↑</a>
          </div>
        </div>
      </footer>

      <button
        type="button"
        className={`club-totop ${showTop ? 'show' : ''}`}
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        <ArrowUp size={17} aria-hidden="true" />
      </button>

      {/* Mobile action bar */}
      <div className="club-bar" aria-label="Quick actions">
        {primary?.ticketsOnSale ? (
          <a
            className="club-btn club-btn-gold"
            href={ticketUrl(primary, 'club_bar')}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('ticket_click', 'club_bar', primary.id)}
          >
            Tickets
          </a>
        ) : (
          <a className="club-btn club-btn-gold" href="#tickets">Tickets</a>
        )}
        <a className="club-btn club-btn-ghost" href="#reserve">Reserve a table</a>
      </div>

      {/* Gallery lightbox */}
      {galleryItem && lightbox !== null && (
        <div className="club-lb" role="dialog" aria-modal="true" aria-label="Gallery viewer">
          <div className="club-lb-top">
            <span className="club-lb-cap" aria-live="polite">{galleryItem.cap}</span>
            <span className="club-lb-count" aria-live="polite">{lightbox + 1} / {galleryItems.length}</span>
            <button ref={closeLbRef} type="button" className="club-lb-close" aria-label="Close gallery viewer" onClick={() => setLightbox(null)}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="club-lb-stage">
            <img src={galleryItem.img} alt={galleryItem.cap} loading="lazy" decoding="async" />
          </div>
          <button type="button" className="club-lb-btn club-lb-prev" aria-label="Previous image" onClick={() => setLightbox((lightbox - 1 + galleryItems.length) % galleryItems.length)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" className="club-lb-btn club-lb-next" aria-label="Next image" onClick={() => setLightbox((lightbox + 1) % galleryItems.length)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className={`club-toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">
        {toast && <><b>{toast.title}</b> {toast.text}</>}
      </div>
    </div>
  );
}
