import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Upload, X } from 'lucide-react';
import { api } from '../lib/api';
import type { MediaItem } from '../lib/types';
import { useStaff } from './context';
import { Notice } from './ui';

type Props = {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  allowEmpty?: boolean;
};

/**
 * Media picker component for selecting artwork from the library.
 */
export default function MediaPicker({ value, onChange, label = 'Artwork', allowEmpty = false }: Props) {
  const { overview, refreshOverview } = useStaff();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const media = overview.media;
  const selected = media.find((item) => item.url === value);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (item: MediaItem) => {
    onChange(item.url);
    setError(null);
    setOpen(false);
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const result = await api<{ media: MediaItem }>('/api/staff/media', { method: 'POST', body: form });
      await refreshOverview();
      onChange(result.media.url);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Try again.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div>
      <div className="flex min-w-0 items-center gap-4 border border-[var(--gold)]/70 bg-[var(--panel)] p-3">
        <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-[var(--gold)]/70 bg-[var(--paper-shadow)]">
          {value ? (
            selected?.kind === 'video' ? (
              <video src={value} className="h-full w-full object-contain" muted playsInline />
            ) : (
              <img src={value} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
            )
          ) : (
            <ImagePlus size={22} className="text-[var(--deep-gold)]" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">{label}</p>
          <p className="mt-1 truncate text-sm text-[var(--ink)]/75">
            {value ? selected?.originalName || selected?.filename || 'Selected image' : 'No image chosen yet'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="staff-btn staff-btn-quiet staff-btn-sm" onClick={() => setOpen(true)}>
              {value ? 'Change image' : 'Choose image'}
            </button>
            {value && allowEmpty && (
              <button type="button" className="staff-btn staff-btn-danger staff-btn-sm" onClick={() => onChange('')}>
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[70] overflow-y-auto bg-black/80 px-4 py-6 sm:px-6"
          role="dialog"
          aria-modal="true"
          aria-label="Choose an image from the media library"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="mx-auto w-full max-w-4xl border border-[var(--gold)] bg-[var(--paper)] p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--gold)]/60 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Media library</p>
                <h2 className="font-display mt-1 text-3xl font-light">Choose artwork</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close media library"
                onClick={() => setOpen(false)}
                className="icon-btn rounded-full"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-[var(--ink)]/65">
                Built-in artwork and your uploads. Uploads become WebP and are never cropped.
              </p>
              <div>
                <input
                  ref={fileRef}
                  id="picker-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/quicktime,video/webm"
                  className="sr-only"
                  disabled={uploading}
                  onChange={(e) => void upload(e.target.files?.[0])}
                />
                <label htmlFor="picker-upload" className={`staff-btn staff-btn-primary staff-btn-sm ${uploading ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}>
                  <Upload size={14} aria-hidden="true" /> {uploading ? 'Converting…' : 'Upload new'}
                </label>
              </div>
            </div>
            {error && (
              <div className="mt-4">
                <Notice tone="error" role="alert">{error}</Notice>
              </div>
            )}

            <div className="mt-6 grid max-h-[58vh] grid-cols-2 gap-4 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
              {media.map((item) => {
                const active = item.url === value;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => choose(item)}
                    className={`group flex min-w-0 flex-col border p-2 text-left transition-colors ${
                      active ? 'border-[var(--gold)] bg-[var(--panel-2)] shadow-sm' : 'border-[var(--gold)]/60 bg-[var(--panel)] hover:border-[var(--gold)]'
                    }`}
                  >
                    <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[var(--paper-shadow)]">
                      {item.kind === 'video' ? (
                        <video src={item.url} poster={item.poster || undefined} className="h-full w-full object-contain" muted playsInline preload="metadata" />
                      ) : (
                        <img src={item.url} alt="" className="h-full w-full object-contain" loading="lazy" />
                      )}
                      {active && (
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--panel)] text-[var(--ink)]">
                          <Check size={14} aria-hidden="true" />
                        </span>
                      )}
                    </span>
                    <span className="mt-2 block truncate text-xs font-medium">{item.originalName || item.filename}</span>
                    <span className="mt-0.5 block text-[10px] uppercase tracking-[0.16em] text-[var(--deep-gold)]">
                      {item.builtIn ? 'Built-in' : 'Upload'}
                      {item.width ? ` · ${item.width}×${item.height}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
