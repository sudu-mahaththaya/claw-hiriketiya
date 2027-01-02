import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  Minus,
  Plus,
  Ticket,
  X,
} from 'lucide-react';
import type { EventItem, Settings } from '../lib/types';
import { generalWhatsapp, ticketStatusCopy, ticketUrl, whatsappLink } from '../lib/links';
import { track } from '../lib/api';
import { SiteFooter, SiteHeader, StickyBar, type ChromeLink, type ChromeMenuLink } from '../components/SiteChrome';

const labelCls = 'text-[13px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)]';
const btnPrimary = 'c-btn c-btn-gold min-h-[48px]';
const btnOutline = 'c-btn c-btn-ghost min-h-[48px]';
const darkPill = 'c-btn c-btn-ghost min-h-[48px]';

const NAV: readonly (readonly [string, string, string])[] = [
  ['01', 'Invitation', 'invitation'],
  ['02', 'The Night', 'night'],
  ['03', 'Artists', 'artists'],
  ['04', 'Tickets and Entry', 'tickets'],
  ['05', 'Archive', 'archive'],
  ['06', 'FAQ', 'faq'],
  ['07', 'Visit', 'visit'],
];

/**
 * Wrapper that animates children into view on scroll.
 * Respects the `delay` prop for staggered reveals.
 */
function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            io.disconnect();
          }
        }),
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${visible ? 'is-visible' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/**
 * Section heading with numbered index and title.
 */
function SectionHead({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex items-baseline gap-4 border-t border-[var(--gold)] pt-5">
      <span className="font-display text-lg italic text-[var(--gold)]">{index}</span>
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.32em] text-[var(--deep-gold)]">{title}</h2>
    </div>
  );
}

/**
 * Checks if a source URL points to a video file.
 */
function isVideoSrc(src: string) {
  return /\.(mp4|webm|mov|ogg|m4v)(\?|$)/i.test(src);
}

type Plate = { src: string; alt: string; caption: string; muted?: boolean; placeholder?: string };

/**
 * Arch-shaped plate component for displaying gallery images.
 */
function ArchPlate({
  plate,
  caption,
  onOpen,
  eager = false,
}: {
  plate: Plate;
  caption: string;
  onOpen?: () => void;
  eager?: boolean;
}) {
  const inner = (
    <>
      <span className="block rounded-[18px] border border-[var(--gold)]/35 bg-[var(--paper-shadow)] p-3 sm:p-4">
        <span className="block aspect-[4/5] overflow-hidden rounded-[10px] bg-[var(--paper)]">
          {plate.src ? (
            isVideoSrc(plate.src) ? (
              <video
                src={plate.src}
                poster={undefined}
                muted
                playsInline
                loop
                preload="metadata"
                className={`h-full w-full object-contain ${plate.muted ? 'opacity-80 saturate-[0.35]' : ''}`}
              />
            ) : (
              <img
                src={plate.src}
                alt={plate.alt}
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : undefined}
                decoding="async"
                className={`h-full w-full object-contain ${plate.muted ? 'opacity-80 saturate-[0.35]' : ''}`}
              />
            )
          ) : (
            <span className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="font-display text-5xl font-light italic text-[var(--ember)] sm:text-6xl">
                {plate.placeholder || 'CLAW'}
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)]">
                Artwork to be announced
              </span>
            </span>
          )}
        </span>
      </span>
      <span className="mt-4 block text-center text-[13px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)] [overflow-wrap:anywhere]">
        {caption}
      </span>
    </>
  );
  if (!onOpen) return <figure className="m-0">{inner}</figure>;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open larger view: ${plate.alt}`}
      className="poster-lift block w-full cursor-pointer text-left"
    >
      {inner}
    </button>
  );
}

/**
 * Rotating badge displaying an event date.
 */
function RotatingBadge({ date }: { date: string }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-5 right-2 z-10 h-28 w-28 sm:-right-5 sm:h-32 sm:w-32"
    >
      <div className="relative h-full w-full rounded-full border border-[var(--gold)] bg-[var(--paper)]">
        <svg viewBox="0 0 120 120" className="badge-spin h-full w-full">
          <defs>
            <path id="badge-circle" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
          </defs>
          <text
            className="fill-[var(--ink)]"
            style={{ fontSize: '10.5px', letterSpacing: '2.6px', fontFamily: 'Jost, sans-serif', fontWeight: 500 }}
          >
            <textPath href="#badge-circle">CLAW HIRIKETIYA - DANCE CLUB - NIGHTCLUB - </textPath>
          </text>
        </svg>
        <span className="font-display absolute inset-0 flex items-center justify-center text-sm italic text-[var(--gold)]">
          {date}
        </span>
      </div>
    </div>
  );
}

/**
 * Hook that computes a live countdown to an event's start/end.
 * Returns days, hours, minutes, seconds remaining.
 */
function useCountdown(startsAt: string, endsAt: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startsAt, endsAt]);
  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);
  if (now >= end) return { state: 'after' as const, parts: [0, 0, 0, 0] };
  if (now >= start) return { state: 'during' as const, parts: [0, 0, 0, 0] };
  const diff = Math.max(0, Math.floor((start - now) / 1000));
  return {
    state: 'before' as const,
    parts: [Math.floor(diff / 86400), Math.floor((diff % 86400) / 3600), Math.floor((diff % 3600) / 60), diff % 60],
  };
}

/**
 * Appends 'PM' to a time value if it lacks an AM/PM suffix.
 */
function withPeriod(value: string): string {
  const clean = value.trim();
  if (!clean) return '';
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

/**
 * Formats an ISO date into an iCalendar-compatible timestamp.
 */
function icsStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Extracts initials from a person's name for avatar display.
 */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CLAW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type PublicSiteProps = {
  settings: Settings;
  event: EventItem;
  upcoming: EventItem[];
  archive: EventItem[];
  variant?: 'home' | 'event';
};

/**
 * Main public site component rendering the venue landing page.
 * Displays hero, experience, tickets, gallery, and visit sections.
 */
export default function PublicSite({ settings, event, archive, variant = 'home' }: PublicSiteProps) {
  const archived = event.archived;
  const onSale = event.ticketsOnSale && !archived;
  const ticketCopy = ticketStatusCopy(event);

  const [entryOpen, setEntryOpen] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [groupSize, setGroupSize] = useState(4);
  const [vipName, setVipName] = useState('');
  const [activeSection, setActiveSection] = useState('invitation');
  const [showSticky, setShowSticky] = useState(false);
  const [nearFooter, setNearFooter] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const overlayCloseRef = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const countdown = useCountdown(event.startsAt, event.endsAt);
  const anyOverlay = entryOpen || lightbox !== null;

  const waGeneral = generalWhatsapp(settings, event);
  const menuLinks: ChromeMenuLink[] = [
    ...NAV.map(([num, label, id]) => ({ num, label, href: `#${id}` })),
    { num: '08', label: 'The Club', href: '/club' },
  ];
  const desktopLinks: ChromeLink[] = [
    { label: 'Artists', href: '#artists' },
    { label: 'Events', href: '/events' },
    { label: 'The Club', href: '/club' },
    { label: 'FAQ', href: '#faq' },
    { label: 'Visit', href: '#visit' },
  ];

  /* Plates: hero, artist flyers and the archived gallery, shared by the page and the lightbox. */
  const heroSrc = event.heroImage || event.artists.find((artist) => artist.flyer)?.flyer || '';
  const heroCaption = `CLAW HIRIKETIYA - ${event.day} ${event.month.toUpperCase()} ${event.year}`;
  const heroPlate: Plate = {
    src: heroSrc,
    alt: `${event.headline} artwork, CLAW Hiriketiya, ${event.longDate}`,
    caption: heroCaption,
    placeholder: 'CLAW',
  };
  const artistCaptions = event.artists.map(
    (artist) => `${artist.name} - ${artist.setTime ? artist.setTime.toUpperCase() : 'SET TIME TBA'}`,
  );

  const plates = useMemo<Plate[]>(() => {
    const list: Plate[] = [];
    const seen = new Set<string>();
    const add = (plate: Plate) => {
      if (!plate.src || seen.has(plate.src)) return;
      seen.add(plate.src);
      list.push(plate);
    };
    add(heroPlate);
    event.artists.forEach((artist, i) => {
      if (artist.flyer) {
        add({
          src: artist.flyer,
          alt: `${artist.name} flyer, CLAW Hiriketiya, ${event.longDate}`,
          caption: artistCaptions[i],
          muted: archived,
        });
      }
    });
    archive.forEach((past) =>
      past.gallery.forEach((item) =>
        add({ src: item.src, alt: item.alt, caption: item.caption, muted: true }),
      ),
    );
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event, archive, archived]);

  const archiveGallery = useMemo(() => {
    const items: { src: string; caption: string; alt: string }[] = [];
    const seen = new Set<string>();
    archive.forEach((past) =>
      past.gallery.forEach((item) => {
        if (seen.has(item.src)) return;
        seen.add(item.src);
        items.push({ src: item.src, caption: item.caption, alt: item.alt });
      }),
    );
    return items;
  }, [archive]);

  const openLightboxAt = (index: number) => {
    if (index < 0 || index >= plates.length) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setLightbox(index);
  };
  const openPlate = (src: string) => openLightboxAt(plates.findIndex((plate) => plate.src === src));

  const openEntry = () => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setEntryOpen(true);
  };
  const closeEntry = useCallback(() => {
    setEntryOpen(false);
    window.requestAnimationFrame(() => returnFocusRef.current?.focus?.());
  }, []);
  const closeLightbox = useCallback(() => {
    setLightbox(null);
    window.requestAnimationFrame(() => returnFocusRef.current?.focus?.());
  }, []);

  /* SEO: the server injects the same tags for crawlers; this keeps client-side navigation in sync. */
  useEffect(() => {
    document.title = archived
      ? `Archive - ${event.headline} | CLAW Hiriketiya`
      : `CLAW Hiriketiya | ${event.headline} - ${event.shortDate}`;
    const setMeta = (name: string, content: string, prop = false) => {
      const selector = prop ? `meta[property="${name}"]` : `meta[name="${name}"]`;
      let el = document.head.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(prop ? 'property' : 'name', name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    const description = archived
      ? `Past night at CLAW Hiriketiya: ${event.headline}, ${event.longDate}. Flyers and details are kept in the archive.`
      : `CLAW Hiriketiya, dance club and nightclub in Hiriketiya, Sri Lanka. ${event.headline}, ${event.weekday} ${event.longDate}, ${event.doorsLabel} to ${event.endLabel}.${onSale ? ' Tickets via MyTickets.lk.' : ''}`;
    setMeta('description', description);
    setMeta('og:title', document.title, true);
    setMeta('og:description', description, true);
    setMeta('og:type', 'website', true);
  }, [archived, event, onSale]);

  /* Active section for the desktop index rail. */
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActiveSection(entry.target.id)),
      { rootMargin: '-38% 0px -55% 0px' },
    );
    NAV.forEach(([, , id]) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  /* Mobile sticky bar: show after the hero, hide near the footer. */
  useEffect(() => {
    const onScroll = () => setShowSticky(window.scrollY > window.innerHeight * 0.85);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    let io: IntersectionObserver | null = null;
    const footer = document.getElementById('visit');
    if (footer && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => entries.forEach((entry) => setNearFooter(entry.isIntersecting)),
        { rootMargin: '0px 0px -10% 0px' },
      );
      io.observe(footer);
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      io?.disconnect();
    };
  }, []);

  /* Overlay focus, escape key, scroll lock and lightbox arrows. */
  useEffect(() => {
    if (!anyOverlay) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => overlayCloseRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightbox !== null) closeLightbox();
        else closeEntry();
      }
      if (lightbox !== null && plates.length > 0) {
        if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % plates.length));
        if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + plates.length) % plates.length));
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [anyOverlay, lightbox, plates.length, closeEntry, closeLightbox]);

  const onTouchStart = (e: TouchEvent) => {
    touchX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (touchX.current === null || lightbox === null || plates.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (dx < -40) setLightbox((lightbox + 1) % plates.length);
    if (dx > 40) setLightbox((lightbox - 1 + plates.length) % plates.length);
    touchX.current = null;
  };

  /* Night timeline and set-time line. */
  const timeline = useMemo(() => {
    const items: { time: string; note: string; ember?: boolean }[] = [
      { time: event.doorsLabel, note: 'Doors' },
    ];
    if (event.dateKey !== event.date) {
      const midnight = Date.parse(`${event.date}T00:00:00+05:30`);
      if (midnight > Date.parse(event.startsAt) && midnight < Date.parse(event.endsAt)) {
        items.push({ time: 'Midnight', note: '', ember: true });
      }
    }
    const endHour = Number(event.endTime.split(':')[0] || 0);
    items.push({ time: event.endLabel, note: endHour >= 4 && endHour < 12 ? 'First Light' : 'Close' });
    return items;
  }, [event]);

  const setTimesLine = useMemo(() => {
    const artists = event.artists;
    if (artists.length === 0) return 'Set times TBA.';
    if (artists.every((artist) => artist.setTime)) {
      return `Set times: ${artists.map((artist) => `${artist.name} ${artist.setTime}`).join(' · ')}.`;
    }
    return 'Set times TBA.';
  }, [event.artists]);

  const nightItalic =
    event.artists.length === 0
      ? archived
        ? 'Kept on file.'
        : 'Lineup to be announced.'
      : event.artists.length === 1
        ? 'One selector.'
        : event.artists.length === 2
          ? 'Two selectors.'
          : 'Select selectors.';

  const announcementLine = `${event.announcement ? `${withPeriod(event.announcement)} ` : ''}${event.headline}.`;
  const locationParts = settings.location_label.split(',').map((part) => part.trim());
  const locationCity = locationParts[0] || 'Hiriketiya';
  const locationCountry = locationParts[locationParts.length - 1] || 'Sri Lanka';

  /* VIP WhatsApp message. */
  const vipMessage = `Hello CLAW, I want a VIP table for ${event.shortDate}. Group size: ${groupSize}.${
    vipName.trim() ? ` Name: ${vipName.trim()}` : ''
  }`;
  const vipUrl = whatsappLink(settings, vipMessage);

  /* Calendar links. */
  const calendarDescription = onSale
    ? `Tickets: ${ticketUrl(event, 'countdown')}`
    : `CLAW Hiriketiya, ${settings.location_label}`;
  const googleCalUrl =
    'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    `&text=${encodeURIComponent(`CLAW Hiriketiya - ${event.headline}`)}` +
    `&dates=${icsStamp(event.startsAt)}/${icsStamp(event.endsAt)}` +
    `&details=${encodeURIComponent(calendarDescription)}` +
    `&location=${encodeURIComponent(settings.location_label)}`;

  const downloadIcs = () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//theclaw.lk//CLAW Hiriketiya//EN',
      'BEGIN:VEVENT',
      `UID:claw-${event.slug}@theclaw.lk`,
      `DTSTAMP:${icsStamp(event.createdAt || event.startsAt)}`,
      `DTSTART:${icsStamp(event.startsAt)}`,
      `DTEND:${icsStamp(event.endsAt)}`,
      `SUMMARY:CLAW Hiriketiya - ${event.headline.replace(/[,;]/g, '')}`,
      `LOCATION:${settings.location_label.replace(/,/g, '\\,')}`,
      `DESCRIPTION:${calendarDescription.replace(/\n/g, '\\n')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `claw-hiriketiya-${event.dateKey}.ics`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    track('calendar_click', 'countdown', event.id);
  };

  const entryRules = event.entryRules.length ? event.entryRules : ['Please check your ticket or WhatsApp to confirm.'];
  const ticketHref = (placement: string) => ticketUrl(event, placement);
  const overlayShell =
    'fixed inset-0 z-50 overflow-y-auto bg-black/80 px-4 pb-6 pt-[max(1rem,var(--safe-area-inset-top))]';

  return (
    <div
      className="min-h-screen overflow-x-clip bg-[var(--paper)] text-[var(--ink)]"
      style={{ boxSizing: 'border-box' }}
    >
      {/* Side index rail (wide screens) */}
      <div className="fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-4 xl:flex">
        {NAV.map(([num, name, id]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-label={`${num} ${name}`}
            aria-current={activeSection === id ? 'true' : undefined}
            className={`font-display text-sm italic transition-colors ${
              activeSection === id ? 'text-[var(--ember)]' : 'text-[var(--deep-gold)] hover:text-[var(--ink)]'
            }`}
          >
            {num}
          </a>
        ))}
      </div>

      <SiteHeader
        settings={settings}
        event={event}
        ticketsOnSale={onSale}
        ticketHref={ticketHref('header')}
        headerPlacement="header"
        desktopLinks={desktopLinks}
        menuLinks={menuLinks}
      />

      <main id="club-main" className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        {/* 01 Invitation / Hero */}
        <section id="invitation" aria-labelledby="hero-heading" className="pb-20 pt-10 sm:pt-16">
          <div className="grid min-w-0 gap-14 lg:grid-cols-12 lg:gap-8">
            <div className="min-w-0 lg:col-span-7">
              <Reveal>
                <p className={labelCls}>
                  01 — {archived ? 'From the archive' : 'You are invited'} - Dance club and nightclub
                </p>
                <h1
                  id="hero-heading"
                  className="mt-6 text-[13px] font-bold uppercase tracking-[0.34em] text-[var(--ink)]"
                >
                  CLAW Hiriketiya
                </h1>
                <p
                  aria-hidden="true"
                  className="font-display mt-4 font-light leading-[0.92] text-[clamp(3.7rem,13.5vw,9.5rem)]"
                >
                  <span className="block text-[var(--ember)]">{event.day}</span>
                  <span
                    className={`block whitespace-nowrap italic ${archived ? 'text-[var(--ink)]' : 'headline-sheen'}`}
                  >
                    {event.month}
                  </span>
                  <span className="block">{event.year}</span>
                </p>
                <p className="sr-only">
                  {event.weekday} {event.longDate}
                </p>
                <p className="font-display mt-8 max-w-xl text-2xl italic leading-snug sm:text-3xl [overflow-wrap:anywhere]">
                  {announcementLine}
                </p>
                <p className="mt-5 text-[13px] font-semibold uppercase tracking-[0.26em] text-[var(--deep-gold)]">
                  {event.weekday} - {event.doorsLabel} to {event.endLabel} - {settings.location_label}
                </p>
                <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  {onSale ? (
                    <a
                      href={ticketHref('hero')}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('ticket_click', 'hero', event.id)}
                      className={`${btnPrimary} min-h-[56px] w-full sm:w-auto`}
                    >
                      Get Tickets <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  ) : (
                    <span
                      className={`inline-flex min-h-[56px] w-full items-center justify-center rounded-full border border-[var(--ember)] px-7 py-3 text-[13px] font-semibold uppercase tracking-[0.18em] text-[var(--ember)] sm:w-auto`}
                    >
                      {ticketCopy.label}
                    </span>
                  )}
                  {archived ? (
                    <>
                      <a href="#archive" className={`${btnOutline} min-h-[56px] w-full sm:w-auto`}>
                        View the archive
                      </a>
                      <a
                        href={waGeneral}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('whatsapp_click', 'hero_whatsapp', event.id)}
                        className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 text-[13px] font-semibold uppercase tracking-[0.18em] underline decoration-[var(--gold)] underline-offset-8 hover:text-[var(--ember)] sm:w-auto sm:px-3"
                      >
                        WhatsApp us <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    </>
                  ) : (
                    <a href="#vip" className={`${btnOutline} min-h-[56px] w-full sm:w-auto`}>
                      WhatsApp VIP
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={openEntry}
                    className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 text-[13px] font-semibold uppercase tracking-[0.18em] underline decoration-[var(--gold)] underline-offset-8 hover:text-[var(--ember)] sm:w-auto sm:px-3"
                  >
                    Entry rules
                  </button>
                </div>
                {!archived && (
                  <p className="mt-6 text-sm text-[var(--deep-gold)]">
                    {withPeriod(ticketCopy.note)} {setTimesLine}
                  </p>
                )}
                {archived && (
                  <p className="mt-6 text-sm text-[var(--deep-gold)]">
                    This night has passed. Flyers and details stay on file below.
                  </p>
                )}
              </Reveal>
            </div>
            <div className="min-w-0 lg:col-span-5 lg:pt-24">
              <Reveal delay={120}>
                <div className="relative mx-auto mb-10 max-w-md lg:max-w-none">
                  <ArchPlate
                    plate={{ ...heroPlate, muted: archived }}
                    caption={heroCaption}
                    eager
                    onOpen={heroSrc ? () => openPlate(heroSrc) : undefined}
                  />
                  <RotatingBadge date={`${event.day}.${event.dateKey.slice(5, 7)}`} />
                </div>
              </Reveal>
            </div>
          </div>

          {/* Countdown strip */}
          <Reveal className="mt-16">
            <div className="border-y border-[var(--gold)] py-10">
              <p className={`${labelCls} text-center`}>RSVP — The countdown</p>
              {countdown.state === 'before' ? (
                <div
                  className="mt-6 flex flex-wrap items-start justify-center gap-x-3 gap-y-4 sm:gap-x-6"
                  role="timer"
                  aria-label={`Countdown to ${event.weekday} ${event.longDate}, ${event.doorsLabel} Sri Lanka time`}
                >
                  {countdown.parts.map((value, i) => (
                    <div key={i} className="flex items-start gap-3 sm:gap-6">
                      <div className="text-center">
                        <span
                          className={`font-display block font-light tabular-nums leading-none text-[clamp(2.6rem,9vw,5.5rem)] ${
                            i === 3 ? 'text-[var(--ember)]' : ''
                          }`}
                        >
                          {String(value).padStart(2, '0')}
                        </span>
                        <span className="mt-2 block text-[13px] font-semibold uppercase tracking-[0.3em] text-[var(--deep-gold)]">
                          {['Days', 'Hours', 'Minutes', 'Seconds'][i]}
                        </span>
                      </div>
                      {i < 3 && (
                        <span aria-hidden="true" className="font-display mt-3 text-3xl text-[var(--gold)] sm:mt-5">
                          ·
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-display mt-6 text-center text-3xl italic sm:text-4xl">
                  {countdown.state === 'during'
                    ? `Now open - until ${event.endLabel}`
                    : 'This night has passed - see the archive'}
                </p>
              )}
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
                {onSale && (
                  <a
                    href={ticketHref('countdown')}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('ticket_click', 'countdown', event.id)}
                    className={`${btnPrimary} w-full sm:w-auto`}
                  >
                    Get Tickets <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                )}
                {!archived && countdown.state === 'before' && (
                  <>
                    <a
                      href={googleCalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('calendar_click', 'countdown', event.id)}
                      className={`${btnOutline} w-full sm:w-auto`}
                    >
                      <CalendarPlus size={16} aria-hidden="true" /> Add to Calendar
                    </a>
                    <button type="button" onClick={downloadIcs} className={`${btnOutline} w-full sm:w-auto`}>
                      <Download size={16} aria-hidden="true" /> Calendar file (.ics)
                    </button>
                  </>
                )}
                {archived && (
                  <>
                    <a href="#archive" className={`${btnPrimary} w-full sm:w-auto`}>
                      View the archive <ArrowRight size={16} aria-hidden="true" />
                    </a>
                    <Link to="/events" className={`${btnOutline} w-full sm:w-auto`}>
                      All past nights
                    </Link>
                  </>
                )}
              </div>
            </div>
          </Reveal>
        </section>

        {/* 02 The Night */}
        <section id="night" aria-labelledby="night-heading" className="py-16 sm:py-24">
          <SectionHead index="02" title="The Night" />
          <div className="mt-12 grid min-w-0 gap-12 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-5">
              <div className="lg:sticky" style={{ top: 'calc(var(--safe-area-inset-top) + 6rem)' }}>
                <Reveal>
                  <h2
                    id="night-heading"
                    className="font-display font-light leading-[1.02] text-[clamp(2.6rem,7vw,4.8rem)]"
                  >
                    One night.
                    <br />
                    <span className="italic">{nightItalic}</span>
                  </h2>
                </Reveal>
              </div>
            </div>
            <div className="min-w-0 lg:col-span-7">
              <Reveal>
                <p className="font-display max-w-2xl text-2xl font-light leading-relaxed sm:text-[1.7rem]">
                  CLAW is a dance club and nightclub in Hiriketiya, on Sri Lanka's south coast. Come from dinner, the
                  beach road, or your guesthouse — stay till first light.
                </p>
                <ol
                  className="mt-14 flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-0"
                  aria-label="Night timeline"
                >
                  {timeline.map((item, i) => (
                    <li key={`${item.time}-${i}`} className="flex items-center gap-4 sm:flex-1">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.ember ? 'bg-[var(--ember)]' : 'bg-[var(--gold)]'}`}
                      />
                      <span className="whitespace-nowrap">
                        <span className="font-display text-2xl italic">{item.time}</span>
                        {item.note && (
                          <span className="ml-2 text-[13px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">
                            {item.note}
                          </span>
                        )}
                      </span>
                      {i < timeline.length - 1 && (
                        <span aria-hidden="true" className="mx-4 hidden h-px flex-1 bg-[var(--gold)] sm:block" />
                      )}
                    </li>
                  ))}
                </ol>
                <dl className="mt-16 grid grid-cols-2 border-t border-[var(--gold)] lg:grid-cols-4">
                  {[
                    [settings.facebook_followers || '—', 'Facebook followers'],
                    [`${event.doorsLabel}–${event.endLabel}`, 'All night'],
                    [event.artists.length ? String(event.artists.length) : 'TBA', 'Artists'],
                    [locationCity, locationCountry],
                  ].map(([value, note], i) => (
                    <div
                      key={note}
                      className={`py-6 pr-4 ${i > 0 ? 'border-l border-[var(--gold)]/60 pl-4' : ''} ${
                        i === 2 ? 'max-lg:border-l-0 max-lg:pl-0' : ''
                      }`}
                    >
                      <dd className="font-display text-3xl font-light sm:text-4xl [overflow-wrap:anywhere]">{value}</dd>
                      <dt className="mt-2 text-[13px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">
                        {note}
                      </dt>
                    </div>
                  ))}
                </dl>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 03 Artists */}
        <section id="artists" aria-labelledby="artists-heading" className="py-16 sm:py-24">
          <SectionHead index="03" title="Artists" />
          <Reveal>
            {event.artists.length > 0 ? (
              <h2
                id="artists-heading"
                className="font-display mt-12 font-light leading-[1.02] text-[clamp(2.4rem,6.5vw,4.8rem)] [overflow-wrap:anywhere]"
              >
                {event.artists.map((artist, i) => (
                  <Fragment key={artist.id}>
                    {i > 0 && <span className="italic text-[var(--ember)]"> x </span>}
                    {artist.name}
                  </Fragment>
                ))}
              </h2>
            ) : (
              <h2
                id="artists-heading"
                className="font-display mt-12 font-light leading-[1.02] text-[clamp(2.6rem,7vw,4.8rem)]"
              >
                {archived ? 'On the record' : 'Lineup'} <span className="italic text-[var(--ember)]">{archived ? 'forever.' : 'to be announced.'}</span>
              </h2>
            )}
          </Reveal>
          {event.artists.length > 0 ? (
            <div className="mt-14 grid min-w-0 gap-14 md:grid-cols-12 md:gap-8">
              {event.artists.map((artist, i) => {
                const plate: Plate = artist.flyer
                  ? {
                      src: artist.flyer,
                      alt: `${artist.name} flyer, CLAW Hiriketiya, ${event.longDate}`,
                      caption: artistCaptions[i],
                      muted: archived,
                    }
                  : {
                      src: '',
                      alt: `${artist.name} artwork to be announced`,
                      caption: artistCaptions[i],
                      placeholder: initials(artist.name),
                      muted: archived,
                    };
                return (
                  <div
                    key={artist.id}
                    className={`min-w-0 ${
                      i % 2 === 0
                        ? `pr-8 md:col-span-5 md:pr-0 ${i > 0 ? 'md:mt-8' : ''}`
                        : 'pl-8 md:col-span-5 md:col-start-8 md:mt-24 md:pl-0'
                    }`}
                  >
                    <Reveal delay={i % 2 === 0 ? 0 : 120}>
                      <ArchPlate
                        plate={plate}
                        caption={artistCaptions[i]}
                        onOpen={artist.flyer ? () => openPlate(artist.flyer) : undefined}
                      />
                      {(artist.bio || artist.instagram) && (
                        <div className="mt-5 text-center">
                          {artist.bio && (
                            <p className="mx-auto max-w-sm text-sm leading-relaxed text-[var(--ink)]/75">{artist.bio}</p>
                          )}
                          {artist.instagram && (
                            <a
                              href={artist.instagram}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)] underline decoration-[var(--gold)] underline-offset-4 hover:text-[var(--ember)]"
                            >
                              Instagram <ArrowUpRight size={14} aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}
                    </Reveal>
                  </div>
                );
              })}
            </div>
          ) : (
            <Reveal className="mt-12">
              <p className="max-w-xl text-lg leading-relaxed text-[var(--ink)]/75">
                {archived
                  ? 'No lineup was saved for this night. The flyers on file are in the archive below.'
                  : 'The artists for this night have not been announced yet. Check back here or message us on WhatsApp.'}
              </p>
            </Reveal>
          )}
        </section>

        {/* 04 Tickets and Entry */}
        <section id="tickets" aria-labelledby="tickets-heading" className="py-16 sm:py-24">
          <SectionHead index="04" title="Tickets and Entry" />
          <Reveal className="mt-12">
            <div className="relative overflow-hidden rounded-[22px] border border-[var(--gold)]/35 bg-[var(--panel)] text-[var(--ink)]">
              <img
                src="/images/red-texture.webp"
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.12]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-[16px] border border-[var(--gold)]/25 sm:inset-4"
              />
              <div className="relative px-6 pb-14 pt-14 sm:px-12 sm:pt-16 lg:px-20">
                <h2
                  id="tickets-heading"
                  className="font-display text-center font-light leading-tight text-[clamp(2.2rem,6vw,4rem)]"
                >
                  Tickets <span className="italic text-[var(--gold)]">and</span> Entry
                </h2>
                <div className="mt-14 grid min-w-0 gap-12 lg:grid-cols-3 lg:gap-10">
                  {/* 01 Tickets */}
                  <div className="min-w-0 border-t border-[var(--gold)]/50 pt-8">
                    <p className="font-display text-lg italic text-[var(--gold)]">01</p>
                    <h3 className="mt-3 text-[13px] font-bold uppercase tracking-[0.3em]">
                      {archived ? 'Tickets closed' : ticketCopy.label}
                    </h3>
                    {onSale ? (
                      <>
                        <p className="mt-4 leading-relaxed text-[var(--ink)]/85">Book ahead on MyTickets.lk.</p>
                        <p className="mt-2 text-sm text-[var(--ink)]/70 [overflow-wrap:anywhere]">
                          {withPeriod(ticketCopy.note)}
                        </p>
                        <a
                          href={ticketHref('tickets_panel')}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('ticket_click', 'tickets_panel', event.id)}
                          className="c-btn c-btn-gold mt-7 min-h-[52px] w-full sm:w-auto"
                        >
                          Get Tickets <ArrowUpRight size={16} aria-hidden="true" />
                        </a>
                      </>
                    ) : archived ? (
                      <>
                        <p className="mt-4 leading-relaxed text-[var(--ink)]/85">This night has passed.</p>
                        <p className="mt-2 text-sm text-[var(--ink)]/70">
                          Tickets for this night are closed. Flyers and details stay in the archive.
                        </p>
                        <a href="#archive" className={`${darkPill} mt-7 w-full sm:w-auto`}>
                          View the archive <ArrowRight size={16} aria-hidden="true" />
                        </a>
                      </>
                    ) : (
                      <>
                        <p className="mt-4 leading-relaxed text-[var(--ink)]/85">{withPeriod(ticketCopy.note)}</p>
                        <p className="mt-2 text-sm text-[var(--ink)]/70">
                          Online ticket buttons are off for this night. Message us on WhatsApp if you have a question.
                        </p>
                        <a
                          href={waGeneral}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('whatsapp_click', 'tickets_panel_whatsapp', event.id)}
                          className={`${darkPill} mt-7 w-full sm:w-auto`}
                        >
                          Ask on WhatsApp <ArrowUpRight size={16} aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </div>

                  {/* 02 VIP Table */}
                  <div id="vip" className="min-w-0 scroll-mt-24 border-t border-[var(--gold)]/50 pt-8">
                    <p className="font-display text-lg italic text-[var(--gold)]">02</p>
                    <h3 className="mt-3 text-[13px] font-bold uppercase tracking-[0.3em]">VIP Table</h3>
                    {archived ? (
                      <>
                        <p className="mt-4 leading-relaxed text-[var(--ink)]/85">VIP tables for this night are closed.</p>
                        <p className="mt-2 text-sm text-[var(--ink)]/70">Message us on WhatsApp about the next CLAW night.</p>
                        <a
                          href={waGeneral}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('whatsapp_click', 'vip_archived_whatsapp', event.id)}
                          className={`${darkPill} mt-7 w-full sm:w-auto`}
                        >
                          WhatsApp us <ArrowUpRight size={16} aria-hidden="true" />
                        </a>
                      </>
                    ) : (
                      <>
                        <p className="mt-4 leading-relaxed text-[var(--ink)]/85">
                          Tell us your group size and we will take it from there on WhatsApp.
                        </p>
                        <div className="mt-6 flex items-center gap-4">
                          <span
                            id="group-size-label"
                            className="text-[13px] font-medium uppercase tracking-[0.24em] text-[var(--ink)]/70"
                          >
                            Group size
                          </span>
                          <div className="flex items-center gap-2" role="group" aria-labelledby="group-size-label">
                            <button
                              type="button"
                              aria-label="Decrease group size"
                              disabled={groupSize <= 1}
                              onClick={() => setGroupSize((n) => Math.max(1, n - 1))}
                              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[var(--gold)] text-[var(--ink)] disabled:opacity-35"
                            >
                              <Minus size={18} aria-hidden="true" />
                            </button>
                            <span aria-live="polite" className="font-display w-10 text-center text-3xl tabular-nums">
                              {groupSize}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase group size"
                              disabled={groupSize >= 30}
                              onClick={() => setGroupSize((n) => Math.min(30, n + 1))}
                              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[var(--gold)] text-[var(--ink)] disabled:opacity-35"
                            >
                              <Plus size={18} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <label
                          htmlFor="vip-name"
                          className="mt-6 block text-[13px] font-semibold uppercase tracking-[0.24em] text-[var(--ink)]/70"
                        >
                          Name (optional)
                        </label>
                        <input
                          id="vip-name"
                          type="text"
                          value={vipName}
                          onChange={(e) => setVipName(e.target.value)}
                          autoComplete="name"
                          placeholder="Your name"
                          maxLength={80}
                          className="mt-2 min-h-[52px] w-full rounded-[4px] border border-[var(--gold)]/60 bg-[var(--paper)] px-4 py-3 text-[var(--ink)] placeholder:text-[var(--ink)]/40"
                        />
                        <a
                          href={vipUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => track('vip_click', 'vip_table', event.id)}
                          className={`${darkPill} mt-6 w-full sm:w-auto`}
                        >
                          Send via WhatsApp <ArrowUpRight size={16} aria-hidden="true" />
                        </a>
                      </>
                    )}
                  </div>

                  {/* 03 Entry and Map */}
                  <div className="min-w-0 border-t border-[var(--gold)]/50 pt-8">
                    <p className="font-display text-lg italic text-[var(--gold)]">03</p>
                    <h3 className="mt-3 text-[13px] font-bold uppercase tracking-[0.3em]">Entry and Map</h3>
                    {event.doorNote && (
                      <p className="mt-4 leading-relaxed text-[var(--ink)]/85 [overflow-wrap:anywhere]">
                        {withPeriod(event.doorNote)}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-[var(--ink)]/70">
                      Area map - message us on WhatsApp to confirm the entrance
                    </p>
                    <div className="mt-7 flex flex-col gap-3">
                      <a
                        href={settings.map_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('map_click', 'tickets_panel_map', event.id)}
                        className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[var(--gold)]/60 px-7 py-3 text-[13px] font-bold uppercase tracking-[0.18em] text-[var(--ink)] transition-transform duration-300 hover:-translate-y-0.5"
                      >
                        <MapPin size={16} aria-hidden="true" /> Open map
                      </a>
                      <a
                        href={waGeneral}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('whatsapp_click', 'tickets_panel_whatsapp', event.id)}
                        className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-[var(--gold)]/60 px-7 py-3 text-[13px] font-bold uppercase tracking-[0.18em] text-[var(--ink)] transition-transform duration-300 hover:-translate-y-0.5"
                      >
                        WhatsApp <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={openEntry}
                        className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 px-7 py-3 text-[13px] font-bold uppercase tracking-[0.18em] text-[var(--gold)] underline decoration-[var(--gold)] underline-offset-8"
                      >
                        Entry rules
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 05 Archive */}
        <section id="archive" aria-labelledby="archive-heading" className="relative scroll-mt-20 py-16 sm:py-24">
          <img
            src="/images/red-texture.webp"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.06]"
          />
          <div className="relative">
            <SectionHead index="05" title="Archive - Past Nights" />
            <Reveal>
              <h2
                id="archive-heading"
                className="font-display mt-12 font-light uppercase leading-[1.02] tracking-wide text-[clamp(2.4rem,7vw,4.6rem)]"
              >
                Archive <span className="italic normal-case text-[var(--ember)]">— past nights</span>
              </h2>
            </Reveal>
            {archiveGallery.length > 0 ? (
              <div
                className="archive-strip mt-14 flex snap-x snap-mandatory gap-8 overflow-x-auto pb-4"
                aria-label="Archived CLAW flyers, swipe horizontally"
              >
                {archiveGallery.map((item) => (
                  <div key={item.src} className="w-[78vw] max-w-sm shrink-0 snap-start sm:w-[22rem]">
                    <ArchPlate
                      plate={{ src: item.src, alt: item.alt, caption: item.caption, muted: true }}
                      caption={item.caption}
                      onOpen={() => openPlate(item.src)}
                    />
                  </div>
                ))}
                <div className="flex w-44 shrink-0 snap-start flex-col justify-center gap-4">
                  <p className="font-display text-xl italic text-[var(--deep-gold)]">Past nights, kept on file.</p>
                  <Link
                    to="/events"
                    className="inline-flex min-h-[44px] items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--ink)] underline decoration-[var(--gold)] underline-offset-4"
                  >
                    All nights <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <Reveal className="mt-12">
                <div className="rounded-[22px] border border-dashed border-[var(--gold)]/50 px-8 pb-12 pt-16 text-center">
                  <p className="font-display text-2xl font-light italic text-[var(--deep-gold)] sm:text-3xl">
                    Past nights will be kept here.
                  </p>
                  <p className="mt-3 text-sm text-[var(--deep-gold)]">
                    Flyers move into the archive automatically after each night ends.
                  </p>
                </div>
              </Reveal>
            )}
          </div>
        </section>

        {/* 06 FAQ */}
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-20 py-16 sm:py-24">
          <SectionHead index="06" title="FAQ" />
          <Reveal>
            <h2
              id="faq-heading"
              className="font-display mt-12 font-light leading-[1.02] text-[clamp(2.6rem,7vw,4.8rem)]"
            >
              Before <span className="italic">you come</span>
            </h2>
          </Reveal>
          {event.faqs.length > 0 ? (
            <div className="mt-12 border-t border-[var(--gold)]">
              {event.faqs.map((faq, i) => {
                const open = faqOpen === i;
                return (
                  <div key={faq.id} className="border-b border-[var(--gold)]/70">
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`faq-panel-${i}`}
                        id={`faq-button-${i}`}
                        onClick={() => setFaqOpen(open ? null : i)}
                        className="flex min-h-[64px] w-full items-center gap-5 py-4 text-left"
                      >
                        <span
                          className={`font-display text-base italic ${
                            open ? 'text-[var(--ember)]' : 'text-[var(--deep-gold)]'
                          }`}
                        >
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="font-display flex-1 text-xl font-light sm:text-2xl">{faq.question}</span>
                        <span
                          aria-hidden="true"
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--gold)] transition-transform duration-300 ${
                            open ? 'rotate-45' : ''
                          }`}
                        >
                          <Plus size={17} />
                        </span>
                      </button>
                    </h3>
                    {open && (
                      <div
                        id={`faq-panel-${i}`}
                        role="region"
                        aria-labelledby={`faq-button-${i}`}
                        className="whitespace-pre-line pb-7 pl-12 pr-4 sm:pl-14"
                      >
                        <p className="max-w-2xl leading-relaxed text-[var(--ink)]/85">{faq.answer}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <Reveal className="mt-10">
              <p className="text-lg text-[var(--ink)]/75">
                Questions about this night? Message us on WhatsApp and we will help.
              </p>
              <a
                href={waGeneral}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('whatsapp_click', 'faq_whatsapp', event.id)}
                className={`${btnOutline} mt-6`}
              >
                Ask on WhatsApp <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </Reveal>
          )}
        </section>
      </main>

      <SiteFooter
        settings={settings}
        event={event}
        ticketsOnSale={onSale}
        ticketHref={ticketHref('footer')}
        footerPlacement="footer"
      />

      <StickyBar
        event={event}
        ticketsOnSale={onSale}
        ticketHref={ticketHref('sticky')}
        waHref={waGeneral}
        visible={showSticky && !nearFooter && !anyOverlay}
        eventId={event.id}
      />

      {/* Entry rules modal */}
      {entryOpen && (
        <div className={overlayShell} role="dialog" aria-modal="true" aria-labelledby="entry-title">
          <div className="flex min-h-full items-center justify-center">
            <div className="w-full max-w-lg rounded-[22px] border border-[var(--gold)]/40 bg-[var(--panel)] px-6 pb-10 pt-10 sm:px-10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className={labelCls}>CLAW Hiriketiya</p>
                  <h2 id="entry-title" className="font-display mt-3 text-4xl font-light">
                    Entry <span className="italic">rules</span>
                  </h2>
                </div>
                <button
                  ref={overlayCloseRef}
                  type="button"
                  aria-label="Close entry rules"
                  onClick={closeEntry}
                  className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full border border-[var(--gold)]"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-8">
                {entryRules.map((rule, i) => (
                  <li key={`${i}-${rule}`} className="flex gap-4 border-b border-[var(--gold)]/50 py-4 last:border-b-0">
                    <span className="font-display italic text-[var(--ember)]">{String(i + 1).padStart(2, '0')}</span>
                    <span className="leading-relaxed">{rule}</span>
                  </li>
                ))}
              </ol>
              <a
                href={waGeneral}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('whatsapp_click', 'entry_modal_whatsapp', event.id)}
                className={`${btnOutline} mt-8 w-full`}
              >
                Ask on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox !== null && plates[lightbox] && (
        <div
          className={overlayShell}
          role="dialog"
          aria-modal="true"
          aria-label="Artwork viewer"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="flex min-h-full items-center justify-center">
            <figure className="m-0 w-full max-w-2xl">
              <div className="rounded-[18px] border border-[var(--gold)] bg-[var(--paper-shadow)] p-3 sm:p-4">
                <div className="flex items-center justify-center overflow-hidden rounded-[10px] bg-[var(--paper)]">
                  <img
                    src={plates[lightbox].src}
                    alt={plates[lightbox].alt}
                    loading="lazy"
                    decoding="async"
                    className={`max-h-[calc(100dvh-var(--safe-area-inset-top)-13rem)] w-auto max-w-full object-contain ${
                      plates[lightbox].muted ? 'opacity-85 saturate-[0.35]' : ''
                    }`}
                  />
                </div>
              </div>
              <figcaption className="mt-4 text-center text-[13px] font-semibold uppercase tracking-[0.28em] text-[var(--ink)] [overflow-wrap:anywhere]">
                {plates[lightbox].caption}
              </figcaption>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label="Previous artwork"
                  onClick={() => setLightbox((lightbox - 1 + plates.length) % plates.length)}
                  className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[var(--gold)] text-[var(--ink)]"
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </button>
                <button
                  ref={overlayCloseRef}
                  type="button"
                  aria-label="Close artwork viewer"
                  onClick={closeLightbox}
                  className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[var(--gold)] text-[var(--ink)]"
                >
                  <X size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next artwork"
                  onClick={() => setLightbox((lightbox + 1) % plates.length)}
                  className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[var(--gold)] text-[var(--ink)]"
                >
                  <ChevronRight size={22} aria-hidden="true" />
                </button>
              </div>
            </figure>
          </div>
        </div>
      )}
    </div>
  );
}

/* Empty site: no upcoming and no archived nights yet. */
/**
 * Fallback page shown when no event data is available.
 */
export function EmptySite({ settings }: { settings: Settings }) {
  const wa = generalWhatsapp(settings, null);
  return (
    <div className="flex min-h-screen flex-col bg-[var(--paper)] text-[var(--ink)]">
      <SiteHeader
        settings={settings}
        event={null}
        ticketsOnSale={false}
        ticketHref=""
        headerPlacement="header"
        desktopLinks={[
          { label: 'Events', href: '/events' },
          { label: 'The Club', href: '/club' },
          { label: 'FAQ', href: '/#faq' },
          { label: 'Visit', href: '/#visit' },
        ]}
        menuLinks={[
          { num: '01', label: 'Invitation', href: '/' },
          { num: '02', label: 'All nights', href: '/events' },
          { num: '03', label: 'The Club', href: '/club' },
        ]}
        brandHref="/"
      />
      <main id="club-main" className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 py-24 sm:px-8 lg:px-12">
        <p className={labelCls}>CLAW Hiriketiya — Dance club and nightclub</p>
        <h1 className="font-display mt-6 max-w-3xl font-light leading-[1.02] text-[clamp(2.8rem,8vw,6rem)]">
          The next night is <span className="italic text-[var(--ember)]">being prepared.</span>
        </h1>
        <p className="mt-8 max-w-xl text-lg leading-relaxed text-[var(--ink)]/75">
          No night is published right now. Message us on WhatsApp for the next date, or check back here soon.
        </p>
        <div className="mt-10">
          <a href={wa} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} min-h-[56px]`}>
            WhatsApp us <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
      </main>
      <SiteFooter settings={settings} event={null} ticketsOnSale={false} ticketHref="" footerPlacement="footer" />
    </div>
  );
}
