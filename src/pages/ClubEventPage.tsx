import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  MessageCircle,
  X,
} from 'lucide-react';
import '../club.css';
import { ApiError, api, track } from '../lib/api';
import { displayPhone, ticketStatusCopy, ticketUrl, whatsappLink } from '../lib/links';
import { TicketPurchase } from '../components/TicketPurchase';
import type { TicketType } from '../lib/types';
import type { EventItem, PublicEventResponse, Settings } from '../lib/types';

const FALLBACK_SETTINGS: Settings = {
  whatsapp_number: '94706633633',
  email: 'clawhiriketiya@gmail.com',
  map_url: 'https://www.google.com/maps/search/?api=1&query=CLAW+Hiriketiya',
  location_label: 'Hiriketiya, Sri Lanka',
  facebook_followers: '11K',
};
const TICKETS_FALLBACK = 'https://mytickets.lk/events/claw-nightclub-hiriketiya';
const MAPS_FALLBACK = 'https://www.google.com/maps/search/?api=1&query=CLAW+Hiriketiya';

type Flyer = { src: string; caption: string };

/**
 * Derives the display status (live/upcoming/archived) for an event.
 */
function statusFor(event: EventItem): { label: string; live: boolean; soon?: boolean } {
  if (event.archived) return { label: 'Archived', live: false, soon: true };
  if (event.isLive) return { label: 'Happening now', live: true };
  if (event.ticketStatus === 'sold_out') return { label: 'Sold out', live: false };
  if (event.ticketsOnSale) return { label: 'Tickets available', live: false };
  if (event.ticketStatus === 'doors_only') return { label: 'Doors only', live: false };
  return { label: 'Tickets TBA', live: false };
}

export default function ClubEventPage() {
  const { slug = '' } = useParams();
  const [data, setData] = useState<PublicEventResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([]);
  const closeLbRef = useRef<HTMLButtonElement>(null);

  const settings = data?.settings || FALLBACK_SETTINGS;
  const event = data?.event || null;
  const waDirect = whatsappLink(settings, 'Hello CLAW, I have a question about CLAW Hiriketiya.');
  const mapUrl = settings.map_url || MAPS_FALLBACK;

  const flyers = useMemo<Flyer[]>(() => {
    if (!event || !event.archived) return [];
    const seen = new Set<string>();
    const list: Flyer[] = [];
    const add = (src: string | undefined | null, caption: string) => {
      if (!src || seen.has(src)) return;
      seen.add(src);
      list.push({ src, caption });
    };
    add(event.heroImage, `${event.headline} — main artwork`);
    event.artists.forEach((artist) => add(artist.flyer, `${artist.name} — artist flyer`));
    event.archiveFlyers.forEach((flyer) => add(flyer.src, flyer.caption || `${event.headline} flyer`));
    event.gallery.forEach((item) => add(item.src, item.caption || item.alt || `${event.headline} flyer`));
    return list;
  }, [event]);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    api<PublicEventResponse>(`/api/public/events/${encodeURIComponent(slug)}`)
      .then((result) => {
        if (!cancelled) setData(result);
        if (!cancelled && result.event?.id) {
          api<{ ticketTypes: TicketType[] }>(`/api/public/tickets/${result.event.id}`)
            .then((r) => { if (!cancelled) setTicketTypes(r.ticketTypes); })
            .catch(() => {});
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const notFound = err instanceof ApiError && err.status === 404;
        setError(notFound ? 'That night was not found. It may have been removed.' : err instanceof Error ? err.message : 'Could not load this night.');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  useEffect(() => {
    if (!event) return;
    const previousTitle = document.title;
    document.title = `${event.headline} — CLAW Hiriketiya`;
    const description = `${event.headline} at CLAW Hiriketiya, ${event.weekday} ${event.longDate}, ${event.doorsLabel} to ${event.endLabel}. Restaurant, lounge and club in Hiriketiya, Sri Lanka.`;
    const meta = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    const previousDescription = meta?.getAttribute('content') || '';
    if (meta) meta.setAttribute('content', description);
    return () => {
      document.title = previousTitle;
      if (meta) meta.setAttribute('content', previousDescription);
    };
  }, [event]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      setShowTop(window.scrollY > 900);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % Math.max(1, flyers.length)));
        if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + Math.max(1, flyers.length)) % Math.max(1, flyers.length)));
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      if (timer) window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen, lightbox, flyers.length]);



  const closeDrawer = () => setDrawerOpen(false);

  if (error) {
    return (
      <div className="club-page" id="top">
        <div className="club-event-state">
          <img src="/images/club-logo.png" alt="CLAW Hiriketiya" loading="lazy" decoding="async" />
          <p className="club-eyebrow">CLAW Hiriketiya</p>
          <h1 className="club-h2">{error}</h1>
          <p className="club-lead">Head back to The Club for the next night, tickets and past flyers.</p>
          <Link className="club-btn club-btn-gold" to="/">
            Back to The Club <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="club-page" id="top">
        <div className="club-event-state">
          <img src="/images/club-logo.png" alt="CLAW Hiriketiya" loading="lazy" decoding="async" />
          <p className="club-eyebrow">CLAW Hiriketiya</p>
          <p className="club-lead">Opening the night…</p>
        </div>
      </div>
    );
  }

  const status = statusFor(event);
  const ticketCopy = ticketStatusCopy(event);
  const onSale = event.ticketsOnSale && !event.archived;
  const heroImage = event.heroImage || event.artists.find((artist) => artist.flyer)?.flyer || '/images/club-hero-poster.webp';
  const rules = event.entryRules.length ? event.entryRules : [];
  const lightboxItem = lightbox !== null ? flyers[lightbox] : null;

  return (
    <div className="club-page" id="top">
      <div className="club-grain" aria-hidden="true" />
      <a className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-[var(--gold)] focus:px-4 focus:py-2 focus:text-black" href="#club-main">
        Skip to content
      </a>

      {/* Nav */}
      <header className={`club-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="club-wrap">
          <Link className="club-brand" to="/" aria-label="CLAW Hiriketiya — back to The Club">
            <img src="/images/club-logo.png" alt="CLAW" width={470} height={181} loading="lazy" decoding="async" />
            <span className="club-brand-sub">Hiriketiya</span>
          </Link>
          <nav className="club-nav-links" aria-label="Primary">
            <Link to="/#next">Next Night</Link>
            <Link to="/#experience">Experience</Link>
            <Link to="/#tickets">Tickets &amp; VIP</Link>
            <Link to="/#gallery">Gallery</Link>
            <Link to="/#visit">Visit</Link>
          </nav>
          <div className="club-nav-cta">
            <Link className="club-btn club-btn-gold" to="/#reserve">Reserve a table</Link>
            <button
              type="button"
              className="club-burger"
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
              aria-controls="club-event-drawer"
              onClick={() => setDrawerOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className={`club-drawer ${drawerOpen ? 'open' : ''}`} id="club-event-drawer" aria-hidden={!drawerOpen}>
        <nav aria-label="Mobile">
          <Link to="/#next" onClick={closeDrawer}>Next Night</Link>
          <Link to="/#experience" onClick={closeDrawer}>Experience</Link>
          <Link to="/#tickets" onClick={closeDrawer}>Tickets &amp; VIP</Link>
          <Link to="/#gallery" onClick={closeDrawer}>Gallery</Link>
          <Link to="/#past" onClick={closeDrawer}>Past nights</Link>
          <Link to="/#visit" onClick={closeDrawer}>Visit</Link>
          <Link to="/#reserve" onClick={closeDrawer}>Reserve</Link>
        </nav>
        <div className="club-drawer-contact">
          <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
          <br />
          <a href={`mailto:${settings.email}`}>{settings.email}</a>
        </div>
      </div>

      <main id="club-main">
        {/* Event hero */}
        <section className="club-hero club-event-hero" aria-label={event.headline}>
          <img className="club-hero-bg" src={heroImage} alt="" aria-hidden="true" loading="eager" fetchPriority="high" decoding="async" />
          <div className="club-hero-shade" aria-hidden="true" />
          <div className="club-hero-inner club-event-hero-inner">
            <Link className="club-event-back" to="/#past">
              <ArrowLeft size={15} aria-hidden="true" /> The Club
            </Link>
            <p className="club-eyebrow">CLAW Hiriketiya — Restaurant · Lounge · Club</p>
            <div className="club-badges club-event-badges">
              <span className={`club-badge ${status.live ? 'live' : status.soon ? 'soon' : ''}`}>
                {status.live && <span className="club-pulse" aria-hidden="true" />}
                {status.label}
              </span>
            </div>
            <h1>{event.headline}</h1>
            {event.announcement && <p className="club-lede">{event.announcement}</p>}
            <div className="club-event-when">
              <span><b>{event.weekday}, {event.longDate}</b></span>
              <span><Clock size={14} aria-hidden="true" /> {event.doorsLabel} to {event.endLabel}</span>
              <span><MapPin size={14} aria-hidden="true" /> {settings.location_label}</span>
            </div>
            <div className="club-hero-cta">
              {onSale ? (
                <a
                  className="club-btn club-btn-gold"
                  href={ticketUrl(event, 'club_event_page')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track('ticket_click', 'club_event_page', event.id)}
                >
                  Get tickets on mytickets.lk <ArrowRight aria-hidden="true" />
                </a>
              ) : (
                <span className="club-btn club-btn-ghost is-disabled" aria-disabled="true">
                  {event.archived ? 'Tickets closed' : ticketCopy.label}
                </span>
              )}
              {event.archived ? (
                <Link className="club-btn club-btn-ghost" to="/#next">See the next night</Link>
              ) : (
                <Link className="club-btn club-btn-ghost" to="/#reserve">Request a table</Link>
              )}
            </div>
            {event.archived && <p className="club-event-note">This night has passed. Flyers and details stay on file below.</p>}
          </div>
          <div className="club-hero-foot">
            <div className="club-wrap">
              <div className="next">
                <span className="club-pulse" aria-hidden="true" />
                <span className="lbl">{event.archived ? 'Archive' : event.isLive ? 'Live' : 'Next'}</span>
                <Link to="/"><b>CLAW Hiriketiya · The Club</b></Link>
              </div>
              <span className="club-scroll-cue" aria-hidden="true"><span /></span>
              <div className="phone">
                <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
              </div>
            </div>
          </div>
        </section>

        {/* 01 The night */}
        <section id="details">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div>
                <p className="club-eyebrow">01 — The night</p>
                <h2 className="club-h2">Doors, times <em>&amp; entry.</em></h2>
              </div>
              <p className="club-lead">The key details for this CLAW night. For anything else, ask the team on WhatsApp.</p>
            </div>
            <div className="club-event-grid-2">
              <div className="club-event-panel">
                <div className="club-event-facts">
                  <div><small>Date</small><b>{event.weekday} {event.longDate}</b></div>
                  <div><small>Doors</small><b>{event.doorsLabel}</b></div>
                  <div><small>Ends</small><b>{event.endLabel}</b></div>
                  <div><small>Tickets</small><b>{event.archived ? 'Closed' : ticketCopy.label}</b></div>
                </div>
                {event.doorNote && <p className="club-event-text">{event.doorNote}</p>}
                <p className="club-event-text">
                  {onSale
                    ? 'Tickets are on sale on MyTickets.lk. Prices and availability are shown on the ticketing page.'
                    : event.archived
                      ? 'This night has passed. Tickets for this night are closed.'
                      : `${ticketCopy.note}`}
                </p>
                <div className="club-event-address">
                  <MapPin size={16} aria-hidden="true" />
                  <span>{settings.location_label}</span>
                  <a href={mapUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('map_click', 'club_event_map', event.id)}>
                    Open in Google Maps
                  </a>
                </div>
                <div className="club-event-actions">
                  {onSale && (
                    <a
                      className="club-btn club-btn-gold"
                      href={ticketUrl(event, 'club_event_details')}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('ticket_click', 'club_event_details', event.id)}
                    >
                      Get tickets on mytickets.lk <ArrowRight aria-hidden="true" />
                    </a>
                  )}
                  {!event.archived && (
                    <a
                      className="club-btn club-btn-ghost"
                      href={waDirect}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('whatsapp_click', 'club_event_whatsapp', event.id)}
                    >
                      <MessageCircle size={15} aria-hidden="true" /> Ask on WhatsApp
                    </a>
                  )}
                </div>
              </div>

              <div className="club-event-panel">
                <p className="club-eyebrow">Entry rules</p>
                {rules.length > 0 ? (
                  <ol className="club-event-rules">
                    {rules.map((rule, i) => (
                      <li key={`${i}-${rule}`}>
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        <p>{rule}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="club-event-text">Entry rules are not listed here. Ask on WhatsApp before you come.</p>
                )}
                {(event.idRule || event.ageRule) && (
                  <dl className="club-event-extra">
                    {event.idRule && (<><dt>ID</dt><dd>{event.idRule}</dd></>)}
                    {event.ageRule && (<><dt>Age</dt><dd>{event.ageRule}</dd></>)}
                  </dl>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* CLAW Ticketing */}
        {ticketTypes.length > 0 && !event.archived && (
          <section id="tickets">
            <div className="club-wrap">
              <div className="club-sec-head">
                <div>
                  <p className="club-eyebrow">Tickets — CLAW</p>
                  <h2 className="club-h2">Buy tickets <em>here.</em></h2>
                </div>
                <p className="club-lead">Tickets sold directly by CLAW. Instant confirmation, QR code entry.</p>
              </div>
              <TicketPurchase eventId={event.id} ticketTypes={ticketTypes} />
            </div>
          </section>
        )}

        {/* 02 Lineup */}
        <section id="lineup">
          <div className="club-wrap">
            <div className="club-sec-head">
              <div>
                <p className="club-eyebrow">02 — Lineup</p>
                <h2 className="club-h2">On the <em>decks.</em></h2>
              </div>
              <p className="club-lead">
                {event.artists.length > 0 ? 'The artists on this night at CLAW Hiriketiya.' : event.archived ? 'No lineup was saved for this night.' : 'The lineup for this night is not announced yet.'}
              </p>
            </div>
            {event.artists.length > 0 ? (
              <div className="club-lineup-grid">
                {event.artists.map((artist) => (
                  <article key={artist.id} className="club-lineup-card">
                    <div className="club-lineup-frame">
                      {artist.flyer ? (
                        <img src={artist.flyer} alt={`${artist.name} — artist artwork`} loading="lazy" decoding="async" />
                      ) : (
                        <img className="logo" src="/images/club-logo.png" alt="CLAW word-mark" loading="lazy" decoding="async" />
                      )}
                    </div>
                    <div className="club-lineup-body">
                      <p className="club-eyebrow">{artist.setTime ? artist.setTime.toUpperCase() : 'Set time TBA'}</p>
                      <h3>{artist.name}</h3>
                      {artist.bio && <p>{artist.bio}</p>}
                      {artist.instagram && (
                        <a className="club-link" href={artist.instagram} target="_blank" rel="noopener noreferrer">
                          Instagram <ArrowRight aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="club-past-empty">{event.archived ? 'Flyers from this night are on file below.' : 'Check back here or ask on WhatsApp for lineup news.'}</p>
            )}
          </div>
        </section>

        {/* 03 FAQ */}
        {event.faqs.length > 0 && (
          <section id="faq">
            <div className="club-wrap">
              <div className="club-sec-head">
                <div>
                  <p className="club-eyebrow">03 — FAQ</p>
                  <h2 className="club-h2">Questions, <em>answered.</em></h2>
                </div>
              </div>
              <div className="club-faq">
                {event.faqs.map((faq, i) => {
                  const open = openFaq === i;
                  return (
                    <div key={faq.id} className="club-faq-item">
                      <button
                        type="button"
                        className="club-faq-q"
                        aria-expanded={open}
                        aria-controls={`club-event-faq-a-${i}`}
                        id={`club-event-faq-q-${i}`}
                        onClick={() => setOpenFaq(open ? null : i)}
                      >
                        <span>{faq.question}</span>
                        <span className="ic" aria-hidden="true" />
                      </button>
                      <div
                        className={`club-faq-a ${open ? 'open' : ''}`}
                        id={`club-event-faq-a-${i}`}
                        role="region"
                        aria-labelledby={`club-event-faq-q-${i}`}
                        aria-hidden={!open}
                      >
                        <div><p>{faq.answer}</p></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Flyers on file for this archived night */}
        {flyers.length > 0 && (
          <section id="flyers">
            <div className="club-wrap">
              <div className="club-sec-head">
                <div>
                  <p className="club-eyebrow">04 — On file</p>
                  <h2 className="club-h2">Flyers from <em>this night.</em></h2>
                </div>
                <p className="club-lead">Select any flyer to see it full size. Nothing is cropped.</p>
              </div>
              <div className="club-past-grid">
                {flyers.map((flyer, i) => (
                  <article key={flyer.src} className="club-past">
                    <button type="button" className="club-flyer-frame club-flyer-btn" onClick={() => setLightbox(i)} aria-label={`View larger: ${flyer.caption}`}>
                      <img src={flyer.src} alt={flyer.caption} loading="lazy" decoding="async" />
                    </button>
                    <div className="club-past-body">
                      <h3>{event.headline}</h3>
                      <p>{flyer.caption}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="club-footer">
        <div className="club-wrap">
          <div className="club-f-grid">
            <div className="club-f-brand">
              <p className="club-eyebrow">Hiriketiya</p>
              <img src="/images/club-logo.png" alt="CLAW word-mark" loading="lazy" />
              <div className="tag">Restaurant · Lounge · Club</div>
              <p>By day, follow the waves. By night, follow the crab.</p>
            </div>
            <div className="club-f-col">
              <h4>Explore</h4>
              <Link to="/#next">Next Night</Link>
              <Link to="/#experience">Experience</Link>
              <Link to="/#tickets">Tickets &amp; VIP</Link>
              <Link to="/#gallery">Gallery</Link>
              <Link to="/#past">Past nights</Link>
              <Link to="/#reserve">Reservations</Link>
              <Link to="/#visit">Visit</Link>
            </div>
            <div className="club-f-col">
              <h4>Contact</h4>
              <a href={`tel:+${settings.whatsapp_number}`}>{displayPhone(settings.whatsapp_number)}</a>
              <a href={`mailto:${settings.email}`}>{settings.email}</a>
              <span>{settings.location_label}</span>
            </div>
            <div className="club-f-col">
              <h4>Tickets</h4>
              <a href={event.ticketUrl || TICKETS_FALLBACK} target="_blank" rel="noopener noreferrer" onClick={() => track('ticket_click', 'club_event_footer', event.id)}>
                mytickets.lk
              </a>
              <span>Official ticketing partner</span>
              <Link to="/#next">All CLAW nights</Link>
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
        {onSale ? (
          <a
            className="club-btn club-btn-gold"
            href={ticketUrl(event, 'club_event_bar')}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('ticket_click', 'club_event_bar', event.id)}
          >
            Tickets
          </a>
        ) : (
          <Link className="club-btn club-btn-gold" to="/#tickets">Tickets</Link>
        )}
        <Link className="club-btn club-btn-ghost" to="/#reserve">Reserve a table</Link>
      </div>

      {/* Lightbox for archived flyers */}
      {lightboxItem && lightbox !== null && (
        <div className="club-lb" role="dialog" aria-modal="true" aria-label="Flyer viewer">
          <div className="club-lb-top">
            <span className="club-lb-cap" aria-live="polite">{lightboxItem.caption}</span>
            <span className="club-lb-count" aria-live="polite">{lightbox + 1} / {flyers.length}</span>
            <button ref={closeLbRef} type="button" className="club-lb-close" aria-label="Close flyer viewer" onClick={() => setLightbox(null)}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="club-lb-stage">
            <img src={lightboxItem.src} alt={lightboxItem.caption} loading="lazy" decoding="async" />
          </div>
          <button type="button" className="club-lb-btn club-lb-prev" aria-label="Previous flyer" onClick={() => setLightbox((lightbox - 1 + flyers.length) % flyers.length)}>
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" className="club-lb-btn club-lb-next" aria-label="Next flyer" onClick={() => setLightbox((lightbox + 1) % flyers.length)}>
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
