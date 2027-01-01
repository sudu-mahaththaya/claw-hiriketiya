import type { EventItem, Settings } from './types';

/** MyTickets.lk link with per-placement UTM tracking. */
export function ticketUrl(event: EventItem, placement: string): string {
  if (!event.ticketUrl) return '';
  try {
    const url = new URL(event.ticketUrl);
    url.searchParams.set('utm_source', 'theclaw.lk');
    url.searchParams.set('utm_medium', 'website');
    url.searchParams.set('utm_campaign', event.campaign);
    url.searchParams.set('utm_content', placement);
    return url.toString();
  } catch {
    return event.ticketUrl;
  }
}

/**
 * Formats a raw phone number string into a readable international format.
 * Sri Lankan numbers (starting with 94) get +94 XX XXX XXXX formatting.
 */
export function displayPhone(digits: string): string {
  const clean = String(digits || '').replace(/\D/g, '');
  if (clean.length === 11 && clean.startsWith('94')) {
    return `+94 ${clean.slice(2, 4)} ${clean.slice(4, 7)} ${clean.slice(7)}`;
  }
  return clean ? `+${clean}` : '';
}

/**
 * Builds a WhatsApp click-to-chat URL with a pre-filled message.
 */
export function whatsappLink(settings: Settings, message: string): string {
  return `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(message)}`;
}

/**
 * Returns a default WhatsApp message based on event state.
 * Archived events get a generic next-night message.
 */
export function generalMessage(event: EventItem | null): string {
  if (!event) return 'Hello CLAW, I have a question.';
  if (event.archived) return 'Hello CLAW, I have a question about your next night.';
  return `Hello CLAW, I have a question about ${event.shortDate}`;
}

/**
 * Convenience wrapper: builds a WhatsApp link with a general inquiry message.
 */
export function generalWhatsapp(settings: Settings, event: EventItem | null): string {
  return whatsappLink(settings, generalMessage(event));
}

/**
 * Returns human-readable ticket status label and note for display.
 */
export function ticketStatusCopy(event: EventItem): { label: string; note: string } {
  if (event.archived) return { label: 'Archived', note: 'Tickets for this night are closed.' };
  if (event.ticketStatus === 'sold_out') return { label: 'Sold out', note: event.ticketNote || 'Tickets for this night are sold out.' };
  if (event.ticketStatus === 'doors_only') {
    return { label: 'Doors only', note: event.ticketNote || 'Tickets are not sold online for this night.' };
  }
  if (!event.ticketUrl) {
    return { label: 'Tickets TBA', note: event.ticketNote || 'The ticket link for this night is not live yet.' };
  }
  return { label: 'Tickets', note: event.ticketNote || 'Prices and availability are shown on MyTickets.lk.' };
}

/** "01 Jan 2027" style label for meta and tracker-free copy. */
export function shortDateLabel(event: EventItem): string {
  return event.shortDate;
}
