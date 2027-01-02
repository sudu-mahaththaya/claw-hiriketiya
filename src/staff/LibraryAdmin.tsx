import { useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Pencil, Plus, Save, Trash2, Upload, UserRound } from 'lucide-react';
import { api } from '../lib/api';
import type { Artist, MediaItem } from '../lib/types';
import { useStaff } from './context';
import { Field, Notice, PageHead, formatBytes } from './ui';
import MediaPicker from './MediaPicker';

/* ------------------------------------------------------------------ */
/* Artists                                                             */
/* ------------------------------------------------------------------ */

/**
 * Artists management page for the staff desk.
 */
export function ArtistsPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const selected = editing === 'new' ? null : overview.artists.find((artist) => artist.id === editing) || null;
  const showForm = editing === 'new' || selected !== null;

  const openEditing = (value: number | 'new' | null) => {
    setEditing(value);
    if (value !== null && typeof window !== 'undefined' && window.innerWidth < 1280) {
      window.requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  const onSaved = async (artist: Artist, created: boolean) => {
    await refreshOverview();
    setEditing(artist.id);
    toast(created ? 'Artist profile created.' : 'Artist profile saved.');
  };

  const onDeleted = async (artist: Artist) => {
    await refreshOverview();
    setEditing(null);
    toast(`${artist.name} deleted.`);
  };

  return (
    <div>
      <PageHead
        eyebrow="Artists"
        title={
          <>
            Profiles that <span className="italic text-[var(--ember)]">travel.</span>
          </>
        }
        intro="One profile per artist: name, flyer, short note and Instagram link. Attach the same profile to any lineup, now or next season."
        actions={
          <button type="button" onClick={() => openEditing('new')} className="staff-btn staff-btn-primary">
            <Plus size={15} aria-hidden="true" /> New artist
          </button>
        }
      />

      <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="order-last min-w-0 xl:order-first">
          {overview.artists.length === 0 ? (
            <div className="staff-card p-8 text-center sm:p-12">
              <UserRound size={26} className="mx-auto text-[var(--deep-gold)]" aria-hidden="true" />
              <p className="font-display mt-4 text-3xl font-light">No artist profiles yet.</p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink)]/65">
                Create a profile for each artist. You can then attach it to any night from the Lineup tab.
              </p>
              <button type="button" onClick={() => openEditing('new')} className="staff-btn staff-btn-primary mt-6">
                <Plus size={15} aria-hidden="true" /> Create the first profile
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {overview.artists.map((artist) => {
                const active = editing === artist.id;
                return (
                  <article
                    key={artist.id}
                    className={`staff-card flex min-w-0 gap-4 p-4 transition-colors ${active ? '!border-[var(--gold)] bg-[var(--panel-2)]' : ''}`}
                  >
                    <div className="flex h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--gold)] bg-[var(--paper-shadow)]">
                      {artist.flyer ? (
                        <img src={artist.flyer} alt="" className="h-full w-full object-contain" loading="lazy" />
                      ) : (
                        <UserRound size={24} className="text-[var(--deep-gold)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h2 className="font-display text-2xl font-light leading-tight [overflow-wrap:anywhere]">
                        {artist.name}
                      </h2>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)]">
                        {artist.eventCount ? `In ${artist.eventCount} ${artist.eventCount === 1 ? 'lineup' : 'lineups'}` : 'Not in a lineup yet'}
                      </p>
                      {artist.bio && (
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--ink)]/65">{artist.bio}</p>
                      )}
                      <div className="mt-auto pt-3">
                        <button
                          type="button"
                          onClick={() => openEditing(artist.id)}
                          className="staff-btn staff-btn-quiet staff-btn-sm"
                        >
                          <Pencil size={12} aria-hidden="true" /> Edit profile
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {showForm && (
          <div ref={formRef} className="order-first min-w-0 scroll-mt-24 xl:order-last xl:sticky xl:top-24 xl:self-start">
            <ArtistForm
              key={editing === 'new' ? 'new' : `${selected?.id}-${selected?.updatedAt}`}
              artist={selected}
              onSaved={onSaved}
              onDeleted={onDeleted}
              onCancel={() => setEditing(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ArtistForm({
  artist,
  onSaved,
  onDeleted,
  onCancel,
}: {
  artist: Artist | null;
  onSaved: (artist: Artist, created: boolean) => Promise<void> | void;
  onDeleted: (artist: Artist) => Promise<void> | void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(artist?.name || '');
  const [flyer, setFlyer] = useState(artist?.flyer || '');
  const [bio, setBio] = useState(artist?.bio || '');
  const [instagram, setInstagram] = useState(artist?.instagram || '');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (artist) {
        const result = await api<{ artist: Artist }>(`/api/staff/artists/${artist.id}`, {
          method: 'PUT',
          body: { name, flyer, bio, instagram },
        });
        await onSaved(result.artist, false);
      } else {
        const result = await api<{ artist: Artist }>('/api/staff/artists', {
          method: 'POST',
          body: { name, flyer, bio, instagram },
        });
        await onSaved(result.artist, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the artist profile.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!artist) return;
    const ok = window.confirm(`Delete the artist profile "${artist.name}"? This cannot be undone.`);
    if (!ok) return;
    setDeleting(true);
    setError(null);
    try {
      await api<void>(`/api/staff/artists/${artist.id}`, { method: 'DELETE' });
      await onDeleted(artist);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the artist profile.');
    } finally {
      setDeleting(false);
    }
  };

  const inUse = (artist?.eventCount || 0) > 0;

  return (
    <form onSubmit={submit} className="staff-card flex flex-col gap-5 p-5 sm:p-6" aria-label={artist ? 'Edit artist' : 'New artist'}>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">
          {artist ? 'Edit profile' : 'New profile'}
        </p>
        <h2 className="font-display mt-1 text-3xl font-light">{artist ? artist.name : 'Add an artist'}</h2>
      </div>

      <Field label="Artist name" htmlFor="artist-name">
        <input
          id="artist-name"
          className="staff-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="e.g. DJ SHEY"
          required
        />
      </Field>

      <div>
        <p className="staff-label">Flyer or portrait</p>
        <div className="mt-2">
          <MediaPicker value={flyer} onChange={setFlyer} label="Artist artwork" allowEmpty />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
          Shown in the artist&apos;s arch frame and used in the Archive after the night. Leave empty to show initials.
        </p>
      </div>

      <Field label="Short profile (optional)" htmlFor="artist-bio" hint="One or two sentences. Shown under the artist flyer on the public page.">
        <textarea
          id="artist-bio"
          className="staff-input"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="A line about their sound or story."
        />
      </Field>

      <Field label="Instagram link (optional)" htmlFor="artist-instagram" hint="Full link, starting with https://.">
        <input
          id="artist-instagram"
          type="url"
          className="staff-input"
          value={instagram}
          onChange={(e) => setInstagram(e.target.value)}
          maxLength={300}
          placeholder="https://instagram.com/..."
        />
      </Field>

      {error && <Notice tone="error" role="alert">{error}</Notice>}

      <div className="flex flex-col gap-3 border-t border-[var(--gold)]/50 pt-5">
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" disabled={busy || deleting} className="staff-btn staff-btn-primary">
            <Save size={15} aria-hidden="true" /> {busy ? 'Saving…' : artist ? 'Save profile' : 'Create profile'}
          </button>
          <button type="button" onClick={onCancel} disabled={busy || deleting} className="staff-btn staff-btn-outline">
            Close
          </button>
        </div>
        {artist && (
          <div className="mt-1">
            {inUse ? (
              <p className="text-xs leading-relaxed text-[var(--ink)]/55">
                This profile is in {artist.eventCount} {artist.eventCount === 1 ? 'lineup' : 'lineups'}. Remove it from
                those lineups before deleting.
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void remove()}
                disabled={busy || deleting}
                className="staff-btn staff-btn-danger staff-btn-sm"
              >
                <Trash2 size={13} aria-hidden="true" /> {deleting ? 'Deleting…' : 'Delete profile'}
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Media library                                                       */
/* ------------------------------------------------------------------ */

/**
 * Media library management page.
 */
export function MediaPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    setBusy(true);
    setError(null);
    let added = 0;
    let firstError: string | null = null;
    for (let i = 0; i < list.length; i += 1) {
      setProgress(`Converting ${i + 1} of ${list.length}…`);
      const form = new FormData();
      form.append('file', list[i]);
      try {
        await api<{ media: MediaItem }>('/api/staff/media', { method: 'POST', body: form });
        added += 1;
      } catch (err) {
        if (!firstError) firstError = `${list[i].name}: ${err instanceof Error ? err.message : 'Upload failed.'}`;
      }
    }
    await refreshOverview();
    setBusy(false);
    setProgress('');
    if (fileRef.current) fileRef.current.value = '';
    if (added > 0) toast(`${added} ${added === 1 ? 'file' : 'files'} added to the library.`);
    if (firstError) setError(firstError);
  };

  const remove = async (item: MediaItem) => {
    const ok = window.confirm(`Delete "${item.originalName || item.filename}" from the media library? This cannot be undone.`);
    if (!ok) return;
    setDeletingId(item.id);
    setError(null);
    try {
      await api<void>(`/api/staff/media/${item.id}`, { method: 'DELETE' });
      await refreshOverview();
      toast('Image deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the image.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <PageHead
        eyebrow="Media library"
        title={
          <>
            Every flyer, <span className="italic text-[var(--ember)]">kept sharp.</span>
          </>
        }
        intro="Uploads are converted to WebP and scaled to fit inside 2000px. Nothing is cropped. The original file name is kept for reference."
      />

      <div className="mt-8">
        <input
          ref={fileRef}
          id="media-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/quicktime,video/webm"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={(e) => void uploadFiles(e.target.files)}
        />
        <label
          htmlFor="media-upload"
          className={`flex min-h-[150px] flex-col items-center justify-center gap-3 border border-dashed border-[var(--gold)] bg-[var(--panel)] px-6 py-8 text-center transition-colors ${
            busy ? 'cursor-wait opacity-70' : 'cursor-pointer hover:bg-[var(--panel-2)]'
          }`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--paper)]">
            {busy ? (
              <ImagePlus size={20} className="text-[var(--deep-gold)]" aria-hidden="true" />
            ) : (
              <Upload size={20} className="text-[var(--deep-gold)]" aria-hidden="true" />
            )}
          </span>
          <span className="font-display text-2xl font-light">
            {busy ? progress || 'Uploading…' : 'Drop in a flyer, or choose images'}
          </span>
          <span className="text-xs leading-relaxed text-[var(--ink)]/55">
            Images or videos · up to 120 MB each · choose more than one at a time
          </span>
        </label>
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error" role="alert">{error}</Notice>
        </div>
      )}

      <div className="mt-8 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl font-light">All artwork</h2>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)]">
          {overview.media.length} {overview.media.length === 1 ? 'image' : 'images'}
        </p>
      </div>

      {overview.media.length === 0 ? (
        <div className="staff-card mt-5 p-8 text-center">
          <p className="font-display text-2xl font-light">The library is empty.</p>
          <p className="mt-2 text-sm text-[var(--ink)]/60">Upload the first flyer above.</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {overview.media.map((item) => (
            <article key={item.id} className="staff-card flex min-w-0 flex-col p-3">
              <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-[var(--gold)]/40 bg-[var(--paper-shadow)]/70">
                {item.kind === 'video' ? (
                  <video src={item.url} poster={item.poster || undefined} className="h-full w-full object-contain" muted playsInline preload="metadata" />
                ) : (
                  <img src={item.url} alt="" className="h-full w-full object-contain" loading="lazy" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col pt-3">
                <p className="truncate text-sm font-medium" title={item.originalName || item.filename}>
                  {item.originalName || item.filename}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--deep-gold)]">
                  {item.builtIn ? 'Built-in artwork' : 'Upload'}
                  {item.width ? ` · ${item.width}×${item.height}` : ''} · {formatBytes(item.bytes)}
                </p>
                <div className="mt-4 flex min-h-[38px] items-center">
                  {item.builtIn ? (
                    <span className="text-xs text-[var(--ink)]/50">Kept for the site design</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void remove(item)}
                      disabled={deletingId === item.id}
                      className="staff-btn staff-btn-danger staff-btn-sm"
                    >
                      <Trash2 size={13} aria-hidden="true" /> {deletingId === item.id ? 'Deleting…' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
