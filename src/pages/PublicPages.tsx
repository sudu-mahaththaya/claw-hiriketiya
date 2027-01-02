import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Ticket, X } from 'lucide-react';
import { ApiError, api, track } from '../lib/api';
import { generalWhatsapp, ticketStatusCopy, ticketUrl } from '../lib/links';
import type {
  EventItem,
  PublicEventResponse,
  PublicEventsResponse,
  PublicHome,
  Settings,
} from '../lib/types';
import PublicSite, { EmptySite } from './PublicSite';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';

const labelCls = 'text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)]';
const btnPrimary = 'c-btn c-btn-gold min-h-[48px]';
const btnOutline = 'c-btn c-btn-ghost min-h-[48px]';

/** Loading spinner shown while page data fetches. */
function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[var(--paper)] px-6 text-center text-[var(--ink)]">
      <img src="/images/club-logo.png" alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-8 w-auto object-contain" />
      <p className="font-display text-2xl font-light italic">Opening the invitation…</p>
      <span className="sr-only" role="status">
        Loading
      </span>
    </div>
  );
}

/**
 * Error state shown when a page fails to load.
 * Optionally includes a retry button and home link.
 */
function ErrorScreen({ message, onRetry, home = false }: { message: string; onRetry?: () => void; home?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[var(--paper)] px-6 text-center text-[var(--ink)]">
      <img src="/images/club-logo.png" alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-8 w-auto object-contain" />
      <p className="font-display max-w-lg text-3xl font-light leading-snug">
        {message}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        {onRetry && (
          <button type="button" onClick={onRetry} className={btnPrimary}>
            Try again
          </button>
        )}
        {home && (
          <Link to="/" className={btnOutline}>
            Go to the invitation
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Type guard: checks if an error is a 404 Not Found response.
 */
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * Home page component rendering the main venue landing experience.
 */
export function HomePage() {
  const [data, setData] = useState<PublicHome | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api<PublicHome>('/api/public/home')
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the invitation.');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (error) return <ErrorScreen message={error} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!data) return <LoadingScreen />;
  if (!data.primary) return <EmptySite settings={data.settings} />;
  return (
    <PublicSite
      key={data.primary.id}
      settings={data.settings}
      event={data.primary}
      upcoming={data.upcoming}
      archive={data.archive}
      variant="home"
    />
  );
}

/**
 * Individual event detail page with hero, lineup, FAQs, and flyer gallery.
 */
export function EventPage() {
  const { slug = '' } = useParams();
  const [data, setData] = useState<PublicEventResponse | null>(null);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
    api<PublicEventResponse>(`/api/public/events/${encodeURIComponent(slug)}`)
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError({
          message: isNotFound(err) ? 'That night was not found. It may have been removed.' : err instanceof Error ? err.message : 'Could not load this night.',
          notFound: isNotFound(err),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  if (error) {
    return (
      <ErrorScreen
        message={error.message}
        home
        onRetry={error.notFound ? undefined : () => setAttempt((n) => n + 1)}
      />
    );
  }
  if (!data) return <LoadingScreen />;
  return (
    <PublicSite
      key={data.event.id}
      settings={data.settings}
      event={data.event}
      upcoming={data.upcoming}
      archive={data.archive}
      variant="event"
    />
  );
}

type GalleryEntry = { src: string; caption: string; alt: string; event: EventItem };

/**
 * Reusable artwork frame component for displaying event flyers.
 */
function ArtworkFrame({
  src,
  alt,
  muted = false,
  placeholder,
  className = '',
}: {
  src: string;
  alt: string;
  muted?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <span className={`block rounded-[18px] border border-[var(--gold)]/35 bg-[var(--paper-shadow)] p-3 sm:p-4 ${className}`}>
      <span className="block aspect-[4/5] overflow-hidden rounded-[10px] bg-[var(--paper)]">
        {src ? (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-contain ${muted ? 'opacity-80 saturate-[0.35]' : ''}`}
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
            <span className="font-display text-4xl font-light italic text-[var(--ember)]">{placeholder || 'CLAW'}</span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">
              Artwork to be announced
            </span>
          </span>
        )}
      </span>
    </span>
  );
}

/**
 * Card component for displaying an event summary in a list.
 */
function EventCard({ event }: { event: EventItem }) {
  const onSale = event.ticketsOnSale && !event.archived;
  const copy = ticketStatusCopy(event);
  return (
    <article className="flex min-w-0 flex-col">
      <Link
        to={event.path}
        aria-label={`Open ${event.headline}, ${event.shortDate}`}
        className="poster-lift block rounded-[18px]"
      >
        <ArtworkFrame src={event.heroImage} alt={`${event.headline} artwork`} />
      </Link>
      <div className="mt-6 flex items-baseline gap-4">
        <span className="font-display shrink-0 text-3xl font-light italic text-[var(--ember)]">{event.day}</span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">
            {event.weekday} - {event.month} {event.year} - {event.doorsLabel} to {event.endLabel}
          </p>
          <h3 className="font-display mt-1 text-2xl font-light leading-tight sm:text-3xl [overflow-wrap:anywhere]">
            {event.headline}
          </h3>
        </div>
      </div>
      {event.announcement && (
        <p className="font-display mt-3 text-lg font-light italic leading-snug text-[var(--ink)]/75">
          {event.announcement}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link to={event.path} className={`${btnOutline} min-h-[46px] px-5`}>
          View the night <ArrowRight size={15} aria-hidden="true" />
        </Link>
        {onSale ? (
          <a
            href={ticketUrl(event, 'event_card')}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('ticket_click', 'event_card', event.id)}
            className={`${btnPrimary} min-h-[46px] px-5`}
          >
            <Ticket size={15} aria-hidden="true" /> Tickets
          </a>
        ) : (
          <span className="inline-flex min-h-[46px] items-center rounded-full border border-[var(--ember)] px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ember)]">
            {copy.label}
          </span>
        )}
      </div>
    </article>
  );
}

/**
 * Events index page listing all upcoming and past events.
 */
export function EventsIndexPage() {
  const [data, setData] = useState<PublicEventsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api<PublicEventsResponse>('/api/public/events')
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the nights.');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  useEffect(() => {
    document.title = 'Nights at CLAW Hiriketiya | Upcoming and Archive';
    return () => {
      document.title = 'CLAW Hiriketiya | Dance Club and Nightclub';
    };
  }, []);

  const gallery = useMemo<GalleryEntry[]>(() => {
    if (!data) return [];
    const seen = new Set<string>();
    const out: GalleryEntry[] = [];
    data.archive.forEach((event) => {
      event.gallery.forEach((item) => {
        if (seen.has(item.src)) return;
        seen.add(item.src);
        out.push({ ...item, event });
      });
    });
    return out;
  }, [data]);

  const closeLightbox = useCallback(() => setLightbox(null), []);

  useEffect(() => {
    if (lightbox === null || gallery.length === 0) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLightbox();
      if (event.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % gallery.length));
      if (event.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + gallery.length) % gallery.length));
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [lightbox, gallery.length, closeLightbox]);

  if (error) return <ErrorScreen message={error} onRetry={() => setAttempt((n) => n + 1)} home />;
  if (!data) return <LoadingScreen />;

  const settings: Settings = data.settings;
  const primary = data.upcoming[0] || null;
  const headerTickets = Boolean(primary?.ticketsOnSale);
  const headerTicketHref = primary ? ticketUrl(primary, 'events_page') : '';
  const wa = generalWhatsapp(settings, primary);
  const lightboxItem = lightbox !== null ? gallery[lightbox] : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--paper)] text-[var(--ink)]">
      <SiteHeader
        settings={settings}
        event={primary}
        ticketsOnSale={headerTickets}
        ticketHref={headerTicketHref}
        headerPlacement="events_page"
        desktopLinks={[
          { label: 'Upcoming', href: '#upcoming' },
          { label: 'Archive', href: '#archive' },
          { label: 'The Club', href: '/club' },
          { label: 'Artists', href: '/#artists' },
          { label: 'FAQ', href: '/#faq' },
          { label: 'Visit', href: '/#visit' },
        ]}
        menuLinks={[
          { num: '01', label: 'Upcoming nights', href: '#upcoming' },
          { num: '02', label: 'Archive', href: '#archive' },
          { num: '03', label: 'The Club', href: '/club' },
          { num: '04', label: 'Artists', href: '/#artists' },
          { num: '05', label: 'FAQ', href: '/#faq' },
          { num: '06', label: 'Visit', href: '/#visit' },
        ]}
        brandHref="/"
      />

      <main id="club-main" className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        <section className="pb-16 pt-10 sm:pb-20 sm:pt-16">
          <p className={labelCls}>01 — All nights - Dance club and nightclub</p>
          <h1 className="font-display mt-6 max-w-4xl font-light leading-[0.98] text-[clamp(2.8rem,8vw,6.3rem)]">
            Every night,
            <br />
            <span className="italic text-[var(--ember)]">on the record.</span>
          </h1>
          <p className="font-display mt-8 max-w-2xl text-xl font-light leading-relaxed text-[var(--ink)]/80 sm:text-2xl">
            Upcoming nights at CLAW Hiriketiya, and the flyers we keep from the ones already danced. Open any night for
            doors, lineups and entry details.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            {headerTickets ? (
              <a
                href={headerTicketHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('ticket_click', 'events_hero', primary?.id)}
                className={`${btnPrimary} min-h-[56px] w-full sm:w-auto`}
              >
                Get Tickets <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            ) : (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('whatsapp_click', 'events_hero_whatsapp', primary?.id)}
                className={`${btnPrimary} min-h-[56px] w-full sm:w-auto`}
              >
                WhatsApp us <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
            <a href="#upcoming" className={`${btnOutline} min-h-[56px] w-full sm:w-auto`}>
              See upcoming nights
            </a>
          </div>
        </section>

        {/* Upcoming */}
        <section id="upcoming" aria-labelledby="upcoming-heading" className="scroll-mt-20 pb-16 sm:pb-24">
          <div className="flex items-baseline gap-4 border-t border-[var(--gold)] pt-5">
            <span className="font-display text-lg italic text-[var(--ember)]">02</span>
            <h2 id="upcoming-heading" className="text-[12px] font-semibold uppercase tracking-[0.32em] text-[var(--deep-gold)]">
              Upcoming nights
            </h2>
          </div>
          {data.upcoming.length > 0 ? (
            <div className="mt-12 grid min-w-0 gap-14 md:grid-cols-2 md:gap-x-10 md:gap-y-20 lg:gap-x-16">
              {data.upcoming.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <div className="mt-12 max-w-2xl">
              <p className="font-display text-3xl font-light leading-snug">
                No upcoming night is <span className="italic text-[var(--ember)]">announced yet.</span>
              </p>
              <p className="mt-4 text-lg leading-relaxed text-[var(--ink)]/75">
                Message us on WhatsApp for the next date, or look through the archive below in the meantime.
              </p>
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('whatsapp_click', 'events_empty_whatsapp', null)}
                className={`${btnOutline} mt-6 min-h-[52px]`}
              >
                WhatsApp us <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          )}
        </section>

        {/* Archive */}
        <section id="archive" aria-labelledby="archive-heading" className="relative scroll-mt-20 pb-20 sm:pb-28">
          <img
            src="/images/red-texture.webp"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.06]"
          />
          <div className="relative">
            <div className="flex items-baseline gap-4 border-t border-[var(--gold)] pt-5">
              <span className="font-display text-lg italic text-[var(--ember)]">03</span>
              <h2 id="archive-heading" className="text-[12px] font-semibold uppercase tracking-[0.32em] text-[var(--deep-gold)]">
                Archive - Past nights
              </h2>
            </div>
            <h2 className="font-display mt-10 font-light uppercase leading-[1.02] tracking-wide text-[clamp(2.2rem,6vw,4rem)]">
              Archive <span className="italic normal-case text-[var(--ember)]">— past nights</span>
            </h2>
            {gallery.length > 0 ? (
              <>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink)]/70">
                  Flyers from nights that have ended. Select a flyer to see it larger, or open the night for its details.
                </p>
                <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-8 md:grid-cols-3 lg:grid-cols-4">
                  {gallery.map((item, i) => (
                    <div key={item.src} className="flex min-w-0 flex-col">
                      <button
                        type="button"
                        onClick={() => setLightbox(i)}
                        aria-label={`Open larger view: ${item.alt}`}
                        className="poster-lift block w-full text-left"
                      >
                        <ArtworkFrame src={item.src} alt={item.alt} muted />
                      </button>
                      <p className="mt-4 text-center text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)] [overflow-wrap:anywhere]">
                        {item.caption}
                      </p>
                      <Link
                        to={item.event.path}
                        className="mx-auto mt-2 inline-flex min-h-[40px] items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--ink)] underline decoration-[var(--gold)] underline-offset-4 hover:text-[var(--ember)]"
                      >
                        {item.event.headline} <ArrowRight size={12} aria-hidden="true" />
                      </Link>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-12 rounded-[22px] border border-dashed border-[var(--gold)]/50 px-8 pb-12 pt-16 text-center">
                <p className="font-display text-2xl font-light italic text-[var(--deep-gold)] sm:text-3xl">
                  Past nights will be kept here.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>

      <SiteFooter
        settings={settings}
        event={primary}
        ticketsOnSale={headerTickets}
        ticketHref={primary ? ticketUrl(primary, 'events_page_footer') : ''}
        footerPlacement="events_page_footer"
      />

      {lightboxItem && lightbox !== null && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 px-4 pb-6 pt-[max(1rem,var(--safe-area-inset-top))]"
          role="dialog"
          aria-modal="true"
          aria-label="Artwork viewer"
        >
          <div className="flex min-h-full items-center justify-center">
            <figure className="m-0 w-full max-w-2xl">
              <div className="rounded-[18px] border border-[var(--gold)]/35 bg-[var(--paper-shadow)] p-3 sm:p-4">
                <div className="flex items-center justify-center overflow-hidden rounded-[10px] bg-[var(--paper)]">
                  <img
                    src={lightboxItem.src}
                    alt={lightboxItem.alt}
                    loading="lazy"
                    decoding="async"
                    className="max-h-[calc(100dvh-var(--safe-area-inset-top)-13rem)] w-auto max-w-full object-contain opacity-90 saturate-[0.45]"
                  />
                </div>
              </div>
              <figcaption className="mt-4 text-center text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--ink)] [overflow-wrap:anywhere]">
                {lightboxItem.caption} — {lightboxItem.event.headline}
              </figcaption>
              <div className="mt-4 text-center">
                <Link
                  to={lightboxItem.event.path}
                  className="inline-flex min-h-[44px] items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--gold)] underline decoration-[var(--gold)] underline-offset-4"
                >
                  Open this night <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  aria-label="Previous artwork"
                  onClick={() => setLightbox((lightbox - 1 + gallery.length) % gallery.length)}
                  className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border border-[var(--gold)] text-[var(--ink)]"
                >
                  <ChevronLeft size={22} aria-hidden="true" />
                </button>
                <button
                  ref={closeRef}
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
                  onClick={() => setLightbox((lightbox + 1) % gallery.length)}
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
