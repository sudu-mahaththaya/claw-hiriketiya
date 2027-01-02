import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, Download, ShieldCheck, Upload } from 'lucide-react';
import { ApiError, api } from '../lib/api';
import type { StaffActivityItem } from '../lib/types';
import { PageHead, Notice } from './ui';
import { useStaff } from './context';

/**
 * Operations admin page for managing venue operations.
 */
export default function OperationsPage() {
  const { toast } = useStaff();
  const [activity, setActivity] = useState<StaffActivityItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadActivity = useCallback(async () => {
    try {
      const result = await api<{ activity: StaffActivityItem[] }>('/api/staff/activity');
      setActivity(result.activity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load activity.');
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  const downloadBackup = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/staff/backup', { credentials: 'same-origin' });
      if (!res.ok) throw new Error('Backup download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `claw-backup-${new Date().toISOString().slice(0, 10)}.sqlite`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast('Database backup downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup download failed.');
    } finally {
      setBusy(false);
    }
  };

  const restoreBackup = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError('Choose a backup file first.');
      return;
    }
    setRestoring(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/staff/restore', { method: 'POST', credentials: 'same-origin', body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(typeof json?.error === 'string' ? json.error : 'Restore failed.', res.status);
      toast('Database restored from backup.');
      await loadActivity();
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setRestoring(false);
    }
  };

  const previewLinks = [
    { label: 'Sold out state', href: '/?preview=sold-out' },
    { label: 'Doors only state', href: '/?preview=doors-only' },
    { label: 'After event state', href: '/?preview=after-event' },
    { label: 'Empty event state', href: '/?preview=empty' },
  ];

  return (
    <div>
      <PageHead
        eyebrow="Operations"
        title={<>Backup, restore, <span className="italic text-[var(--ember)]">release.</span></>}
        intro="Keep a copy of the database, restore it if needed, and check the launch list before the domain goes live."
      />

      {error && <Notice tone="error" className="mt-5">{error}</Notice>}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="staff-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Database backup</p>
          <h2 className="font-display mt-1 text-2xl font-light">Download a copy</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]/65">
            Saves the current SQLite database. Do this before big edits or before a release.
          </p>
          <button type="button" onClick={() => void downloadBackup()} disabled={busy} className="staff-btn staff-btn-primary mt-5">
            <Download size={15} aria-hidden="true" /> {busy ? 'Preparing…' : 'Download backup'}
          </button>
        </section>

        <section className="staff-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Database restore</p>
          <h2 className="font-display mt-1 text-2xl font-light">Restore from backup</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]/65">
            Replaces site data with the uploaded backup. Staff logins are not replaced.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input ref={fileRef} type="file" accept=".sqlite,.db,application/octet-stream" className="staff-input" />
            <button type="button" onClick={() => void restoreBackup()} disabled={restoring} className="staff-btn staff-btn-outline">
              <Upload size={15} aria-hidden="true" /> {restoring ? 'Restoring…' : 'Restore'}
            </button>
          </div>
        </section>
      </div>

      <section className="staff-card mt-6 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Owner preview</p>
        <h2 className="font-display mt-1 text-2xl font-light">Hidden public states</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]/65">
          These links open the public site in test states. Normal visitors do not see controls for them.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {previewLinks.map((item) => (
            <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className="staff-btn staff-btn-outline staff-btn-sm">
              {item.label}
            </a>
          ))}
        </div>
      </section>

      <section className="staff-card mt-6 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Launch checklist</p>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--ink)]/75">
          <li>Set STAFF_USERNAME and STAFF_PASSWORD before the first production start.</li>
          <li>Set SITE_URL to the final public domain.</li>
          <li>Check WhatsApp number, email, map link and location in Settings.</li>
          <li>Upload the final flyer and register it in the media library.</li>
          <li>Download a database backup.</li>
          <li>Run npm run build and npm run build:pages before each release.</li>
        </ul>
      </section>

      <section className="staff-card mt-6 p-5">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-[var(--deep-gold)]" aria-hidden="true" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Recent activity</p>
        </div>
        <div className="mt-4 space-y-3">
          {activity.length === 0 ? (
            <p className="text-sm text-[var(--ink)]/55">No activity recorded yet.</p>
          ) : (
            activity.map((item) => (
              <div key={item.id} className="border-b border-[var(--gold)]/20 pb-3 last:border-0">
                <p className="text-sm font-medium">{item.action}</p>
                <p className="text-xs text-[var(--ink)]/60">{item.detail || 'No details'}</p>
                <p className="mt-1 text-[11px] text-[var(--ink)]/45">
                  {item.username} · {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      <p className="mt-4 text-xs text-[var(--ink)]/55">
        <ShieldCheck size={12} className="mr-1 inline" aria-hidden="true" />
        Staff pages stay private and are excluded from search engines.
      </p>
    </div>
  );
}
