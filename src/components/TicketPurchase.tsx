import { useState } from 'react';
import { api } from '../lib/api';
import type { TicketType } from '../lib/types';

type TicketPurchaseProps = {
  eventId: number;
  ticketTypes: TicketType[];
};

/**
 * Ticket purchase component for CLAW's own ticketing platform.
 * Allows visitors to select a ticket type, quantity, and buyer details,
 * then purchases tickets and displays QR codes.
 */
export function TicketPurchase({ eventId, ticketTypes }: TicketPurchaseProps) {
  const [selectedType, setSelectedType] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [purchasing, setPurchasing] = useState(false);
  const [result, setResult] = useState<{ tickets: { id: number; qrCode: string }[]; ticketType: { name: string; price: number } } | null>(null);
  const [error, setError] = useState('');

  const handlePurchase = async () => {
    if (!selectedType) { setError('Please select a ticket type.'); return; }
    if (!name.trim()) { setError('Please enter your name.'); return; }
    setPurchasing(true);
    setError('');
    try {
      const res = await api<{ tickets: { id: number; qrCode: string }[]; ticketType: { name: string; price: number } }>('/api/tickets/purchase', {
        method: 'POST',
        body: { ticketTypeId: selectedType, quantity, name, email, phone },
      });
      setResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Purchase failed. Please try again.');
    } finally {
      setPurchasing(false);
    }
  };

  if (result) {
    return (
      <div className="club-ticket-result">
        <h3>Tickets confirmed!</h3>
        <p>{result.tickets.length} × {result.ticketType.name}</p>
        <div className="club-ticket-qr-list">
          {result.tickets.map((t) => (
            <div key={t.id} className="club-ticket-qr">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(t.qrCode)}`}
                alt={`Ticket ${t.id} QR code`}
                width={200}
                height={200}
                loading="lazy"
                decoding="async"
              />
              <p className="club-ticket-id">#{t.id}</p>
            </div>
          ))}
        </div>
        <p className="club-ticket-note">Show this QR code at the door. Screenshots are not accepted.</p>
      </div>
    );
  }

  return (
    <div className="club-ticket-purchase">
      <h3>Buy tickets</h3>
      <div className="club-ticket-types">
        {ticketTypes.map((tt) => (
          <button
            key={tt.id}
            type="button"
            className={`club-ticket-type ${selectedType === tt.id ? 'selected' : ''} ${tt.available <= 0 ? 'sold-out' : ''}`}
            onClick={() => tt.available > 0 && setSelectedType(tt.id)}
            disabled={tt.available <= 0}
            aria-pressed={selectedType === tt.id}
          >
            <span className="club-ticket-type-name">{tt.name}</span>
            <span className="club-ticket-type-price">{tt.price > 0 ? `LKR ${tt.price}` : 'Free'}</span>
            <span className="club-ticket-type-avail">{tt.available > 0 ? `${tt.available} available` : 'Sold out'}</span>
          </button>
        ))}
      </div>
      {selectedType && (
        <div className="club-ticket-form">
          <div className="club-field">
            <label htmlFor="ticket-qty">Quantity</label>
            <select id="ticket-qty" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
              {Array.from({ length: Math.min(10, ticketTypes.find((t) => t.id === selectedType)?.available || 1) }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
          <div className="club-field">
            <label htmlFor="ticket-name">Name</label>
            <input id="ticket-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
          </div>
          <div className="club-field">
            <label htmlFor="ticket-email">Email (optional)</label>
            <input id="ticket-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" />
          </div>
          <div className="club-field">
            <label htmlFor="ticket-phone">Phone (optional)</label>
            <input id="ticket-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+94 70 000 0000" />
          </div>
          {error && <p className="club-err" role="alert" aria-live="assertive">{error}</p>}
          <button type="button" className="club-btn club-btn-gold" onClick={handlePurchase} disabled={purchasing}>
            {purchasing ? 'Processing…' : 'Purchase tickets'}
          </button>
        </div>
      )}
    </div>
  );
}
