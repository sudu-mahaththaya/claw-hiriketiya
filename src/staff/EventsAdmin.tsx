import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarPlus,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ListOrdered,
  Plus,
  Save,
  Ticket,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Artist, EventItem, TicketStatus } from '../lib/types';
import { useStaff } from './context';
import { Field, Notice, PageHead, StatusBadge, formatLongDateTime, ticketStatusLabel } from './ui';
import MediaPicker from './MediaPicker';

/* ------------------------------------------------------------------ */
/* Events list                                                         */
/* ------------------------------------------------------------------ */

export function EventsListPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async (event: EventItem) => {
    const ok = window.confirm(
      `Delete "${event.headline}" (${event.shortDate})? Its lineup, FAQ and archive flyers will also be removed. This cannot be undone.`,
    );
    if (!ok) return;
    setBusyId(event.id);
    setError(null);
    try {
      await api<void>(`/api/staff/events/${event.id}`, { method: 'DELETE' });
      await refreshOverview();
      toast('Night deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the night.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Events"
        title={
          <>
            Every night, <span className="italic text-[var(--ember)]">one place.</span>
          </>
        }
        intro="A night moves to the Archive by itself when its end time passes. Its ticket buttons turn off at the same moment."
        actions={
          <Link to="/staff/events/new" className="staff-btn staff-btn-primary">
            <CalendarPlus size={15} aria-hidden="true" /> New night
          </Link>
        }
      />

      {error && (
        <div className="mt-6">
          <Notice tone="error" role="alert">{error}</Notice>
        </div>
      )}

      {overview.events.length === 0 ? (
        <div className="staff-card mt-8 p-8 text-center sm:p-12">
          <p className="font-display text-3xl font-light">No nights yet.</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink)]/65">
            Create the first night. The site will show it on the home page straight away.
          </p>
          <Link to="/staff/events/new" className="staff-btn staff-btn-primary mt-6">
            <CalendarPlus size={15} aria-hidden="true" /> Create a night
          </Link>
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-5">
          {overview.events.map((event) => (
            <article key={event.id} className="staff-card flex min-w-0 flex-col gap-5 p-5 sm:flex-row sm:p-6">
              <Link
                to={`/staff/events/${event.id}`}
                className="block h-36 w-28 shrink-0 overflow-hidden rounded-[14px] border border-[var(--gold)] bg-[var(--paper-shadow)]"
                aria-label={`Edit ${event.headline}`}
              >
                {event.heroImage || event.artists.find((a) => a.flyer)?.flyer ? (
                  <img
                    src={event.heroImage || event.artists.find((a) => a.flyer)?.flyer}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center">
                    <ImageIcon size={22} className="text-[var(--deep-gold)]" aria-hidden="true" />
                  </span>
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge event={event} />
                  {!event.archived && (
                    <span className="rounded-full border border-[var(--gold)]/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--deep-gold)]">
                      Tickets: {ticketStatusLabel(event.ticketStatus)}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">
                  {event.weekday} {event.longDate} · {event.doorsLabel} to {event.endLabel} · {event.artists.length}{' '}
                  {event.artists.length === 1 ? 'artist' : 'artists'}
                </p>
                <h2 className="font-display mt-1 text-2xl font-light leading-tight sm:text-3xl [overflow-wrap:anywhere]">
                  <Link to={`/staff/events/${event.id}`} className="hover:text-[var(--ember)]">
                    {event.headline}
                  </Link>
                </h2>
                {event.announcement && (
                  <p className="font-display mt-1 text-lg font-light italic text-[var(--ink)]/65">{event.announcement}</p>
                )}
                <p className="mt-3 text-xs text-[var(--ink)]/55">
                  {event.archived
                    ? `Archived automatically at ${formatLongDateTime(event.endsAt)}`
                    : `Moves to Archive automatically at ${formatLongDateTime(event.endsAt)}`}
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Link to={`/staff/events/${event.id}`} className="staff-btn staff-btn-primary staff-btn-sm">
                    Edit night
                  </Link>
                  <a
                    href={event.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="staff-btn staff-btn-outline staff-btn-sm"
                  >
                    View page <ExternalLink size={13} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void remove(event)}
                    disabled={busyId === event.id}
                    className="staff-btn staff-btn-danger staff-btn-sm sm:ml-auto"
                  >
                    <Trash2 size={13} aria-hidden="true" /> {busyId === event.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* New night                                                           */
/* ------------------------------------------------------------------ */

function defaultNewDate(): string {
  const shifted = new Date(Date.now() + (7 * 24 + 5.5) * 3600 * 1000);
  return shifted.toISOString().slice(0, 10);
}

export function NewEventPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const navigate = useNavigate();
  const [headline, setHeadline] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [date, setDate] = useState(defaultNewDate);
  const [doors, setDoors] = useState('21:00');
  const [end, setEnd] = useState('06:00');
  const [copyFromId, setCopyFromId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ event: EventItem }>('/api/staff/events', {
        method: 'POST',
        body: {
          headline,
          announcement,
          date,
          doors,
          end,
          ...(copyFromId ? { copyFromId: Number(copyFromId) } : {}),
        },
      });
      await refreshOverview();
      toast('Night created. Add the lineup and ticket link next.');
      navigate(`/staff/events/${result.event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the night.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl">
      <Link
        to="/staff/events"
        className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)] hover:text-[var(--ember)]"
      >
        <ArrowLeft size={14} aria-hidden="true" /> All nights
      </Link>
      <PageHead
        eyebrow="New night"
        title={
          <>
            Set the <span className="italic text-[var(--ember)]">date.</span>
          </>
        }
        intro="Start with the essentials. After this, the editor opens with tabs for lineup, tickets, entry rules and FAQ."
      />
      <form onSubmit={submit} className="staff-card mt-8 flex flex-col gap-6 p-5 sm:p-8">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Headline" htmlFor="new-headline" className="md:col-span-2">
            <input
              id="new-headline"
              className="staff-input"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g. DJ SHEY x ZE SILVA"
              maxLength={90}
              required
            />
          </Field>
          <Field
            label="Announcement line"
            htmlFor="new-announcement"
            hint="The short italic line under the date. Example: First night of the year."
            className="md:col-span-2"
          >
            <input
              id="new-announcement"
              className="staff-input"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="First night of the year."
              maxLength={240}
            />
          </Field>
          <Field label="Date" htmlFor="new-date" hint="Sri Lanka time (UTC+5:30).">
            <input
              id="new-date"
              type="date"
              className="staff-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Doors time" htmlFor="new-doors">
              <input
                id="new-doors"
                type="time"
                className="staff-input"
                value={doors}
                onChange={(e) => setDoors(e.target.value)}
                required
              />
            </Field>
            <Field label="End time" htmlFor="new-end">
              <input
                id="new-end"
                type="time"
                className="staff-input"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                required
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Notice>
              If the end time is earlier than the doors time, it counts as the next morning. Example: doors 9PM, end 6AM
              means the night ends at 6AM the next day. The countdown, calendar links and auto-archive all use these
              times.
            </Notice>
          </div>
          <Field
            label="Start from an existing night"
            htmlFor="new-copy"
            hint="Copies the flyer, lineup, ticket note, door notes and entry rules. It never copies the old ticket link. FAQ answers are generated fresh with the new date."
            className="md:col-span-2"
          >
            <select id="new-copy" className="staff-input" value={copyFromId} onChange={(e) => setCopyFromId(e.target.value)}>
              <option value="">Start fresh</option>
              {overview.events.map((event) => (
                <option key={event.id} value={event.id}>
                  Copy from {event.headline} — {event.shortDate}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {error && <Notice tone="error" role="alert">{error}</Notice>}

        <div className="flex flex-col gap-3 border-t border-[var(--gold)]/50 pt-6 sm:flex-row">
          <button type="submit" disabled={busy} className="staff-btn staff-btn-primary">
            <CalendarPlus size={15} aria-hidden="true" /> {busy ? 'Creating…' : 'Create night'}
          </button>
          <Link to="/staff/events" className="staff-btn staff-btn-outline">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Event editor                                                        */
/* ------------------------------------------------------------------ */

type TabId = 'details' | 'tickets' | 'lineup' | 'faqs' | 'archive';

const TABS: { id: TabId; label: string; icon: typeof FileText }[] = [
  { id: 'details', label: 'Event', icon: FileText },
  { id: 'tickets', label: 'Tickets & door', icon: Ticket },
  { id: 'lineup', label: 'Lineup', icon: Users },
  { id: 'faqs', label: 'FAQ', icon: ListOrdered },
  { id: 'archive', label: 'Archive flyers', icon: ImageIcon },
];

export function EventEditorPage() {
  const { id } = useParams();
  const { overview, refreshOverview, toast } = useStaff();
  const initial = overview.events.find((event) => String(event.id) === id) || null;
  const [event, setEvent] = useState<EventItem | null>(initial);
  const [tab, setTab] = useState<TabId>('details');

  useEffect(() => {
    const found = overview.events.find((item) => String(item.id) === id);
    if (found) setEvent(found);
    setTab('details');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!event) {
    return (
      <div className="max-w-2xl">
        <PageHead eyebrow="Events" title="That night was not found." />
        <Link to="/staff/events" className="staff-btn staff-btn-primary mt-6">
          <ArrowLeft size={14} aria-hidden="true" /> Back to all nights
        </Link>
      </div>
    );
  }

  const onUpdated = (updated: EventItem) => {
    setEvent(updated);
    void refreshOverview();
    toast('Changes saved. The public site is updated.');
  };

  const archiveMoment = formatLongDateTime(event.endsAt);

  return (
    <div className="max-w-5xl">
      <Link
        to="/staff/events"
        className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)] hover:text-[var(--ember)]"
      >
        <ArrowLeft size={14} aria-hidden="true" /> All nights
      </Link>
      <PageHead
        eyebrow="Event editor"
        title={event.headline}
        intro={`${event.weekday} ${event.longDate} · Doors ${event.doorsLabel} · Ends ${event.endLabel}`}
        actions={
          <>
            <StatusBadge event={event} className="self-center" />
            <a
              href={event.path}
              target="_blank"
              rel="noopener noreferrer"
              className="staff-btn staff-btn-outline staff-btn-sm"
            >
              View page <ExternalLink size={13} aria-hidden="true" />
            </a>
          </>
        }
      />

      <div className="mt-6 border-l-2 border-[var(--gold)] pl-4 text-sm leading-relaxed text-[var(--ink)]/75">
        {event.archived ? (
          <>
            This night is archived. Ticket buttons and VIP requests are off on the public site. It stays in the Archive
            with its flyers.
          </>
        ) : event.isLive ? (
          <>
            This night is live now. It moves to the Archive automatically at <strong>{archiveMoment}</strong>, and the
            ticket buttons turn off.
          </>
        ) : (
          <>
            Upcoming. It moves to the Archive automatically at <strong>{archiveMoment}</strong>, and the ticket buttons
            turn off.
          </>
        )}
      </div>

      <div className="no-scrollbar mt-8 flex gap-1.5 overflow-x-auto border-b border-[var(--gold)]/60" role="tablist" aria-label="Event editor sections">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={active}
              aria-controls={`panel-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 border-b-2 px-3.5 pb-3 pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors sm:px-4 ${
                active
                  ? 'border-[var(--gold)] text-[var(--gold-2)]'
                  : 'border-transparent text-[var(--deep-gold)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon size={14} aria-hidden="true" /> {item.label}
            </button>
          );
        })}
        <span className="ml-auto hidden shrink-0 items-center pb-3 pt-2 text-[11px] text-[var(--ink)]/45 xl:flex">
          Each tab saves on its own
        </span>
      </div>

      <div className="staff-card mt-6 p-5 sm:p-7" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'details' && <EventDetailsForm key={`details-${event.id}`} event={event} onUpdated={onUpdated} />}
        {tab === 'tickets' && <TicketsDoorForm key={`tickets-${event.id}`} event={event} onUpdated={onUpdated} />}
        {tab === 'lineup' && <LineupForm key={`lineup-${event.id}`} event={event} onUpdated={onUpdated} />}
        {tab === 'faqs' && <FaqForm key={`faqs-${event.id}`} event={event} onUpdated={onUpdated} />}
        {tab === 'archive' && <ArchiveFlyersForm key={`archive-${event.id}`} event={event} onUpdated={onUpdated} />}
      </div>
    </div>
  );
}

type FormProps = { event: EventItem; onUpdated: (event: EventItem) => void };

function SaveRow({
  busy,
  label = 'Save changes',
  note,
}: {
  busy: boolean;
  label?: string;
  note?: string;
}) {
  return (
    <div className="mt-7 flex flex-col gap-3 border-t border-[var(--gold)]/50 pt-6 sm:flex-row sm:items-center">
      <button type="submit" disabled={busy} className="staff-btn staff-btn-primary">
        <Save size={15} aria-hidden="true" /> {busy ? 'Saving…' : label}
      </button>
      {note && <p className="text-xs leading-relaxed text-[var(--ink)]/55">{note}</p>}
    </div>
  );
}

/* Event details ----------------------------------------------------- */

function EventDetailsForm({ event, onUpdated }: FormProps) {
  const [headline, setHeadline] = useState(event.headline);
  const [announcement, setAnnouncement] = useState(event.announcement);
  const [date, setDate] = useState(event.date);
  const [doors, setDoors] = useState(event.doorsTime);
  const [end, setEnd] = useState(event.endTime);
  const [heroImage, setHeroImage] = useState(event.heroImage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ event: EventItem }>(`/api/staff/events/${event.id}`, {
        method: 'PUT',
        body: { headline, announcement, date, doors, end, heroImage },
      });
      setHeadline(result.event.headline);
      setAnnouncement(result.event.announcement);
      setDate(result.event.date);
      setDoors(result.event.doorsTime);
      setEnd(result.event.endTime);
      setHeroImage(result.event.heroImage);
      onUpdated(result.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save event details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Headline" htmlFor="ed-headline" className="md:col-span-2">
          <input
            id="ed-headline"
            className="staff-input"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={90}
            required
          />
        </Field>
        <Field
          label="Announcement line"
          htmlFor="ed-announcement"
          hint="This appears in large italics under the date, before the headline. Leave blank to show only the headline."
          className="md:col-span-2"
        >
          <input
            id="ed-announcement"
            className="staff-input"
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            maxLength={240}
            placeholder="First night of the year."
          />
        </Field>
        <Field label="Date" htmlFor="ed-date" hint="Sri Lanka time (UTC+5:30).">
          <input
            id="ed-date"
            type="date"
            className="staff-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Doors time" htmlFor="ed-doors">
            <input
              id="ed-doors"
              type="time"
              className="staff-input"
              value={doors}
              onChange={(e) => setDoors(e.target.value)}
              required
            />
          </Field>
          <Field label="End time" htmlFor="ed-end">
            <input
              id="ed-end"
              type="time"
              className="staff-input"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </Field>
        </div>
        <div className="md:col-span-2">
          <p className="staff-label">Hero flyer</p>
          <div className="mt-2">
            <MediaPicker value={heroImage} onChange={setHeroImage} label="Hero flyer" allowEmpty />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
            Shown in the tall rounded frame at the top of the page. It is never cropped. If empty, the first artist flyer is
            used.
          </p>
        </div>
      </div>
      <Notice>
        If the end time is earlier than the doors time, it counts as the next morning. Changing the date or times updates
        the countdown, calendar links and the automatic archive time.
      </Notice>
      {error && <Notice tone="error" role="alert">{error}</Notice>}
      <SaveRow busy={busy} note="Saves the date, headline and flyer. Other tabs save separately." />
    </form>
  );
}

/* Tickets and door -------------------------------------------------- */

function TicketsDoorForm({ event, onUpdated }: FormProps) {
  const [ticketUrl, setTicketUrl] = useState(event.ticketUrl);
  const [ticketStatus, setTicketStatus] = useState<TicketStatus>(event.ticketStatus);
  const [ticketNote, setTicketNote] = useState(event.ticketNote);
  const [doorNote, setDoorNote] = useState(event.doorNote);
  const [idRule, setIdRule] = useState(event.idRule);
  const [ageRule, setAgeRule] = useState(event.ageRule);
  const [entryRules, setEntryRules] = useState(event.entryRules.join('\n'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketTypes, setTicketTypes] = useState<any[]>([]);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypePrice, setNewTypePrice] = useState('0');
  const [newTypeQty, setNewTypeQty] = useState('0');
  const [newTypeDesc, setNewTypeDesc] = useState('');
  const [ttBusy, setTtBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ event: EventItem }>(`/api/staff/events/${event.id}`, {
        method: 'PUT',
        body: {
          ticketUrl,
          ticketStatus,
          ticketNote,
          doorNote,
          idRule,
          ageRule,
          entryRules: entryRules.split('\n').map((line) => line.trim()).filter(Boolean),
        },
      });
      onUpdated(result.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save ticket and door details.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    api<{ ticketTypes: any[] }>(`/api/staff/ticket-types?eventId=${event.id}`)
      .then((r) => setTicketTypes(r.ticketTypes))
      .catch(() => {});
  }, [event.id]);

  const createTicketType = async () => {
    if (!newTypeName.trim()) return;
    setTtBusy(true);
    try {
      const res = await api<{ ticketType: any }>('/api/staff/ticket-types', {
        method: 'POST',
        body: { eventId: event.id, name: newTypeName, price: Number(newTypePrice), quantity: Number(newTypeQty), description: newTypeDesc },
      });
      setTicketTypes((prev) => [...prev, res.ticketType]);
      setNewTypeName('');
      setNewTypePrice('0');
      setNewTypeQty('0');
      setNewTypeDesc('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create ticket type.');
    } finally {
      setTtBusy(false);
    }
  };

  const deleteTicketType = async (id: number) => {
    try {
      await api(`/api/staff/ticket-types/${id}`, { method: 'DELETE' });
      setTicketTypes((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete ticket type.');
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="MyTickets.lk link"
          htmlFor="ed-ticket-url"
          hint="Full link, starting with https://. Source, campaign and button placement tracking are added automatically to every button."
        >
          <input
            id="ed-ticket-url"
            type="url"
            className="staff-input"
            value={ticketUrl}
            onChange={(e) => setTicketUrl(e.target.value)}
            placeholder="https://mytickets.lk/events/..."
            maxLength={600}
          />
        </Field>
        <Field
          label="Ticket status"
          htmlFor="ed-ticket-status"
          hint="Ticket buttons only appear when the status is On sale, a link is saved, and the night is not archived."
        >
          <select
            id="ed-ticket-status"
            className="staff-input"
            value={ticketStatus}
            onChange={(e) => setTicketStatus(e.target.value as TicketStatus)}
          >
            <option value="on_sale">On sale — show ticket buttons</option>
            <option value="sold_out">Sold out — hide ticket buttons</option>
            <option value="doors_only">Doors only — hide ticket buttons</option>
          </select>
        </Field>
        <Field
          label="Ticket note"
          htmlFor="ed-ticket-note"
          hint="Shown under the ticket panel and in the footer. Never put a price here unless CLAW sets one."
          className="md:col-span-2"
        >
          <input
            id="ed-ticket-note"
            className="staff-input"
            value={ticketNote}
            onChange={(e) => setTicketNote(e.target.value)}
            maxLength={240}
          />
        </Field>
        <Field label="Door note" htmlFor="ed-door-note" hint="Shown in the Entry and Map panel." className="md:col-span-2">
          <input
            id="ed-door-note"
            className="staff-input"
            value={doorNote}
            onChange={(e) => setDoorNote(e.target.value)}
            maxLength={300}
            placeholder="Physical NIC or passport required."
          />
        </Field>
        <Field
          label="ID rules"
          htmlFor="ed-id-rule"
          hint="Used for the ID answer in the FAQ. Keep it short and exact."
        >
          <textarea
            id="ed-id-rule"
            className="staff-input"
            value={idRule}
            onChange={(e) => setIdRule(e.target.value)}
            maxLength={500}
            rows={3}
          />
        </Field>
        <Field
          label="Age rules"
          htmlFor="ed-age-rule"
          hint="Used for the age answer in the FAQ. Keep it short and exact."
        >
          <textarea
            id="ed-age-rule"
            className="staff-input"
            value={ageRule}
            onChange={(e) => setAgeRule(e.target.value)}
            maxLength={600}
            rows={3}
          />
        </Field>
        <Field
          label="Entry rules"
          htmlFor="ed-entry-rules"
          hint="One rule per line. These appear in the Entry rules window in this order. Use the up/down idea of a list: the first line is rule 01."
          className="md:col-span-2"
        >
          <textarea
            id="ed-entry-rules"
            className="staff-input font-mono text-[13px] leading-relaxed"
            value={entryRules}
            onChange={(e) => setEntryRules(e.target.value)}
            rows={9}
          />
        </Field>
      </div>
      <Notice tone="warning">
        Set the status to Sold out or Doors only to remove every ticket button from the public site. For an archived
        night, this happens by itself.
      </Notice>
      {error && <Notice tone="error" role="alert">{error}</Notice>}

      {/* CLAW own ticket types */}
      <div className="mt-8 border-t border-[var(--gold)]/30 pt-6">
        <h3 className="text-lg font-semibold mb-4">CLAW ticket types</h3>
        <p className="text-sm text-[var(--ink)]/70 mb-4">Create ticket types that visitors can buy directly on the event page.</p>
        {ticketTypes.length > 0 && (
          <div className="flex flex-col gap-2 mb-4">
            {ticketTypes.map((tt) => (
              <div key={tt.id} className="flex items-center justify-between border border-[var(--gold)]/30 rounded p-3">
                <div>
                  <span className="font-semibold">{tt.name}</span>
                  <span className="ml-2 text-sm text-[var(--ink)]/60">LKR {tt.price} · {tt.sold}/{tt.quantity} sold</span>
                  {tt.description && <p className="text-xs text-[var(--ink)]/50 mt-1">{tt.description}</p>}
                </div>
                <button type="button" className="staff-btn staff-btn-danger text-xs" onClick={() => deleteTicketType(tt.id)}>
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Name" htmlFor="tt-name">
            <input id="tt-name" className="staff-input" value={newTypeName} onChange={(e) => setNewTypeName(e.target.value)} placeholder="General Admission" />
          </Field>
          <Field label="Price (LKR)" htmlFor="tt-price">
            <input id="tt-price" type="number" className="staff-input" value={newTypePrice} onChange={(e) => setNewTypePrice(e.target.value)} min="0" />
          </Field>
          <Field label="Quantity" htmlFor="tt-qty">
            <input id="tt-qty" type="number" className="staff-input" value={newTypeQty} onChange={(e) => setNewTypeQty(e.target.value)} min="0" />
          </Field>
          <Field label="Description" htmlFor="tt-desc">
            <input id="tt-desc" className="staff-input" value={newTypeDesc} onChange={(e) => setNewTypeDesc(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <button type="button" className="staff-btn staff-btn-primary mt-3" onClick={createTicketType} disabled={ttBusy}>
          {ttBusy ? 'Creating…' : 'Add ticket type'}
        </button>
      </div>

      <SaveRow busy={busy} note="Saves ticket buttons, the ticket note, and every rule in the Entry rules window." />
    </form>
  );
}

/* Lineup ------------------------------------------------------------ */

function LineupForm({ event, onUpdated }: FormProps) {
  const { overview } = useStaff();
  const [items, setItems] = useState<{ artistId: number; setTime: string }[]>(
    event.artists.map((artist) => ({ artistId: artist.id, setTime: artist.setTime })),
  );
  const [toAdd, setToAdd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const artistById = useMemo(() => {
    const map = new Map<number, Artist>();
    overview.artists.forEach((artist) => map.set(artist.id, artist));
    event.artists.forEach((artist) => {
      if (!map.has(artist.id)) map.set(artist.id, artist);
    });
    return map;
  }, [overview.artists, event.artists]);

  const available = overview.artists.filter((artist) => !items.some((item) => item.artistId === artist.id));
  const usedIds = new Set(items.map((item) => item.artistId));

  const add = () => {
    const artistId = Number(toAdd);
    if (!artistId || usedIds.has(artistId)) return;
    setItems((current) => [...current, { artistId, setTime: '' }]);
    setToAdd('');
  };
  const move = (index: number, delta: number) => {
    setItems((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };
  const remove = (index: number) => setItems((current) => current.filter((_, i) => i !== index));
  const setTime = (index: number, value: string) =>
    setItems((current) => current.map((item, i) => (i === index ? { ...item, setTime: value } : item)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ event: EventItem }>(`/api/staff/events/${event.id}/lineup`, {
        method: 'PUT',
        body: { items },
      });
      onUpdated(result.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the lineup.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <p className="text-sm leading-relaxed text-[var(--ink)]/70">
        The order here is the order on the public page: the first name leads the Artists heading. Set time is free text,
        for example <strong>11PM</strong> or <strong>1AM</strong>. Leave it blank to show SET TIME TBA.
      </p>

      {items.length === 0 ? (
        <Notice>
          No artists are attached to this night yet. Add an artist profile below, then attach it here.
        </Notice>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((item, index) => {
            const artist = artistById.get(item.artistId);
            return (
              <li
                key={item.artistId}
                className="flex flex-col gap-3 border border-[var(--gold)]/60 bg-[var(--panel)] p-3 sm:flex-row sm:items-center"
              >
                <span className="font-display w-6 shrink-0 text-lg italic text-[var(--ember)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-[var(--gold)]/60 bg-[var(--paper-shadow)]">
                  {artist?.flyer ? (
                    <img src={artist.flyer} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
                  ) : (
                    <Users size={20} className="text-[var(--deep-gold)]" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-light leading-tight [overflow-wrap:anywhere]">
                    {artist?.name || 'Artist'}
                  </p>
                  <label htmlFor={`set-time-${item.artistId}`} className="mt-2 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)]">
                    Set time
                  </label>
                  <input
                    id={`set-time-${item.artistId}`}
                    className="staff-input !mt-1 sm:max-w-[180px]"
                    value={item.setTime}
                    onChange={(e) => setTime(index, e.target.value)}
                    placeholder="e.g. 11PM"
                    maxLength={24}
                  />
                </div>
                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                  <button
                    type="button"
                    aria-label={`Move ${artist?.name || 'artist'} up`}
                    className="icon-btn"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${artist?.name || 'artist'} down`}
                    className="icon-btn"
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${artist?.name || 'artist'} from this lineup`}
                    className="icon-btn !border-[var(--ember)]/50 !text-[var(--ember)]"
                    onClick={() => remove(index)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-col gap-3 border border-dashed border-[var(--gold)] p-4 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="lineup-add" className="staff-label">
            Add an artist profile
          </label>
          <select
            id="lineup-add"
            className="staff-input"
            value={toAdd}
            onChange={(e) => setToAdd(e.target.value)}
            disabled={available.length === 0}
          >
            <option value="">
              {available.length === 0
                ? overview.artists.length === 0
                  ? 'No artist profiles exist yet'
                  : 'All artist profiles are already in this lineup'
                : 'Choose an artist…'}
            </option>
            {available.map((artist) => (
              <option key={artist.id} value={artist.id}>
                {artist.name}
              </option>
            ))}
          </select>
        </div>
        <button type="button" onClick={add} disabled={!toAdd} className="staff-btn staff-btn-quiet">
          <Plus size={15} aria-hidden="true" /> Add to lineup
        </button>
      </div>
      <p className="text-xs leading-relaxed text-[var(--ink)]/55">
        Need a new name or a new flyer?{' '}
        <Link to="/staff/artists" className="font-semibold text-[var(--ink)] underline decoration-[var(--gold)] underline-offset-4">
          Create it in Artists
        </Link>
        , then come back to this tab. Artist profiles can be reused on any future night.
      </p>

      {error && <Notice tone="error" role="alert">{error}</Notice>}
      <SaveRow busy={busy} note="Saves the lineup order and set times for this night only." label="Save lineup" />
    </form>
  );
}

/* FAQ --------------------------------------------------------------- */

type FaqDraft = { key: number; question: string; answer: string };

function FaqForm({ event, onUpdated }: FormProps) {
  const nextKey = useRef(-1);
  const [items, setItems] = useState<FaqDraft[]>(() =>
    event.faqs.map((faq) => ({ key: faq.id, question: faq.question, answer: faq.answer })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: number, field: 'question' | 'answer', value: string) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, [field]: value } : item)));
  const move = (index: number, delta: number) =>
    setItems((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const remove = (index: number) => setItems((current) => current.filter((_, i) => i !== index));
  const add = () =>
    setItems((current) => [...current, { key: nextKey.current--, question: '', answer: '' }]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ event: EventItem }>(`/api/staff/events/${event.id}/faqs`, {
        method: 'PUT',
        body: { items: items.map(({ question, answer }) => ({ question, answer })) },
      });
      setItems(result.event.faqs.map((faq) => ({ key: faq.id, question: faq.question, answer: faq.answer })));
      onUpdated(result.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the FAQ.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <p className="text-sm leading-relaxed text-[var(--ink)]/70">
        These questions appear on this night&apos;s page only. The first question is open by default. Every question
        needs both a question and an answer before it can be saved.
      </p>
      {items.length === 0 && <Notice>No questions yet. Add the first one below.</Notice>}
      <ol className="flex flex-col gap-4">
        {items.map((item, index) => (
          <li key={item.key} className="border border-[var(--gold)]/60 bg-[var(--panel)] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-lg italic text-[var(--ember)]">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Move question ${index + 1} up`}
                  className="icon-btn"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Move question ${index + 1} down`}
                  className="icon-btn"
                  disabled={index === items.length - 1}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove question ${index + 1}`}
                  className="icon-btn !border-[var(--ember)]/50 !text-[var(--ember)]"
                  onClick={() => remove(index)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="mt-3 grid gap-3">
              <div>
                <label htmlFor={`faq-q-${item.key}`} className="staff-label">
                  Question
                </label>
                <input
                  id={`faq-q-${item.key}`}
                  className="staff-input"
                  value={item.question}
                  onChange={(e) => update(item.key, 'question', e.target.value)}
                  maxLength={180}
                  placeholder="e.g. What time do doors open?"
                  required
                />
              </div>
              <div>
                <label htmlFor={`faq-a-${item.key}`} className="staff-label">
                  Answer
                </label>
                <textarea
                  id={`faq-a-${item.key}`}
                  className="staff-input"
                  value={item.answer}
                  onChange={(e) => update(item.key, 'answer', e.target.value)}
                  maxLength={1200}
                  rows={3}
                  placeholder="Write the answer exactly as it should appear."
                  required
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div>
        <button type="button" onClick={add} className="staff-btn staff-btn-quiet">
          <Plus size={15} aria-hidden="true" /> Add question
        </button>
      </div>
      {error && <Notice tone="error" role="alert">{error}</Notice>}
      <SaveRow busy={busy} note="Saves the questions, answers and their order for this night." label="Save FAQ" />
    </form>
  );
}

/* Archive flyers ---------------------------------------------------- */

type FlyerDraft = { key: number; src: string; caption: string };

function ArchiveFlyersForm({ event, onUpdated }: FormProps) {
  const nextKey = useRef(-1);
  const [items, setItems] = useState<FlyerDraft[]>(() =>
    event.archiveFlyers.map((flyer) => ({ key: flyer.id, src: flyer.src, caption: flyer.caption })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: number, field: 'src' | 'caption', value: string) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, [field]: value } : item)));
  const move = (index: number, delta: number) =>
    setItems((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const remove = (index: number) => setItems((current) => current.filter((_, i) => i !== index));
  const add = () =>
    setItems((current) => [
      ...current,
      { key: nextKey.current--, src: '', caption: `ARCHIVED - ${event.headline.toUpperCase()}` },
    ]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (items.some((item) => !item.src)) {
      setError('Choose an image for every flyer, or remove the empty row.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ event: EventItem }>(`/api/staff/events/${event.id}/archive-flyers`, {
        method: 'PUT',
        body: { items: items.map(({ src, caption }) => ({ src, caption })) },
      });
      setItems(result.event.archiveFlyers.map((flyer) => ({ key: flyer.id, src: flyer.src, caption: flyer.caption })));
      onUpdated(result.event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the archive flyers.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <Notice>
        After the night ends, the hero flyer and every lineup flyer move into the Archive by themselves. Add extra flyers
        here for the past-night gallery — for example a poster that is not on the lineup. They are shown muted, like
        kept records.
      </Notice>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--ink)]/65">No extra archive flyers for this night.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {items.map((item, index) => (
            <li key={item.key} className="border border-[var(--gold)]/60 bg-[var(--panel)] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-lg italic text-[var(--ember)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Move flyer ${index + 1} up`}
                    className="icon-btn"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move flyer ${index + 1} down`}
                    className="icon-btn"
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove flyer ${index + 1}`}
                    className="icon-btn !border-[var(--ember)]/50 !text-[var(--ember)]"
                    onClick={() => remove(index)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <MediaPicker
                    value={item.src}
                    onChange={(url) => update(item.key, 'src', url)}
                    label={`Archive flyer ${index + 1}`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <label htmlFor={`flyer-cap-${item.key}`} className="staff-label">
                    Caption
                  </label>
                  <input
                    id={`flyer-cap-${item.key}`}
                    className="staff-input"
                    value={item.caption}
                    onChange={(e) => update(item.key, 'caption', e.target.value)}
                    maxLength={90}
                    placeholder={`ARCHIVED - ${event.headline.toUpperCase()}`}
                  />
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
                    Shown under the flyer. Use capitals to match the other archive captions.
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div>
        <button type="button" onClick={add} className="staff-btn staff-btn-quiet">
          <Plus size={15} aria-hidden="true" /> Add archive flyer
        </button>
      </div>
      {error && <Notice tone="error" role="alert">{error}</Notice>}
      <SaveRow busy={busy} note="Saves extra flyers for the Archive gallery." label="Save archive flyers" />
    </form>
  );
}
