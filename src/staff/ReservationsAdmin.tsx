import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Download, RefreshCw } from 'lucide-react';
import { ApiError, api } from '../lib/api';
import type { ReservationItem, ReservationStatus } from '../lib/types';
import { PageHead, Notice } from './ui';
import { useStaff } from './context';

const STATUSES: ReservationStatus[] = ['new', 'contacted', 'confirmed', 'cancelled'];

/**
 * Reservations management page for staff.
 */
export default function ReservationsPage() {
  const { toast } = useStaff();
  const [items, setItems] = useState<ReservationItem[]>([]);
  const [filter, setFilter] = useState<ReservationStatus | 'all'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const query = filter === 'all' ? '' : `?status=${filter}`;
      const result = await api<{ reservations: ReservationItem[] }>(`/api/staff/reservations${query}`);
      setItems(result.reservations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load reservations.');
    } finally {
      setBusy(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: number, status: ReservationStatus) => {
    try {
      await api(`/api/staff/reservations/${id}/status`, { method: 'PUT', body: { status } });
      setItems((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
      toast('Reservation status updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Reservations"
        title={<>Table requests, <span className="italic text-[var(--ember)]">saved.</span></>}
        intro="Every WhatsApp table and VIP request is saved here before it opens. Mark each one as you follow up."
        actions={
          <>
            <a href="/api/staff/reservations/export.csv" className="staff-btn staff-btn-outline staff-btn-sm">
              <Download size={14} aria-hidden="true" /> Export CSV
            </a>
            <button type="button" onClick={() => void load()} className="staff-btn staff-btn-outline staff-btn-sm">
              <RefreshCw size={14} aria-hidden="true" /> Refresh
            </button>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2">
        {(['all', ...STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`staff-btn staff-btn-sm ${filter === status ? 'staff-btn-primary' : 'staff-btn-outline'}`}
          >
            {status === 'all' ? 'All' : status}
          </button>
        ))}
      </div>

      {error && <Notice tone="error" className="mt-5">{error}</Notice>}

      <div className="staff-card mt-6 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-[var(--gold)]/50 text-[11px] uppercase tracking-[0.18em] text-[var(--deep-gold)]">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Guest</th>
              <th className="px-4 py-3">Date / time</th>
              <th className="px-4 py-3">Guests / area</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[var(--ink)]/55">
                  {busy ? 'Loading…' : 'No requests yet.'}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="border-b border-[var(--gold)]/20 align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-[var(--ink)]/65">
                    {new Date(item.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium">{item.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {item.date} {item.time}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {item.guests || '—'} · {item.area || '—'}
                  </td>
                  <td className="px-4 py-3">{item.phone || '—'}</td>
                  <td className="px-4 py-3 max-w-[260px] text-xs text-[var(--ink)]/70">{item.notes || '—'}</td>
                  <td className="px-4 py-3">
                    <select
                      value={item.status}
                      onChange={(e) => void updateStatus(item.id, e.target.value as ReservationStatus)}
                      className="staff-input staff-input-sm"
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-[var(--ink)]/55">
        <ClipboardList size={12} className="mr-1 inline" aria-hidden="true" />
        CSV export includes all requests, including cancelled ones.
      </p>
    </div>
  );
}
