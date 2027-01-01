# CLAW Hiriketiya — Restaurant · Lounge · Club

Dark Restaurant · Lounge · Club site, staff CMS, automatic archive, media library, SEO and click analytics for CLAW Hiriketiya.

## Stack

- Node.js 22.5+ (single server in production), Express 5
- Built-in `node:sqlite` (`DatabaseSync`)
- React 19, TypeScript, Vite 6, Tailwind 3
- `sharp` for WebP uploads (never crops)
- Fonts: Cormorant Garamond + Jost, bundled locally and used on every page

## Run

```bash
npm install
npm run build
npm start          # http://localhost:8787
```

Development (API on 8787, Vite on 5173):

```bash
npm run dev        # http://localhost:5173
```

Other scripts: `npm run typecheck`, `npm run dev:api`, `npm run dev:web`.

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: the dark Restaurant · Lounge · Club page (video hero, Next Night, Experience, Tickets & VIP, Gallery, Past nights, Reservations, Visit, FAQ) |
| `/club` | Same Club page (alias, used for shared links) |
| `/events` | The Club page, opened at the Past nights section |
| `/events/:slug` | A single night in the same dark Club design: lineup, entry rules, FAQ, flyers and tickets |
| `/experience` | Redirects to `/club` |
| `/staff` | Protected staff desk |

Server-rendered head tags (title, description, canonical, Open Graph, Twitter, Event / NightClub JSON-LD) are injected for `/`, `/club`, `/events/:slug` and `/events`. `/staff` is `noindex`. `/sitemap.xml` lists `/`, `/events`, `/club` and every event.

## GitHub Pages demo

- Live demo: https://sudu-mahaththaya.github.io/claw-hiriketiya/
- Source: https://github.com/sudu-mahaththaya/claw-hiriketiya
- Build the demo with `npm run build:pages` while the local server runs on port 8787. This writes `dist-pages/` with base `/claw-hiriketiya/`, a public data snapshot (`demo-data.json`), `404.html` for direct routes and `.nojekyll`.
- The Pages build is a read-only front-end demo. Public pages read events from the snapshot, so ticket, WhatsApp, email and map links work. The staff desk, saving edits, uploads and analytics need the Node server.
- Publish the demo by pushing the contents of `dist-pages/` to the `gh-pages` branch.

## Staff desk

Sign in at `/staff`.

- Development default (only used when the staff table is empty): username `staff`, password `claw-staff-2027`.
- Set `STAFF_USERNAME` and `STAFF_PASSWORD` in `.env` **before the first start** to override the seed. After the first start, change the password in Staff → Settings.
- Editors: event details (date, doors, end, headline, announcement), tickets / door note / rules / ID / age, lineup (reuse artist profiles), FAQ, archive flyers, artist profiles, media library and site settings.
- Media uploads go to `data/uploads`, are converted to WebP and keep their original aspect ratio.
- Archive is automatic: an event is archived when `endsAt <= now` (Sri Lanka time, UTC+05:30). Ticket buttons only show while its status is on sale, it has a ticket URL and it is not archived.

## Analytics

Public clicks are posted to `POST /api/track` (`ticket_click`, `whatsapp_click`, `map_click`, `vip_click`, `calendar_click`). Staff → Analytics shows 7 / 30 / 90 / 365-day totals, by placement, by device (mobile / desktop), by event and a daily chart. Placements include `club_hero`, `club_next`, `club_tickets`, `club_bar`, `club_vip_1`..`3`, `club_reserve`, `club_faq`, `club_event_page`, `club_event_details`, `club_event_bar`, `club_event_whatsapp`, `club_event_map` and `club_event_footer`.

## Configuration

Copy `.env.example` to `.env` and edit:

| Variable | Purpose |
| --- | --- |
| `PORT` | API / production server port (default `8787`) |
| `STAFF_USERNAME`, `STAFF_PASSWORD` | First-run staff seed only |
| `SITE_URL` | Canonical links, share images and sitemap origin (defaults to the request host) |
| `VITE_GA_MEASUREMENT_ID` | Optional GA4 measurement ID |
| `DATA_DIR` | Optional folder for SQLite + uploads (default `./data`) |

`.env` is loaded from the project root on server start. Data lives in `data/claw.sqlite` and `data/uploads/` (both ignored by git).

## Design

One dark gold Club design is used on every public route (`/`, `/club`, `/events/:slug`) and on the staff desk (`/staff`). It follows the supplied `usefull_assest/` reference and the upgraded `claw-hiriketiya(2).html`: near-black background, gold lines and buttons, cream type, Cormorant Garamond headings, Jost body text, rounded cards and image frames, and the same dark forms and badges in staff.

The hero uses the muted 8-second background loop cut from the CLAW promo film (`club-hero.mp4`) with a poster image (`club-hero-poster.webp`). The video is skipped for reduced-motion and data-saver visitors, pauses off-screen, and falls back to the poster. All ten gallery frames were taken from the same film, with flyers and the logo always shown whole (`object-fit: contain`).

The plain Gilded Invitation layout is no longer routed. Old `/events` links open the Club page at the Past nights section, and every archive card opens the Club-styled night page.

## Notes

- No guest accounts, newsletter, reviews or star ratings.
- The location line uses the address from the supplied Google listing: 219 Hiriketiya Rd, Dikwella, Sri Lanka. No prices, genres or dress code are invented; unknown facts direct people to WhatsApp or MyTickets.lk.
- Times for the launch night come from the event record (`9 PM` to `6 AM` Sri Lanka time on 1 January 2027), editable in the staff desk.
