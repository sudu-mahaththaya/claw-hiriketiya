import type { ReactNode } from 'react';
import { Archive, CalendarClock, Radio } from 'lucide-react';
import type { EventItem } from '../lib/types';

/**
 * Page heading component for staff admin pages.
 * Renders eyebrow label, title, intro text, and optional action buttons.
 */
export function PageHead({
  eyebrow = 'Staff desk',
  title,
  intro,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 border-b border-[var(--gold)] pb-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)]">{eyebrow}</p>
        <h1 className="font-display mt-3 font-light leading-[1.04] text-[clamp(2.2rem,5vw,3.8rem)]">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--ink)]/70">{intro}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

/**
 * Dismissible notice/alert banner for staff pages.
 * Supports info, error, success, and warning tones.
 */
export function Notice({
  tone = 'info',
  children,
  role,
  className = '',
}: {
  tone?: 'info' | 'error' | 'success' | 'warning';
  children: ReactNode;
  role?: 'alert' | 'status';
  className?: string;
}) {
  const styles =
    tone === 'error'
      ? 'border-[var(--ember)]/60 bg-[var(--ember)]/[0.10] text-[#ff9aa0]'
      : tone === 'success'
        ? 'border-[#4f8a5b]/50 bg-[#4f8a5b]/[0.12] text-[#9ed6a8]'
        : tone === 'warning'
          ? 'border-[var(--gold)] bg-[var(--gold)]/[0.14] text-[var(--ink)]'
          : 'border-[var(--gold)]/70 bg-[var(--panel)] text-[var(--ink)]/80';
  return (
    <div role={role} className={`border px-4 py-3 text-sm leading-relaxed ${styles} ${className}`}>
      {children}
    </div>
  );
}

/**
 * Form field wrapper with label, input slot, and optional hint/error text.
 */
export function Field({
  label,
  hint,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="staff-label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">{hint}</p>}
    </div>
  );
}

/**
 * Coloured badge showing an event's lifecycle status (live/upcoming/archived).
 */
export function StatusBadge({ event, className = '' }: { event: EventItem; className?: string }) {
  if (event.status === 'live') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--ember)]/70 bg-[var(--ember)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-white ${className}`}
      >
        <Radio size={11} aria-hidden="true" className="live-dot" /> Live now
      </span>
    );
  }
  if (event.status === 'archived') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--deep-gold)]/60 bg-[var(--paper-shadow)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)] ${className}`}
      >
        <Archive size={11} aria-hidden="true" /> Archived
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)] bg-[var(--panel-2)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)] ${className}`}
    >
      <CalendarClock size={11} aria-hidden="true" /> Upcoming
    </span>
  );
}

/**
 * Formats an ISO date string into a long human-readable date/time.
 */
export function formatLongDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Colombo',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

/**
 * Formats a byte count into a human-readable file size (KB/MB).
 */
export function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Converts a snake_case or kebab-case value into Title Case.
 */
export function humanise(value: string): string {
  const labels: Record<string, string> = {
    tickets_panel: 'Tickets panel',
    tickets_panel_map: 'Tickets panel - map',
    tickets_panel_whatsapp: 'Tickets panel - WhatsApp',
    header: 'Header',
    header_whatsapp: 'Header - WhatsApp',
    menu: 'Mobile menu',
    menu_whatsapp: 'Mobile menu - WhatsApp',
    events_page: 'Events page - header',
    events_page_footer: 'Events page - footer',
    events_page_whatsapp: 'Events page - header WhatsApp',
    events_hero: 'Events page - hero',
    events_hero_whatsapp: 'Events page - hero WhatsApp',
    events_empty_whatsapp: 'Events page - empty state',
    event_card: 'Event card',
    sticky: 'Sticky mobile bar',
    sticky_whatsapp: 'Sticky mobile bar - WhatsApp',
    vip_table: 'VIP table request',
    vip_archived_whatsapp: 'VIP panel (archived) - WhatsApp',
    footer: 'Footer',
    footer_phone: 'Footer - phone number',
    footer_map: 'Footer - map',
    footer_whatsapp: 'Footer - WhatsApp',
    hero: 'Hero',
    hero_whatsapp: 'Hero - WhatsApp',
    countdown: 'Countdown strip',
    entry_modal_whatsapp: 'Entry rules window - WhatsApp',
    faq_whatsapp: 'FAQ - WhatsApp',
    unknown: 'Unknown',
  };
  return labels[value] || value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Maps a ticket status code to a display label.
 */
export function ticketStatusLabel(status: string): string {
  if (status === 'sold_out') return 'Sold out';
  if (status === 'doors_only') return 'Doors only';
  return 'On sale';
}
