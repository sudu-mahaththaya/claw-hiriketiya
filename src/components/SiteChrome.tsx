import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, MapPin, Mail, Menu, Ticket, X } from 'lucide-react';
import type { EventItem, Settings } from '../lib/types';
import { displayPhone, generalWhatsapp, ticketStatusCopy } from '../lib/links';
import { track } from '../lib/api';

/** A navigation link with display label and target href. */
export type ChromeLink = { label: string; href: string };
/** A numbered menu link used in the mobile drawer. */
export type ChromeMenuLink = { num: string; label: string; href: string };

type HeaderProps = {
  settings: Settings;
  event: EventItem | null;
  ticketsOnSale: boolean;
  ticketHref: string;
  headerPlacement: string;
  desktopLinks: ChromeLink[];
  menuLinks: ChromeMenuLink[];
  brandHref?: string;
  logoUrl?: string;
};

const headerCta =
  'c-btn c-btn-gold min-h-[46px] px-4 py-2.5 text-[11px] sm:px-6 sm:text-[12px]';

/**
 * Site header with responsive navigation.
 * Includes desktop nav links, ticket CTA, and mobile drawer with focus management.
 */
export function SiteHeader({
  settings,
  event,
  ticketsOnSale,
  ticketHref,
  headerPlacement,
  desktopLinks,
  menuLinks,
  brandHref = '#invitation',
  logoUrl = '/images/club-logo.png',
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const waHref = generalWhatsapp(settings, event);

  useEffect(() => {
    if (!menuOpen) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(0);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) return;
    if (window.location.hash) return;
    const target = returnFocusRef.current;
    if (target && document.contains(target) && document.activeElement === document.body) {
      target.focus?.();
    }
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <header
        data-safe-area-sticky-top
        className="sticky z-40 border-b border-[var(--gold)]/60 bg-[var(--paper)]"
        style={{ top: 'var(--safe-area-inset-top)' }}
      >
        <div className="mx-auto flex min-h-[64px] w-full max-w-7xl items-center gap-x-3 gap-y-2 px-5 py-2 sm:gap-x-6 sm:px-8 lg:px-12">
          <a href={brandHref} className="flex min-h-[48px] shrink-0 items-center gap-2.5 sm:gap-3" aria-label="CLAW Hiriketiya home">
            <img src={logoUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-7 w-auto shrink-0 object-contain sm:h-8" />
            <span className="border-l border-[var(--gold)]/40 pl-3 text-[10px] font-medium uppercase tracking-[0.32em] text-[var(--gold)]">
              Hiriketiya
            </span>
          </a>
          <nav aria-label="Primary" className="ml-auto hidden items-center gap-7 lg:flex">
            {desktopLinks.map((link) => (
              <a
                key={link.href + link.label}
                href={link.href}
                className="flex min-h-[48px] items-center whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.2em] transition-colors hover:text-[var(--ember)]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          {ticketsOnSale ? (
            <a
              href={ticketHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('ticket_click', headerPlacement, event?.id)}
              className={`${headerCta} ml-auto lg:ml-4`}
            >
              <Ticket size={15} aria-hidden="true" /> Tickets
            </a>
          ) : (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('whatsapp_click', `${headerPlacement}_whatsapp`, event?.id)}
              className={`${headerCta} ml-auto lg:ml-4`}
            >
              WhatsApp <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="-mr-2 flex min-h-[48px] min-w-[48px] items-center justify-center lg:hidden"
          >
            <Menu size={24} aria-hidden="true" />
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-[var(--paper)] px-5 pb-8 pt-[max(1rem,var(--safe-area-inset-top))] sm:px-8"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-3">
                <img src={logoUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-7 w-auto object-contain" />
                <span className="border-l border-[var(--gold)]/40 pl-3 text-[10px] font-medium uppercase tracking-[0.32em] text-[var(--gold)]">
                  Hiriketiya
                </span>
              </span>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close menu"
                onClick={closeMenu}
                className="-mr-2 flex min-h-[48px] min-w-[48px] items-center justify-center"
              >
                <X size={26} aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Menu" className="mt-10 flex-1">
              {menuLinks.map((link) => (
                <a
                  key={link.href + link.label}
                  href={link.href}
                  onClick={closeMenu}
                  className="flex min-h-[64px] items-baseline gap-5 border-b border-[var(--gold)]/60 py-3"
                >
                  <span className="font-display text-base italic text-[var(--gold)]">{link.num}</span>
                  <span className="font-display text-3xl font-light">{link.label}</span>
                </a>
              ))}
            </nav>
            {ticketsOnSale ? (
              <a
                href={ticketHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track('ticket_click', 'menu', event?.id);
                  closeMenu();
                }}
                className={`${headerCta} mt-8 min-h-[56px] w-full`}
              >
                <Ticket size={16} aria-hidden="true" /> Get Tickets
              </a>
            ) : (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track('whatsapp_click', 'menu_whatsapp', event?.id);
                  closeMenu();
                }}
                className={`${headerCta} mt-8 min-h-[56px] w-full`}
              >
                WhatsApp us <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}

const btnPrimary =
  'c-btn c-btn-gold min-h-[48px]';

const labelCls = 'text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)]';

type FooterProps = {
  settings: Settings;
  event: EventItem | null;
  ticketsOnSale: boolean;
  ticketHref: string;
  footerPlacement: string;
  logoUrl?: string;
};

/**
 * Site footer with contact info, links, and branding.
 */
export function SiteFooter({
  settings,
  event,
  ticketsOnSale,
  ticketHref,
  footerPlacement,
  logoUrl = '/images/club-logo.png',
}: FooterProps) {
  const waHref = generalWhatsapp(settings, event);
  const phone = displayPhone(settings.whatsapp_number);
  const ticketCopy = event ? ticketStatusCopy(event) : { label: 'Tickets', note: 'The next night will be announced here.' };

  return (
    <footer id="visit" aria-labelledby="visit-heading" className="border-t border-[var(--gold)]">
      <div className="mx-auto w-full max-w-7xl px-5 pb-32 pt-16 sm:px-8 md:pb-16 lg:px-12">
        <div className="flex items-baseline gap-4 border-t border-[var(--gold)] pt-5">
          <span className="font-display text-lg italic text-[var(--ember)]">07</span>
          <h2 id="visit-heading" className="text-[12px] font-semibold uppercase tracking-[0.32em] text-[var(--deep-gold)]">
            Visit
          </h2>
        </div>
        <div className="mt-10 flex items-center gap-4">
          <img src={logoUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-9 w-auto object-contain" />
          <p className={labelCls}>Restaurant · Lounge · Club — Hiriketiya</p>
        </div>
        <p aria-hidden="true" className="font-display mt-4 font-light leading-[0.85] tracking-tight text-[clamp(5rem,22vw,17rem)]">
          CLAW
        </p>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track('whatsapp_click', 'footer_phone', event?.id)}
          className="font-display mt-6 inline-block font-light italic leading-tight text-[clamp(1.9rem,7vw,4.2rem)] underline decoration-[var(--gold)] decoration-1 underline-offset-8 transition-colors hover:text-[var(--ember)]"
          aria-label={`WhatsApp CLAW on ${phone}`}
        >
          {phone}
        </a>
        <div className="mt-12 grid min-w-0 gap-10 border-t border-[var(--gold)] pt-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="min-w-0">
            <p className={labelCls}>Email</p>
            <a
              href={`mailto:${settings.email}`}
              className="mt-3 flex min-h-[48px] items-center gap-2 font-medium underline decoration-[var(--gold)] underline-offset-4 [overflow-wrap:anywhere]"
            >
              <Mail size={16} aria-hidden="true" className="shrink-0" /> {settings.email}
            </a>
          </div>
          <div className="min-w-0">
            <p className={labelCls}>Where</p>
            <p className="mt-3 flex min-h-[48px] items-center">{settings.location_label}</p>
            <a
              href={settings.map_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('map_click', 'footer_map', event?.id)}
              className="inline-flex min-h-[48px] items-center gap-2 font-semibold underline decoration-[var(--gold)] underline-offset-4"
            >
              <MapPin size={16} aria-hidden="true" /> Open map
            </a>
            <p className="text-sm text-[var(--deep-gold)]">Area map - message us on WhatsApp to confirm the entrance</p>
          </div>
          <div className="min-w-0">
            <p className={labelCls}>Tickets</p>
            {ticketsOnSale ? (
              <>
                <a
                  href={ticketHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track('ticket_click', footerPlacement, event?.id)}
                  className={`${btnPrimary} mt-3`}
                >
                  Get Tickets <ArrowRight size={16} aria-hidden="true" />
                </a>
                <p className="mt-3 text-sm text-[var(--deep-gold)]">{ticketCopy.note}</p>
              </>
            ) : (
              <>
                <p className="font-display mt-3 text-2xl font-light italic">
                  {event?.archived ? 'This night is archived.' : ticketCopy.label}
                </p>
                <p className="mt-2 text-sm text-[var(--deep-gold)]">{ticketCopy.note}</p>
                {event?.archived ? (
                  <Link
                    to="/events"
                    className="mt-3 inline-flex min-h-[44px] items-center gap-2 font-semibold underline decoration-[var(--gold)] underline-offset-4"
                  >
                    Past nights <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('whatsapp_click', 'footer_whatsapp', event?.id)}
                    className="mt-3 inline-flex min-h-[44px] items-center gap-2 font-semibold underline decoration-[var(--gold)] underline-offset-4"
                  >
                    Ask on WhatsApp <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                )}
              </>
            )}
          </div>
          <div className="min-w-0">
            <p className={labelCls}>Follow</p>
            <p className="mt-3 flex min-h-[48px] items-center">
              {settings.facebook_followers ? `${settings.facebook_followers} followers on Facebook` : 'CLAW on Facebook'}
            </p>
            <Link to="/club" className="inline-flex min-h-[44px] items-center font-semibold underline decoration-[var(--gold)] underline-offset-4">
              The Club
            </Link>
            <Link to="/events" className="inline-flex min-h-[44px] items-center font-semibold underline decoration-[var(--gold)] underline-offset-4">
              All nights
            </Link>
            <p className="font-medium">theclaw.lk</p>
          </div>
        </div>
        <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--gold)]/60 pt-6 text-sm text-[var(--deep-gold)]">
          <p>CLAW Hiriketiya, {settings.location_label}</p>
          <Link
            to="/staff"
            className="ml-auto inline-flex min-h-[48px] items-center px-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)] underline decoration-[var(--gold)] underline-offset-6 transition-colors hover:text-[var(--ember)]"
          >
            Staff
          </Link>
        </div>
      </div>
    </footer>
  );
}

type StickyProps = {
  event: EventItem | null;
  ticketsOnSale: boolean;
  ticketHref: string;
  waHref: string;
  visible: boolean;
  eventId?: number | null;
};

/**
 * Sticky bottom bar shown on mobile for quick ticket/WhatsApp actions.
 * Only renders when `visible` is true.
 */
export function StickyBar({ event, ticketsOnSale, ticketHref, waHref, visible, eventId }: StickyProps) {
  if (!visible) return null;
  const archived = event?.archived ?? false;
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--gold)] bg-[var(--paper)] px-4 pt-3 md:hidden"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex gap-3">
        {ticketsOnSale ? (
          <>
            <a
              href={ticketHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('ticket_click', 'sticky', eventId)}
              className={`${btnPrimary} min-h-[56px] flex-1`}
            >
              <Ticket size={16} aria-hidden="true" /> Tickets
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('whatsapp_click', 'sticky_whatsapp', eventId)}
              className="c-btn c-btn-ghost min-h-[56px] flex-1"
            >
              WhatsApp
            </a>
          </>
        ) : (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('whatsapp_click', 'sticky_whatsapp', eventId)}
            className={`${btnPrimary} min-h-[56px] flex-1`}
          >
            {archived ? 'Ask about the next night' : 'WhatsApp us'} <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}
