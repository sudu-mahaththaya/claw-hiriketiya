import { useState } from 'react';
import { useStaff } from './context';
import { PageHead, Notice } from './ui';

/**
 * Staff page for managing ticket types and checking in tickets.
 * Allows creating/editing ticket types per event and scanning QR codes for entry.
 */
export default function TicketsAdmin() {
  const { overview, toast } = useStaff();
  const [tab, setTab] = useState<'types' | 'checkin'>('types');

  return (
    <div>
      <PageHead
        eyebrow="Staff desk"
        title="Tickets"
        intro="Manage ticket types per event and check in attendees at the door."
      />
      <div className="flex gap-3 mb-6">
        <button
          type="button"
          className={`club-btn ${tab === 'types' ? 'club-btn-gold' : 'club-btn-ghost'}`}
          onClick={() => setTab('types')}
        >
          Ticket types
        </button>
        <button
          type="button"
          className={`club-btn ${tab === 'checkin' ? 'club-btn-gold' : 'club-btn-ghost'}`}
          onClick={() => setTab('checkin')}
        >
          Check-in
        </button>
      </div>
      {tab === 'types' && (
        <div className="club-event-text">
          <p>Ticket types are managed per event. Go to <strong>Events</strong> → select an event → manage ticket types.</p>
          <p className="mt-2">Available events: {overview.events.length}</p>
        </div>
      )}
      {tab === 'checkin' && (
        <CheckInPanel />
      )}
    </div>
  );
}

function CheckInPanel() {
  const { toast } = useStaff();
  const [qr, setQr] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleCheckIn = async () => {
    if (!qr.trim()) { setError('Enter a QR code.'); return; }
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/staff/tickets/check-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ qrCode: qr.trim() }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error || 'Check-in failed.');
      setResult(`Ticket #${body.ticket.id} checked in successfully. Type: ${body.ticket.type_name}`);
      setQr('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Check-in failed.');
    }
  };

  return (
    <div>
      <div className="club-field">
        <label htmlFor="checkin-qr">QR code</label>
        <input
          id="checkin-qr"
          type="text"
          value={qr}
          onChange={(e) => setQr(e.target.value)}
          placeholder="Scan or paste QR code"
          aria-describedby="checkin-help"
        />
        <small id="checkin-help" className="club-hint">Paste the QR code from the ticket.</small>
      </div>
      {error && <p className="club-err" role="alert" aria-live="assertive">{error}</p>}
      {result && <p className="club-success" role="status" aria-live="polite">{result}</p>}
      <button type="button" className="club-btn club-btn-gold mt-4" onClick={handleCheckIn}>
        Check in
      </button>
    </div>
  );
}
