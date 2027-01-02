import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { SiteGalleryItem } from '../lib/types';
import { useStaff } from './context';
import { Field, Notice, PageHead } from './ui';
import MediaPicker from './MediaPicker';

/* ------------------------------------------------------------------ */
/* Club gallery — order, images, captions and alt text                 */
/* ------------------------------------------------------------------ */

/**
 * Gallery management page for staff.
 */
export function GalleryPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);

  const gallery = overview.gallery || [];
  const selected = editing === 'new' ? null : gallery.find((item) => item.id === editing) || null;
  const showForm = editing === 'new' || selected !== null;

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= gallery.length || moving) return;
    const ids = gallery.map((item) => item.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setMoving(true);
    setError(null);
    try {
      await api<{ gallery: SiteGalleryItem[] }>('/api/staff/gallery/order', {
        method: 'PUT',
        body: { ids },
      });
      await refreshOverview();
      toast('Gallery order saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the gallery order.');
    } finally {
      setMoving(false);
    }
  };

  const onSaved = async (item: SiteGalleryItem, created: boolean) => {
    await refreshOverview();
    setEditing(item.id);
    toast(created ? 'Image added to the gallery.' : 'Gallery image saved.');
  };

  const onDeleted = async (item: SiteGalleryItem) => {
    await refreshOverview();
    setEditing(null);
    toast(`${item.caption || 'Image'} removed from the gallery.`);
  };

  return (
    <div>
      <PageHead
        eyebrow="Gallery"
        title={
          <>
            Inside the <span className="italic text-[var(--ember)]">Claw.</span>
          </>
        }
        intro="Manage the public home-page gallery. Pick images from the media library, write short captions and alt text, and set the order with the arrows. Changes go live immediately."
        actions={
          <button type="button" onClick={() => setEditing('new')} className="staff-btn staff-btn-primary">
            <Plus size={15} aria-hidden="true" /> Add image
          </button>
        }
      />

      {error && (
        <div className="mt-6">
          <Notice tone="error" role="alert">
            {error}
          </Notice>
        </div>
      )}

      <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="order-last min-w-0 xl:order-first">
          {gallery.length === 0 ? (
            <div className="staff-card p-8 text-center sm:p-12">
              <ImagePlus size={26} className="mx-auto text-[var(--deep-gold)]" aria-hidden="true" />
              <p className="font-display mt-4 text-3xl font-light">The gallery is empty.</p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink)]/65">
                Add images from the media library. They will fill the home-page gallery in the order you set here.
              </p>
              <button type="button" onClick={() => setEditing('new')} className="staff-btn staff-btn-primary mt-6">
                <Plus size={15} aria-hidden="true" /> Add the first image
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {gallery.map((item, index) => {
                  const active = editing === item.id;
                  return (
                    <article
                      key={item.id}
                      className={`staff-card flex min-w-0 flex-col p-4 transition-colors ${active ? '!border-[var(--gold)] bg-[var(--panel-2)]' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">
                          Frame {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void move(index, -1)}
                            disabled={index === 0 || moving}
                            className="staff-btn staff-btn-quiet staff-btn-sm disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Move ${item.caption || 'image'} up`}
                          >
                            <ArrowUp size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void move(index, 1)}
                            disabled={index === gallery.length - 1 || moving}
                            className="staff-btn staff-btn-quiet staff-btn-sm disabled:cursor-not-allowed disabled:opacity-35"
                            aria-label={`Move ${item.caption || 'image'} down`}
                          >
                            <ArrowDown size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditing(item.id)}
                        className="mt-3 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[14px] border border-[var(--gold)] bg-[var(--paper-shadow)]"
                        aria-label={`Edit ${item.caption || 'gallery image'}`}
                      >
                        <img src={item.src} alt={item.alt} loading="lazy" decoding="async" className="h-full w-full object-contain" />
                      </button>

                      <h2 className="font-display mt-3 text-2xl font-light leading-tight [overflow-wrap:anywhere]">
                        {item.caption || 'Untitled frame'}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink)]/55">
                        {item.alt || 'No alt text yet.'}
                      </p>
                      <div className="mt-auto pt-3">
                        <button
                          type="button"
                          onClick={() => setEditing(item.id)}
                          className="staff-btn staff-btn-quiet staff-btn-sm"
                        >
                          <Pencil size={12} aria-hidden="true" /> Edit image
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              <p className="mt-5 text-xs leading-relaxed text-[var(--ink)]/55">
                The first image is the widest tile. Captions and alt text show under each frame and in the full-size viewer.
              </p>
            </>
          )}
        </div>

        {showForm && (
          <div className="order-first min-w-0 scroll-mt-24 xl:order-last xl:sticky xl:top-24 xl:self-start">
            <GalleryForm
              key={editing === 'new' ? 'new' : `${selected?.id}-${selected?.updatedAt || ''}`}
              item={selected}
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

function GalleryForm({
  item,
  onSaved,
  onDeleted,
  onCancel,
}: {
  item: SiteGalleryItem | null;
  onSaved: (item: SiteGalleryItem, created: boolean) => Promise<void> | void;
  onDeleted: (item: SiteGalleryItem) => Promise<void> | void;
  onCancel: () => void;
}) {
  const [src, setSrc] = useState(item?.src || '');
  const [caption, setCaption] = useState(item?.caption || '');
  const [alt, setAlt] = useState(item?.alt || '');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!src) {
      setError('Choose an image from the media library.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (item) {
        const result = await api<{ item: SiteGalleryItem }>(`/api/staff/gallery/${item.id}`, {
          method: 'PUT',
          body: { src, caption, alt },
        });
        await onSaved(result.item, false);
      } else {
        const result = await api<{ item: SiteGalleryItem }>('/api/staff/gallery', {
          method: 'POST',
          body: { src, caption, alt },
        });
        await onSaved(result.item, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the gallery image.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!item) return;
    const ok = window.confirm(`Remove "${item.caption || 'this image'}" from the gallery?`);
    if (!ok) return;
    setDeleting(true);
    setError(null);
    try {
      await api<void>(`/api/staff/gallery/${item.id}`, { method: 'DELETE' });
      await onDeleted(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the gallery image.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <form onSubmit={submit} className="staff-card flex flex-col gap-5 p-5 sm:p-6" aria-label={item ? 'Edit gallery image' : 'Add gallery image'}>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">
          {item ? 'Edit frame' : 'New frame'}
        </p>
        <h2 className="font-display mt-1 text-3xl font-light">{item ? item.caption || 'Gallery image' : 'Add an image'}</h2>
      </div>

      {error && (
        <Notice tone="error" role="alert">
          {error}
        </Notice>
      )}

      <div>
        <p className="staff-label">Image</p>
        <div className="mt-2">
          <MediaPicker value={src} onChange={setSrc} label="Gallery image" />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
          Choose from the media library or upload a new image. Images are never cropped.
        </p>
      </div>

      <Field label="Caption" htmlFor="gallery-caption" hint="Shown under the image and in the full-size viewer.">
        <input
          id="gallery-caption"
          className="staff-input"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          maxLength={120}
          placeholder="e.g. The golden facade at night"
        />
      </Field>

      <Field label="Alt text" htmlFor="gallery-alt" hint="Describe the image for screen readers and search engines.">
        <input
          id="gallery-alt"
          className="staff-input"
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          maxLength={160}
          placeholder="e.g. CLAW’s golden wave-shaped facade at night"
        />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="staff-btn staff-btn-primary" disabled={busy || deleting}>
          <Save size={15} aria-hidden="true" /> {busy ? 'Saving…' : item ? 'Save changes' : 'Add to gallery'}
        </button>
        <button type="button" onClick={onCancel} className="staff-btn staff-btn-quiet" disabled={busy || deleting}>
          Cancel
        </button>
        {item && (
          <button
            type="button"
            onClick={() => void remove()}
            className="staff-btn staff-btn-danger ml-auto"
            disabled={busy || deleting}
          >
            <Trash2 size={14} aria-hidden="true" /> {deleting ? 'Removing…' : 'Remove'}
          </button>
        )}
      </div>
    </form>
  );
}
