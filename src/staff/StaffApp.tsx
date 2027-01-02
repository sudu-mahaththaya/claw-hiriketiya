import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ClipboardList,
  CheckCircle2,
  ExternalLink,
  FileText,
  Images,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
  Ticket as TicketIcon,
  UserRound,
  Wrench,
} from 'lucide-react';
import { ApiError, api } from '../lib/api';
import type { AnalyticsResponse, StaffOverview, Settings } from '../lib/types';
import { StaffContext, useStaff } from './context';
import { Notice, PageHead, StatusBadge, formatLongDateTime } from './ui';
import { lazy, Suspense } from 'react';
const EventsListPage = lazy(() => import('./EventsAdmin').then((m) => ({ default: m.EventsListPage })));
const NewEventPage = lazy(() => import('./EventsAdmin').then((m) => ({ default: m.NewEventPage })));
const EventEditorPage = lazy(() => import('./EventsAdmin').then((m) => ({ default: m.EventEditorPage })));
const ArtistsPage = lazy(() => import('./LibraryAdmin').then((m) => ({ default: m.ArtistsPage })));
const MediaPage = lazy(() => import('./LibraryAdmin').then((m) => ({ default: m.MediaPage })));
const GalleryPage = lazy(() => import('./GalleryAdmin').then((m) => ({ default: m.GalleryPage })));
const ContentPage = lazy(() => import('./ContentAdmin').then((m) => ({ default: m.ContentPage })));
const AnalyticsPage = lazy(() => import('./AnalyticsPage').then((m) => ({ default: m.default })));
const ReservationsPage = lazy(() => import('./ReservationsAdmin').then((m) => ({ default: m.default })));
const OperationsPage = lazy(() => import('./OperationsAdmin').then((m) => ({ default: m.default })));
const TicketsPage = lazy(() => import('./TicketsAdmin').then((m) => ({ default: m.default })));

type StaffUser = { id: number; username: string };

/* ------------------------------------------------------------------ */
/* Staff app: auth, overview data, shell and routes                    */
/* ------------------------------------------------------------------ */

export default function StaffApp() {
  const [authState, setAuthState] = useState<'loading' | 'anon' | 'user'>('loading');
  const [user, setUser] = useState<StaffUser | null>(null);
  const [overview, setOverview] = useState<StaffOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let cancelled = false;
    api<{ user: StaffUser }>('/api/staff/me')
      .then((result) => {
        if (cancelled) return;
        setUser(result.user);
        setAuthState('user');
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setAuthState('anon');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = authState === 'user' ? 'Staff Desk | CLAW Hiriketiya' : 'Staff Login | CLAW Hiriketiya';
    let meta = document.head.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');
  }, [authState]);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const toast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const refreshOverview = useCallback(async (): Promise<StaffOverview | null> => {
    try {
      const data = await api<StaffOverview>('/api/staff/overview');
      setOverview(data);
      setOverviewError(null);
      return data;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setAuthState('anon');
        setOverview(null);
      } else {
        setOverviewError(err instanceof Error ? err.message : 'Could not load staff data.');
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (authState !== 'user') return;
    void refreshOverview();
  }, [authState, refreshOverview]);

  const onLoggedIn = (nextUser: StaffUser) => {
    setUser(nextUser);
    setAuthState('user');
    setOverview(null);
    setOverviewError(null);
  };

  const signOut = async () => {
    try {
      await api<void>('/api/staff/logout', { method: 'POST' });
    } catch {
      /* the local session is cleared either way */
    }
    setUser(null);
    setAuthState('anon');
    setOverview(null);
    setToastMessage(null);
    navigate('/staff', { replace: true });
  };

  if (authState === 'loading') return <StaffLoading />;
  if (authState === 'anon' || !user) return <StaffLogin onLoggedIn={onLoggedIn} />;

  if (!overview) {
    return overviewError ? (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[var(--paper)] px-6 text-center text-[var(--ink)]">
        <img src="/images/club-logo.png" alt="" loading="lazy" decoding="async" className="h-8 w-auto object-contain" />
        <p className="font-display max-w-lg text-3xl font-light">{overviewError}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => void refreshOverview()} className="staff-btn staff-btn-primary">
            Try again
          </button>
          <button type="button" onClick={() => void signOut()} className="staff-btn staff-btn-outline">
            Sign out
          </button>
        </div>
      </div>
    ) : (
      <StaffLoading label="Opening the staff desk…" />
    );
  }

  const contextValue = { user, overview, refreshOverview, toast };

  return (
    <StaffContext.Provider value={contextValue}>
      <StaffShell user={user} onSignOut={() => void signOut()} toastMessage={toastMessage}>
        <Suspense fallback={<StaffLoading label="Opening…" />}>
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="events" element={<EventsListPage />} />
          <Route path="events/new" element={<NewEventPage />} />
          <Route path="events/:id" element={<EventEditorPage />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="content" element={<ContentPage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="artists" element={<ArtistsPage />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="operations" element={<OperationsPage />} />
        <Route path="tickets" element={<TicketsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </Suspense>
      </StaffShell>
    </StaffContext.Provider>
  );
}

/**
 * Loading spinner shown while staff session is being verified.
 */
function StaffLoading({ label = 'Checking your session…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[var(--paper)] px-6 text-center text-[var(--ink)]">
      <img src="/images/club-logo.png" alt="" loading="lazy" decoding="async" className="h-8 w-auto object-contain" />
      <p className="font-display text-2xl font-light italic">{label}</p>
      <span className="sr-only" role="status">
        Loading
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

const STAFF_NAV = [
  { to: '/staff', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/staff/events', label: 'Events', icon: CalendarDays, end: false },
  { to: '/staff/gallery', label: 'Gallery', icon: LayoutGrid, end: false },
  { to: '/staff/content', label: 'Content', icon: FileText, end: false },
  { to: '/staff/reservations', label: 'Reservations', icon: ClipboardList, end: false },
  { to: '/staff/tickets', label: 'Tickets', icon: TicketIcon, end: false },
  { to: '/staff/operations', label: 'Operations', icon: Wrench, end: false },
  { to: '/staff/artists', label: 'Artists', icon: UserRound, end: false },
  { to: '/staff/media', label: 'Media', icon: Images, end: false },
  { to: '/staff/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/staff/settings', label: 'Settings', icon: SettingsIcon, end: false },
];

/**
 * Returns CSS classes for a navigation item based on active state.
 */
function navItemClass(active: boolean, mobile = false) {
  if (mobile) {
    return `inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
      active
        ? 'border-[var(--gold)] bg-[var(--gold)] text-[#15110a]'
        : 'border-[var(--gold)] bg-[var(--panel)] text-[var(--ink)]/75 hover:text-[var(--ink)]'
    }`;
  }
  return `flex min-h-[48px] items-center gap-3 border px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.16em] transition-colors ${
    active
      ? 'border-[var(--gold)] bg-[var(--gold)] text-[#15110a]'
      : 'border-transparent text-[var(--ink)]/70 hover:border-[var(--gold)] hover:bg-[var(--panel-2)] hover:text-[var(--ink)]'
  }`;
}

/**
 * Main staff shell layout with sidebar navigation and content area.
 */
function StaffShell({
  user,
  onSignOut,
  toastMessage,
  children,
}: {
  user: StaffUser;
  onSignOut: () => void;
  toastMessage: string | null;
  children: ReactNode;
}) {
  const location = useLocation();
  const isActive = (item: (typeof STAFF_NAV)[number]) => {
    if (item.end) return location.pathname === item.to || location.pathname === `${item.to}/`;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--gold)]/60 bg-[var(--paper)]/95 backdrop-blur">
        <div className="mx-auto flex min-h-[62px] w-full max-w-[1480px] items-center gap-3 px-4 sm:px-6">
          <Link to="/staff" className="flex min-h-[44px] items-center gap-2.5" aria-label="Staff desk home">
            <img src="/images/club-logo.png" alt="" loading="lazy" decoding="async" className="h-7 w-auto object-contain" />
            <span className="border-l border-[var(--gold)]/40 pl-3 text-[11px] font-medium uppercase tracking-[0.26em] text-[var(--gold)]">
              Staff Desk
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--deep-gold)] transition-colors hover:text-[var(--ember)]"
            >
              <ExternalLink size={13} aria-hidden="true" /> <span className="hidden sm:inline">View site</span>
            </a>
            <span className="hidden text-xs text-[var(--ink)]/50 md:inline">{user.username}</span>
            <button type="button" onClick={onSignOut} className="staff-btn staff-btn-outline staff-btn-sm">
              <LogOut size={13} aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <nav aria-label="Staff sections" className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[var(--gold)]/40 px-4 py-2.5 sm:px-6 lg:hidden">
        {STAFF_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} end={item.end} className={() => navItemClass(isActive(item), true)}>
              <Icon size={13} aria-hidden="true" /> {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="mx-auto flex w-full max-w-[1480px] flex-1">
        <aside className="sticky top-[62px] hidden h-[calc(100vh-62px)] w-60 shrink-0 flex-col border-r border-[var(--gold)]/45 px-5 py-8 lg:flex">
          <p className="px-4 text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--deep-gold)]">Run the nights</p>
          <nav aria-label="Staff sections" className="mt-4 flex flex-col gap-1.5">
            {STAFF_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={() => navItemClass(isActive(item))}>
                  <Icon size={15} aria-hidden="true" /> {item.label}
                </NavLink>
              );
            })}
          </nav>
          <div className="mt-auto border-t border-[var(--gold)]/45 px-4 pt-5">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--deep-gold)]">
              <ShieldCheck size={14} aria-hidden="true" /> Auto archive is on
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
              A night moves to the Archive by itself when its end time passes. Ticket buttons turn off at the same
              moment.
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-24 pt-7 sm:px-6 lg:px-9 lg:pt-9">{children}</main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-[90] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--gold)]/60 bg-[var(--panel-2)] px-5 py-3 text-sm font-medium text-[var(--ink)] shadow-2xl"
        >
          <CheckCircle2 size={17} className="shrink-0 text-[var(--gold)]" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Login                                                               */
/* ------------------------------------------------------------------ */

/**
 * Staff login form component.
 */
function StaffLogin({ onLoggedIn }: { onLoggedIn: (user: StaffUser) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ user: StaffUser }>('/api/staff/login', {
        method: 'POST',
        body: { username, password },
      });
      onLoggedIn(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] lg:grid lg:grid-cols-[1.02fr_1fr]">
      <div className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-[var(--gold)]/20 bg-[var(--paper-shadow)] p-10 text-[var(--ink)] lg:flex xl:p-14">
        <img
          src="/images/club-red-lounge.webp"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="relative flex items-center gap-3">
          <img src="/images/club-logo.png" alt="" loading="lazy" decoding="async" className="h-8 w-auto object-contain" />
          <span className="border-l border-[var(--gold)]/40 pl-3 text-[10px] font-medium uppercase tracking-[0.32em] text-[var(--gold)]">Hiriketiya</span>
        </div>
        <div className="relative mx-auto w-full max-w-md py-8">
          <div className="rounded-[18px] border border-[var(--gold)]/35 bg-[var(--paper-shadow)] p-3 sm:p-4">
            <div className="aspect-[4/5] overflow-hidden rounded-[10px] bg-[var(--paper)]">
              <img src="/images/club-hero-poster.webp" alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </div>
          </div>
          <p className="mt-5 text-center text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--gold)]">
            By day, follow the waves.
          </p>
        </div>
        <div className="relative">
          <p className="font-display text-4xl font-light leading-[1.08] xl:text-5xl">
            Run the next night.
            <br />
            <span className="italic text-[var(--gold)]">No code.</span>
          </p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--ink)]/65">
            Update the date, lineup, tickets and rules. After the last song, the night moves to the Archive by itself.
          </p>
        </div>
      </div>

      <div className="flex min-h-screen flex-col justify-center px-5 py-12 sm:px-10 lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-md">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--deep-gold)] transition-colors hover:text-[var(--ember)]"
          >
            <ArrowLeft size={14} aria-hidden="true" /> Back to the public site
          </Link>

          <div className="mt-10 flex items-center gap-3 lg:hidden">
            <img src="/images/club-logo.png" alt="" loading="lazy" decoding="async" className="h-7 w-auto object-contain" />
            <span className="border-l border-[var(--gold)]/40 pl-3 text-[10px] font-medium uppercase tracking-[0.32em] text-[var(--gold)]">Hiriketiya</span>
          </div>

          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)] lg:mt-0">
            Staff — Private
          </p>
          <h1 className="font-display mt-3 font-light leading-[1.02] text-[clamp(2.8rem,7vw,4.4rem)]">
            Staff <span className="italic text-[var(--ember)]">desk.</span>
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-[var(--ink)]/65">
            Sign in to edit events, lineups, tickets, questions and the flyer library.
          </p>

          <form onSubmit={submit} className="mt-9 flex flex-col gap-5">
            <div>
              <label htmlFor="staff-username" className="staff-label">
                Username
              </label>
              <input
                id="staff-username"
                className="staff-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="staff-password" className="staff-label">
                Password
              </label>
              <input
                id="staff-password"
                type="password"
                className="staff-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {error && (
              <Notice tone="error" role="alert">
                {error}
              </Notice>
            )}
            <button type="submit" disabled={busy} className="staff-btn staff-btn-primary min-h-[52px] w-full">
              {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} aria-hidden="true" />
            </button>
          </form>

          <p className="mt-8 flex items-start gap-2.5 text-xs leading-relaxed text-[var(--ink)]/50">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--deep-gold)]" aria-hidden="true" />
            This area is for CLAW staff only. The public site never shows your login or your edits before you save them.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

/**
 * Hook that returns the current time, updating at the given interval.
 */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/**
 * Live countdown display for an event's start/end times.
 */
function Countdown({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const now = useNow();
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (now >= end) return <p className="font-display text-3xl font-light italic">Archived</p>;
  if (now >= start) {
    const diff = Math.max(0, Math.floor((end - now) / 1000));
    const hours = Math.floor(diff / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    const seconds = diff % 60;
    return (
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--gold)]">Live now</p>
        <p className="font-display mt-2 text-4xl font-light tabular-nums">
          {String(hours).padStart(2, '0')}:{String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
        </p>
        <p className="mt-1 text-xs text-[var(--ink)]/55">until the night ends</p>
      </div>
    );
  }
  const diff = Math.max(0, Math.floor((start - now) / 1000));
  const parts = [
    [Math.floor(diff / 86400), 'Days'],
    [Math.floor((diff % 86400) / 3600), 'Hours'],
    [Math.floor((diff % 3600) / 60), 'Minutes'],
    [diff % 60, 'Seconds'],
  ] as const;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--gold)]">Doors open in</p>
      <div className="mt-3 flex items-start gap-4 sm:gap-5">
        {parts.map(([value, label]) => (
          <div key={label} className="text-center">
            <span className="font-display block text-4xl font-light leading-none tabular-nums sm:text-5xl">
              {String(value).padStart(2, '0')}
            </span>
            <span className="mt-2 block text-[9px] font-semibold uppercase tracking-[0.2em] text-[var(--ink)]/55">
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Staff overview dashboard showing live event, stats, and quick actions.
 */
function OverviewPage() {
  const { overview } = useStaff();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<AnalyticsResponse>('/api/staff/analytics?days=30')
      .then((result) => {
        if (!cancelled) setAnalytics(result);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const next = useMemo(
    () => overview.events.find((event) => event.status === 'upcoming') || overview.events.find((event) => event.status === 'live') || overview.events[0] || null,
    [overview.events],
  );

  const stats = [
    { label: 'Upcoming nights', value: String(overview.upcomingCount), note: 'Live and upcoming' },
    { label: 'In the archive', value: String(overview.archiveCount), note: 'Moved automatically' },
    { label: 'Ticket clicks · 30 days', value: analytics ? String(analytics.totals.ticket) : '—', note: 'Buttons to MyTickets.lk' },
    { label: 'WhatsApp clicks · 30 days', value: analytics ? String(analytics.totals.whatsapp) : '—', note: 'Questions, VIP and more' },
  ];

  return (
    <div>
      <PageHead
        eyebrow="Overview"
        title={
          <>
            The night, <span className="italic text-[var(--ember)]">at a glance.</span>
          </>
        }
        intro="This is the control room. Change a night in Events; the public page, countdown and archive follow straight away."
      />

      {next ? (
        <section className="relative mt-8 overflow-hidden border border-[var(--gold)] bg-[var(--panel)] text-[var(--ink)]">
          <img
            src="/images/club-red-lounge.webp"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.16]"
          />
          <div className="relative flex flex-col gap-8 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:p-10">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--gold)]">
                  {next.archived ? 'Latest in the archive' : next.isLive ? 'On stage now' : 'Next night'}
                </span>
                <StatusBadge event={next} />
              </div>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--ink)]/65">
                {next.weekday} {next.longDate} · {next.doorsLabel} to {next.endLabel}
              </p>
              <h2 className="font-display mt-2 font-light leading-[1.02] text-[clamp(2.2rem,5vw,4rem)] [overflow-wrap:anywhere]">
                {next.headline}
              </h2>
              {next.announcement && (
                <p className="font-display mt-2 text-xl font-light italic text-[var(--ink)]/70">{next.announcement}</p>
              )}
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--ink)]/60">
                {next.archived
                  ? `This night ended ${formatLongDateTime(next.endsAt)} and is kept in the Archive. Ticket buttons are off.`
                  : `It moves to the Archive automatically at ${formatLongDateTime(next.endsAt)}. Ticket buttons turn off at the same moment.`}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to={`/staff/events/${next.id}`}
                  className="staff-btn staff-btn-gold staff-btn-sm"
                >
                  Open event editor <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <a
                  href={next.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="staff-btn staff-btn-sm border border-[var(--gold)]/50 text-[var(--ink)]"
                >
                  View public page <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
            {!next.archived && (
              <div className="shrink-0 border-t border-[var(--gold)]/35 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                <Countdown startsAt={next.startsAt} endsAt={next.endsAt} />
              </div>
            )}
          </div>
        </section>
      ) : (
        <section className="staff-card mt-8 p-8 text-center">
          <p className="font-display text-3xl font-light">No nights yet.</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--ink)]/65">
            Create the first night. The site will show an invitation page straight away.
          </p>
          <Link to="/staff/events/new" className="staff-btn staff-btn-primary mt-6">
            <Plus size={15} aria-hidden="true" /> New night
          </Link>
        </section>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat, index) => {
          const inner = (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--deep-gold)]">{stat.label}</p>
              <p className="font-display mt-3 text-4xl font-light leading-none tabular-nums">{stat.value}</p>
              <p className="mt-3 text-xs text-[var(--ink)]/55">{stat.note}</p>
            </>
          );
          return index >= 2 ? (
            <Link key={stat.label} to="/staff/analytics" className="staff-card group flex min-w-0 flex-col p-5 transition-colors hover:border-[var(--gold)]">
              {inner}
              <span className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--deep-gold)] group-hover:text-[var(--ember)]">
                Open analytics <ArrowUpRight size={12} aria-hidden="true" />
              </span>
            </Link>
          ) : (
            <Link key={stat.label} to="/staff/events" className="staff-card flex min-w-0 flex-col p-5 transition-colors hover:border-[var(--gold)]">
              {inner}
            </Link>
          );
        })}
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {[
          {
            to: '/staff/events/new',
            icon: CalendarDays,
            title: 'Add a new night',
            text: 'Set the date, doors and headline. Copy the lineup and rules from an old night if you like.',
          },
          {
            to: '/staff/artists',
            icon: UserRound,
            title: 'Update artist profiles',
            text: 'Names, flyers and Instagram links. Reuse the same profile on every future lineup.',
          },
          {
            to: '/staff/media',
            icon: Images,
            title: 'Upload flyers',
            text: 'Originals become WebP and are never cropped. Use them anywhere on the site.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="staff-card group flex min-w-0 flex-col p-5 transition-colors hover:border-[var(--gold)] hover:bg-[var(--panel-2)]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--gold)] bg-[var(--paper)]">
                <Icon size={17} className="text-[var(--deep-gold)]" aria-hidden="true" />
              </span>
              <h2 className="font-display mt-4 text-2xl font-light">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]/60">{item.text}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--deep-gold)] group-hover:text-[var(--ember)]">
                Open <ArrowRight size={13} aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

/**
 * Staff settings page for configuring site-wide options.
 */
function SettingsPage() {
  const { overview, refreshOverview, toast } = useStaff();
  const [draft, setDraft] = useState<Settings>(overview.settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof Settings, value: string) => setDraft((current) => ({ ...current, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ settings: Settings }>('/api/staff/settings', { method: 'PUT', body: draft });
      setDraft(result.settings);
      await refreshOverview();
      toast('Contact details saved. Every page is updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl">
      <PageHead
        eyebrow="Settings"
        title={
          <>
            Contact, <span className="italic text-[var(--ember)]">everywhere.</span>
          </>
        }
        intro="These details power the WhatsApp links, map buttons, footer and contact answers on every night. Change them once here."
      />

      <form onSubmit={submit} className="staff-card mt-8 flex flex-col gap-6 p-5 sm:p-8">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="set-whatsapp" className="staff-label">
              WhatsApp number
            </label>
            <input
              id="set-whatsapp"
              className="staff-input"
              value={draft.whatsapp_number}
              onChange={(e) => set('whatsapp_number', e.target.value)}
              inputMode="tel"
              maxLength={20}
              placeholder="94706633633"
              required
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
              Country code first, digits only, no plus sign or spaces. Example: 94706633633. The footer display number is
              built from this.
            </p>
          </div>
          <div>
            <label htmlFor="set-email" className="staff-label">
              Email
            </label>
            <input
              id="set-email"
              type="email"
              className="staff-input"
              value={draft.email}
              onChange={(e) => set('email', e.target.value)}
              maxLength={160}
              required
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">Shown in the footer as an email link.</p>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="set-map" className="staff-label">
              Map link
            </label>
            <input
              id="set-map"
              type="url"
              className="staff-input"
              value={draft.map_url}
              onChange={(e) => set('map_url', e.target.value)}
              maxLength={600}
              placeholder="https://www.google.com/maps/search/?api=1&query=CLAW+Hiriketiya"
              required
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
              Every Open map button uses this link. Keep it as a search link unless CLAW publishes an exact pin.
            </p>
          </div>
          <div>
            <label htmlFor="set-location" className="staff-label">
              Location line
            </label>
            <input
              id="set-location"
              className="staff-input"
              value={draft.location_label}
              onChange={(e) => set('location_label', e.target.value)}
              maxLength={90}
              placeholder="Hiriketiya, Sri Lanka"
              required
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
              Shown in the hero, footer and calendar location. The first part becomes the location stat; the last part
              becomes its note.
            </p>
          </div>
          <div>
            <label htmlFor="set-followers" className="staff-label">
              Facebook followers
            </label>
            <input
              id="set-followers"
              className="staff-input"
              value={draft.facebook_followers}
              onChange={(e) => set('facebook_followers', e.target.value)}
              maxLength={20}
              placeholder="11K"
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/55">
              Shown as “11K followers on Facebook” in the footer and in The Night stats. Leave empty to hide the number.
            </p>
          </div>
        </div>

        {error && <Notice tone="error" role="alert">{error}</Notice>}

        <div className="flex flex-col gap-3 border-t border-[var(--gold)]/50 pt-6 sm:flex-row sm:items-center">
          <button type="submit" disabled={busy} className="staff-btn staff-btn-primary">
            {busy ? 'Saving…' : 'Save contact details'}
          </button>
          <p className="text-xs leading-relaxed text-[var(--ink)]/55">
            Applies to the whole site. Ticket links, dates and notes live inside each night in Events.
          </p>
        </div>
      </form>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="staff-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Ticket links</p>
          <h2 className="font-display mt-1 text-2xl font-light">Tracked on every button</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]/65">
            Each MyTickets.lk button gets its own UTM placement: header, hero, countdown, tickets panel, sticky mobile
            bar, menu and footer. The campaign name is built from the night&apos;s date. The link itself is set per night
            in the Tickets &amp; door tab.
          </p>
        </section>
        <section className="staff-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--deep-gold)]">Staff access</p>
          <h2 className="font-display mt-1 text-2xl font-light">Private by default</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]/65">
            The staff area is excluded from search engines and from the sitemap. To change the login for launch, set{' '}
            <code className="rounded bg-[var(--panel-2)] px-1.5 py-0.5 text-xs">STAFF_USERNAME</code> and{' '}
            <code className="rounded bg-[var(--panel-2)] px-1.5 py-0.5 text-xs">STAFF_PASSWORD</code> before the first start.
            Sessions last seven days.
          </p>
        </section>
      </div>
    </div>
  );
}
