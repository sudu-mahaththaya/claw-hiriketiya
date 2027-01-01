import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ClubExperiencePage from './pages/ClubExperience';
import ClubEventPage from './pages/ClubEventPage';
import StaffApp from './staff/StaffApp';

/**
 * Manages scroll position on route changes.
 * Handles hash-based scrolling (e.g., #past) and legacy /events redirects.
 * Returns null — renders no DOM.
 */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const legacyPast = pathname === '/events';
    const target = hash || (legacyPast ? '#past' : '');
    if (target) {
      const id = decodeURIComponent(target.slice(1));
      const timer = window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: legacyPast ? 'auto' : 'smooth', block: 'start' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
}

/**
 * 404 Not Found page.
 * Shown for any unmatched route. Includes navigation back to home and past nights.
 */
function NotFound() {
  useEffect(() => {
    document.title = 'Page not found | CLAW Hiriketiya';
  }, []);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--paper)] px-6 text-center text-[var(--ink)]">
      <img src="/images/club-logo.png" alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-8 w-auto object-contain" />
      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--deep-gold)]">404 — Not found</p>
      <h1 className="font-display mt-4 max-w-2xl text-4xl font-light leading-tight sm:text-5xl">
        This page is not on the <span className="italic text-[var(--ember)]">guest list.</span>
      </h1>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="c-btn c-btn-gold min-h-[48px]"
        >
          Back to CLAW
        </Link>
        <Link
          to="/events"
          className="c-btn c-btn-ghost min-h-[48px]"
        >
          Past nights
        </Link>
      </div>
    </div>
  );
}

/**
 * Root application component.
 * Sets up routing, skip-to-content accessibility link,
 * and scroll management for all pages.
 */
export default function App() {
  return (
    <>
      <a
        href="#club-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded focus:bg-[var(--gold)] focus:px-4 focus:py-2 focus:text-black"
      >
        Skip to content
      </a>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<ClubExperiencePage />} />
        <Route path="/club" element={<ClubExperiencePage />} />
        <Route path="/events" element={<ClubExperiencePage />} />
        <Route path="/events/:slug" element={<ClubEventPage />} />
        <Route path="/experience" element={<Navigate to="/club" replace />} />
        <Route path="/staff/*" element={<StaffApp />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
