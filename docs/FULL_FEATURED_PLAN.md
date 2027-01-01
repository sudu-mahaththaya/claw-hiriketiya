# CLAW Hiriketiya — Full-Featured System Plan

This plan continues the CLAW Hiriketiya venue system on the `feature/full-featured-system` branch. `main` and the GitHub Pages demo stay stable while a phase is in progress.

## Current baseline

The system already includes:

- Dark Restaurant · Lounge · Club website with video hero, Next Night, Experience, Tickets and VIP, Gallery, Past nights, Reservations, Visit and FAQ.
- Event detail pages with lineup, entry rules, FAQ, archived flyers, lightbox and ticket calls to action.
- Phase 1 MyTickets.lk links with UTM and click tracking; Phase 2 direct ticketing is marked in preparation.
- WhatsApp request flows for tables, VIP enquiries and general questions.
- Staff desk with login, overview, event editor, tickets, lineup, FAQ, archive flyers, artist profiles, media library and settings.
- Automatic archive, WebP uploads, server-rendered SEO, sitemap, Event and NightClub structured data, click analytics and optional GA4.
- GitHub Pages read-only demo and Node production server with SQLite storage.

## Phase 1 — Gallery CMS (this branch)

Goal: let staff control the public home-page gallery without code edits.

- Store gallery frames in SQLite with image source, caption, alt text and sort order.
- Seed the current ten design frames once; keep an empty gallery if staff remove every frame.
- Register the built-in Club images in the media library so they can be chosen or reused.
- Add staff API routes for list, add, edit, reorder and remove.
- Add Staff → Gallery page with image picker, caption and alt text fields, move up/down controls and remove.
- Public home page reads gallery frames from the public API, with the original design list as fallback.
- Block deletion of media files that are still used in the gallery.

## Completed on this branch

- Site content CMS.
- Reservation log with server-side drafts, staff list, status marks and CSV export.
- Owner preview mode through hidden `?preview=` states.
- Operations page with database backup/restore, activity notes, preview links and deployment checklist.
- Performance pass: lazy-loaded staff pages, database indexes and a smaller initial bundle.


1. **Site content CMS**
   - Make Experience cards, Tickets and VIP cards, Visit copy and FAQ editable from the staff desk.
   - Keep verified facts only; unknown details continue to direct visitors to WhatsApp.
2. **Reservation log**
   - Keep WhatsApp as the confirmation channel.
   - Save request drafts server-side before opening WhatsApp, with a staff list, status marks and CSV export.
3. **Ticket operations (Phase 2 preparation)** — blocked on the owner's provider choice
   - Define the provider, payment flow, QR tickets and gate scanning only after the owner picks the provider.
   - Phase 1 MyTickets.lk links remain active until then.
   - Keep Phase 1 MyTickets.lk links until then.
4. **Owner preview mode**
   - Add a hidden preview switch for sold out, after-event and next-night-announced states.
   - No demo controls for normal visitors.
5. **Operations and release**
   - Add database backup/restore and a repeatable Pages snapshot release step.
   - Add staff activity notes and a deployment checklist for the production domain and staff password.
