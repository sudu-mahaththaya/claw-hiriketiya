import { useEffect, useState } from 'react';
import { ArrowUpRight, BarChart3, MapPin, MessageCircle, RefreshCw, Smartphone, Ticket, Users } from 'lucide-react';
import { api } from '../lib/api';
import type { AnalyticsResponse } from '../lib/types';
import { Notice, PageHead, humanise } from './ui';

const PERIODS = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 3650, label: 'All time' },
];

/**
 * Analytics dashboard page for staff.
 */
export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [tickets, setTickets] = useState<any[]>([]);

  useEffect(() => {
    api<{ tickets: any[] }>('/api/staff/tickets')
      .then((r) => setTickets(r.tickets))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api<AnalyticsResponse>(`/api/staff/analytics?days=${days}`)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load analytics.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [days, attempt]);

  const deviceTotal = data ? data.byDevice.mobile + data.byDevice.desktop : 0;
  const mobilePct = deviceTotal ? Math.round((data!.byDevice.mobile / deviceTotal) * 100) : 0;
  const desktopPct = deviceTotal ? 100 - mobilePct : 0;
  const chartDays = data?.byDay || [];
  const chartMax = Math.max(1, ...chartDays.map((day) => Math.max(day.ticket, day.whatsapp)));
  const labelEvery = Math.max(1, Math.ceil(chartDays.length / 10));

  const cards = data
    ? [
        {
          label: 'Ticket clicks',
          value: data.totals.ticket,
          note: 'Buttons to MyTickets.lk',
          icon: Ticket,
        },
        {
          label: 'WhatsApp clicks',
          value: data.totals.whatsapp,
          note: 'Questions, VIP and next-night asks',
          icon: MessageCircle,
        },
        {
          label: 'Map clicks',
          value: data.totals.map,
          note: 'Map buttons on event pages',
          icon: MapPin,
        },
        {
          label: 'VIP requests',
          value: data.totals.vip,
          note: 'Table messages sent to WhatsApp',
          icon: Users,
        },
      ]
    : [];

  return (
    <div>
      <PageHead
        eyebrow="Analytics"
        title={
          <>
            Every click, <span className="italic text-[var(--ember)]">counted.</span>
          </>
        }
        intro="First-party counts from theclaw.lk: ticket buttons, WhatsApp buttons, map buttons and VIP table messages. Each ticket link also carries UTM tags for MyTickets.lk."
        actions={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Time period">
            {PERIODS.map((period) => (
              <button
                key={period.days}
                type="button"
                aria-pressed={days === period.days}
                onClick={() => setDays(period.days)}
                className={`min-h-[40px] rounded-full border px-4 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                  days === period.days
                    ? 'border-[var(--gold)] bg-[var(--gold)] text-[#15110a]'
                    : 'border-[var(--gold)] text-[var(--ink)] hover:bg-[var(--panel-2)]'
                }`}
              >
                {period.label}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <div className="mt-6">
          <Notice tone="error" role="alert">
            {error}{' '}
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-semibold underline underline-offset-2">
              Try again
            </button>
          </Notice>
        </div>
      )}

      {loading && !data ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading analytics">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="staff-card h-36 animate-pulse p-5" />
          ))}
        </div>
      ) : data ? (
        <div className={`mt-8 flex flex-col gap-7 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {/* Headline numbers */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <section key={card.label} className="staff-card flex min-w-0 flex-col p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">
                      {card.label}
                    </p>
                    <Icon size={18} className="shrink-0 text-[var(--deep-gold)]" aria-hidden="true" />
                  </div>
                  <p className="font-display mt-4 text-5xl font-light leading-none tabular-nums">{card.value}</p>
                  <p className="mt-3 text-xs leading-relaxed text-[var(--ink)]/55">{card.note}</p>
                </section>
              );
            })}
          </div>

          {/* Placements */}
          <section className="staff-card min-w-0 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Placement</p>
                <h2 className="font-display mt-1 text-2xl font-light sm:text-3xl">Which button did the work?</h2>
              </div>
              <p className="text-xs text-[var(--ink)]/55">{data.totals.all} tracked clicks in this period</p>
            </div>
            {data.byPlacement.length === 0 ? (
              <div className="mt-5 border border-dashed border-[var(--gold)] px-5 py-8 text-center">
                <BarChart3 size={22} className="mx-auto text-[var(--deep-gold)]" aria-hidden="true" />
                <p className="font-display mt-3 text-2xl font-light">No tracked clicks yet.</p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--ink)]/60">
                  Open the public site and press a ticket, WhatsApp, map or VIP button. The count appears here straight
                  away. Each placement is counted on its own.
                </p>
                <a href="/" target="_blank" rel="noopener noreferrer" className="staff-btn staff-btn-outline staff-btn-sm mt-5">
                  Open the public site <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--gold)] text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)]">
                      <th scope="col" className="py-3 pr-4">Placement</th>
                      <th scope="col" className="px-3 py-3 text-right">Tickets</th>
                      <th scope="col" className="px-3 py-3 text-right">WhatsApp</th>
                      <th scope="col" className="px-3 py-3 text-right">Map</th>
                      <th scope="col" className="px-3 py-3 text-right">VIP</th>
                      <th scope="col" className="py-3 pl-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byPlacement.map((row) => (
                      <tr key={row.placement} className="border-b border-[var(--gold)]/35 text-sm last:border-b-0">
                        <th scope="row" className="py-3 pr-4 font-medium">{humanise(row.placement)}</th>
                        <td className="px-3 py-3 text-right tabular-nums">{row.ticket || '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.whatsapp || '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.map || '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.vip || '—'}</td>
                        <td className="py-3 pl-3 text-right font-semibold tabular-nums">{row.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Device and per-night */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="staff-card min-w-0 p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Smartphone size={16} className="text-[var(--deep-gold)]" aria-hidden="true" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Device</p>
              </div>
              <h2 className="font-display mt-1 text-2xl font-light sm:text-3xl">Phone or computer?</h2>
              {deviceTotal === 0 ? (
                <p className="mt-4 text-sm text-[var(--ink)]/60">No clicks to split yet.</p>
              ) : (
                <div className="mt-6 flex flex-col gap-5">
                  {[
                    { label: 'Mobile', value: data.byDevice.mobile, pct: mobilePct },
                    { label: 'Desktop and tablet', value: data.byDevice.desktop, pct: desktopPct },
                  ].map((row) => (
                    <div key={row.label}>
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="text-sm font-medium">{row.label}</span>
                        <span className="text-sm tabular-nums text-[var(--ink)]/70">
                          {row.value} <span className="text-[var(--ink)]/45">· {row.pct}%</span>
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--paper-shadow)]">
                        <div
                          className={`h-full rounded-full ${row.label === 'Mobile' ? 'bg-[var(--ember)]' : 'bg-[var(--ink)]'}`}
                          style={{ width: `${Math.max(row.value ? 3 : 0, row.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="staff-card min-w-0 p-5 sm:p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">By night</p>
              <h2 className="font-display mt-1 text-2xl font-light sm:text-3xl">Which night pulls?</h2>
              {data.byEvent.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--ink)]/60">No clicks to group yet.</p>
              ) : (
                <ul className="mt-5 flex flex-col">
                  {data.byEvent.map((row) => (
                    <li key={row.eventId ?? 'general'} className="flex min-w-0 items-center gap-4 border-b border-[var(--gold)]/35 py-3 last:border-b-0">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{row.headline}</p>
                        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--deep-gold)]">
                          {row.ticket} tickets · {row.whatsapp} WhatsApp · {row.map} map
                        </p>
                      </div>
                      <span className="font-display text-2xl font-light tabular-nums">{row.total}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Daily activity */}
          <section className="staff-card min-w-0 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Daily activity</p>
                <h2 className="font-display mt-1 text-2xl font-light sm:text-3xl">Ticket and WhatsApp clicks by day</h2>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ink)]/65">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 bg-[var(--ink)]" aria-hidden="true" /> Tickets
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 bg-[var(--gold)]" aria-hidden="true" /> WhatsApp
                </span>
              </div>
            </div>
            {chartDays.length === 0 ? (
              <div className="mt-5 border border-dashed border-[var(--gold)] px-5 py-8 text-center">
                <p className="font-display text-2xl font-light">No activity in this period yet.</p>
                <p className="mt-2 text-sm text-[var(--ink)]/60">New clicks will draw the chart here.</p>
              </div>
            ) : (
              <>
                <div className="mt-6 flex h-52 items-end gap-1.5 overflow-x-auto border-b border-[var(--gold)]/70 pb-0.5" role="img" aria-label="Bar chart of ticket and WhatsApp clicks by day">
                  {chartDays.map((day, i) => {
                    const ticketH = day.ticket ? Math.max(5, Math.round((day.ticket / chartMax) * 100)) : 0;
                    const whatsH = day.whatsapp ? Math.max(5, Math.round((day.whatsapp / chartMax) * 100)) : 0;
                    const showLabel = i === 0 || i === chartDays.length - 1 || i % labelEvery === 0;
                    return (
                      <div key={day.date} className="flex h-full min-w-[18px] flex-1 flex-col justify-end">
                        <div
                          className="flex h-full items-end justify-center gap-[3px]"
                          title={`${day.date}: ${day.ticket} ticket, ${day.whatsapp} WhatsApp, ${day.map} map`}
                        >
                          <span className="w-1/3 max-w-[16px] rounded-t-sm bg-[var(--ink)]" style={{ height: `${ticketH}%` }} />
                          <span className="w-1/3 max-w-[16px] rounded-t-sm bg-[var(--gold)]" style={{ height: `${whatsH}%` }} />
                        </div>
                        <span className="mt-2 block h-4 text-center text-[9px] tabular-nums text-[var(--ink)]/45">
                          {showLabel ? day.date.slice(5) : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-[var(--ink)]/55">
                  Each pair of bars is one day in Sri Lanka time. Hover a bar to see the exact counts. Map clicks are in
                  the placement table above.
                </p>
              </>
            )}
          </section>
        </div>
      ) : null}

      {/* Ticket sales summary */}
      {tickets.length > 0 && (
        <section className="staff-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold mb-4">CLAW ticket sales</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="text-center">
              <p className="text-2xl font-bold">{tickets.length}</p>
              <p className="text-xs text-[var(--ink)]/60">Total tickets sold</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold">{tickets.filter((t) => t.status === 'checked_in').length}</p>
              <p className="text-xs text-[var(--ink)]/60">Checked in</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold">{tickets.filter((t) => t.status === 'valid').length}</p>
              <p className="text-xs text-[var(--ink)]/60">Pending entry</p>
            </div>
          </div>
        </section>
      )}

      {error && !data && (
        <div className="mt-6">
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="staff-btn staff-btn-primary">
            <RefreshCw size={14} aria-hidden="true" /> Try again
          </button>
        </div>
      )}
    </div>
  );
}
