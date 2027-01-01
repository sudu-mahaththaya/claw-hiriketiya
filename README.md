# CLAW Hiriketiya — Restaurant · Lounge · Club

**A full-featured venue system built for CLAW Hiriketiya, Sri Lanka.** It combines the public Restaurant · Lounge · Club website with a private staff desk, ticketing calls to action, VIP table requests, reservations, an automatic event archive, a media library, SEO and click analytics.

- **Live demo:** https://sudu-mahaththaya.github.io/claw-hiriketiya/
- **Repository:** https://github.com/sudu-mahaththaya/claw-hiriketiya
- **Local full system:** http://localhost:8787

![CLAW Hiriketiya home page](docs/claw-home.jpg)

![CLAW Hiriketiya event page](docs/claw-event.jpg)

## Status — 1 January 2027

- **Launch night:** Friday 1 January 2027, 9 PM to 6 AM, Sri Lanka time.
- **Venue:** 219 Hiriketiya Road, Dikwella, Sri Lanka.
- **Phase 1 tickets:** external MyTickets.lk link with page and placement tracking.
- **Phase 2 tickets:** direct CLAW ticketing is marked "in preparation". No checkout or payment is built.
- **VIP and reservations:** requests open WhatsApp with a pre-filled message. The team confirms by reply.
- **GitHub Pages demo:** refreshed on 1 January 2027 from the live local API snapshot.

## Full system

| Area | What is included |
| --- | --- |
| Public Club site | Video hero with poster fallback, tagline, Next Night countdown and status, Experience cards, Tickets and VIP tables, staff-managed gallery with lightbox, Past nights archive, table requests, Visit and FAQ. |
| Event pages | Every night has its own page: artwork hero, date and times, doors, ticket state, entry rules, ID and age notes, lineup, FAQ, archived flyers and ticket calls to action. |
| Gallery CMS | Staff → Gallery manages the home-page gallery: choose images from the media library, add captions and alt text, reorder frames and remove images. The current ten design frames are seeded once. |
| Tickets and VIP | Phase 1 MyTickets.lk buttons with UTM and click tracking; Phase 2 "in preparation" card; three VIP enquiry cards with no invented prices; sticky mobile action bar. |
| Reservations | Request form builds a WhatsApp message with name, date, arrival time, guests, area, phone and notes. It is a request, not a confirmed booking. |
| Staff desk | Protected `/staff` workspace: overview, event editor, tickets and status, lineup, FAQ, archive flyers, artist profiles, media library and site settings. |
| Automatic archive | A night moves to Past nights when its end time passes. The staff desk also reflects the archive state. |
| Media library | Upload flyers and photos, convert to WebP with `sharp`, keep the original aspect ratio, copy media URLs and reuse them in events. |
| SEO and sharing | Server-rendered title, description, canonical, Open Graph, Twitter card, Event and NightClub JSON-LD, `robots.txt`, `sitemap.xml` and share image. |
| Analytics | Click tracking for tickets, WhatsApp, map, VIP and calendar actions. Staff analytics show 7/30/90/365-day totals, placements, devices, events and a daily chart. Optional GA4. |
| Security | Hashed staff passwords (`scrypt`), random session tokens stored hashed, HTTP-only `SameSite=Lax` cookies, Secure cookies over HTTPS, login rate limiting and staff-only API routes. |

## Stack

- Node.js 22.5+ single production server, Express 5
- Built-in `node:sqlite` (`DatabaseSync`) for events, artists, FAQ, media, sessions and analytics
- React 19, TypeScript, Vite 6, Tailwind 3
- `sharp` for WebP uploads
- Cormorant Garamond + Jost fonts bundled locally
- Local or host-based file storage for uploads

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

Other scripts: `npm run typecheck`, `npm run dev:api`, `npm run dev:web`, `npm run build:pages`.

## Routes

| Route | Page |
| --- | --- |
| `/` | Home: the dark Restaurant · Lounge · Club page (video hero, Next Night, Experience, Tickets and VIP, Gallery, Past nights, Reservations, Visit, FAQ) |
| `/club` | Same Club page (alias, used for shared links) |
| `/events` | The Club page, opened at the Past nights section |
| `/events/:slug` | A single night in the same dark Club design: lineup, entry rules, FAQ, flyers and tickets |
| `/experience` | Redirects to `/club` |
| `/staff` | Protected staff desk |
| `/staff/gallery` | Staff gallery manager (order, captions, alt text, media picker) |
| `/api/public/home`, `/api/public/events`, `/api/public/events/:slug` | Public read API |
| `/api/staff/*` | Session-protected CMS API (events, artists, gallery, media, settings, analytics) |
| `/api/track` | Public click tracking |
| `/api/health`, `/robots.txt`, `/sitemap.xml` | Health and SEO endpoints |

Server-rendered head tags are injected for `/`, `/club`, `/events/:slug` and `/events`. `/staff` is `noindex`.

## GitHub Pages demo

- **Live demo:** https://sudu-mahaththaya.github.io/claw-hiriketiya/
- Build the demo with `npm run build:pages` while the local server runs on port 8787.
- The command writes `dist-pages/` with base `/claw-hiriketiya/`, a public data snapshot (`demo-data.json`), `404.html` for direct routes and `.nojekyll`.
- The Pages build is a read-only front-end preview. Public pages read from the snapshot, so events, ticket links, WhatsApp links, email and map links work. The staff desk, saving edits, uploads and analytics need the Node server.
- Source lives on `main`. The built demo lives on `gh-pages`.
- To refresh the demo after a data change: run `npm run build:pages`, push `dist-pages/` to `gh-pages`, and wait for the Pages build.

## Temporary preview host

- The temporary free host (theclaw.rf.gd) is served as a static site. Build it with `npm run build:infinityfree`; files are written to `dist-infinityfree/` with root base `/`.
- Deploy with `FTP_USER=... FTP_PASS=... npm run deploy:infinityfree`. The upload script uses the IPv4-only host `185.27.134.11` by default; set `FTP_HOST` only if the host provides a new server address.
- This host can only serve the read-only preview. The staff desk, edits, uploads and analytics still need the Node server.
- DNS and hosting activation can take up to 72 hours. Check `https://theclaw.rf.gd/` after the account is active.

## Staff desk

Sign in at `/staff`.

- Development default (only used when the staff table is empty): username `staff`, password `claw-staff-2027`.
- Set `STAFF_USERNAME` and `STAFF_PASSWORD` in `.env` **before the first start** to override the seed. After the first start, change the password in Staff → Settings.
- Editors: event details (date, doors, end, headline, announcement), tickets / door note / rules / ID / age, lineup (reuse artist profiles), per-event FAQ, archive flyers, artist profiles, gallery, site content (Experience, Tickets & VIP, Visit, FAQ), media library and site settings.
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
| `DEMO_API` | Optional API origin for `npm run build:pages` (default `http://127.0.0.1:8787`) |

`.env` is loaded from the project root on server start. Data lives in `data/claw.sqlite` and `data/uploads/` (both ignored by git).

## Design

One dark gold Club design is used on every public route (`/`, `/club`, `/events/:slug`) and on the staff desk (`/staff`). It follows the supplied `usefull_assest/` reference and the upgraded `claw-hiriketiya(2).html`: near-black background, gold lines and buttons, cream type, Cormorant Garamond headings, Jost body text, rounded cards and image frames, and the same dark forms and badges in staff.

The hero uses the muted 8-second background loop cut from the CLAW promo film (`club-hero.mp4`) with a poster image (`club-hero-poster.webp`). The video is skipped for reduced-motion and data-saver visitors, pauses off-screen, and falls back to the poster. All ten gallery frames were taken from the same film, with flyers and the logo always shown whole (`object-fit: contain`).

The plain Gilded Invitation layout is no longer routed. Old `/events` links open the Club page at the Past nights section, and every archive card opens the Club-styled night page.

## Development plan

The current development branch is `feature/full-featured-system`. See [`docs/FULL_FEATURED_PLAN.md`](docs/FULL_FEATURED_PLAN.md) for the completed gallery CMS phase and the next phases: content CMS, reservation log, Phase 2 ticket preparation, owner preview mode, and backup/release work.

## Notes

- No guest accounts, newsletter, reviews or star ratings.
- The location line uses the address from the supplied Google listing: 219 Hiriketiya Rd, Dikwella, Sri Lanka. No prices, genres or dress code are invented; unknown facts direct people to WhatsApp or MyTickets.lk.
- Times for the launch night come from the event record (`9 PM` to `6 AM` Sri Lanka time on 1 January 2027), editable in the staff desk.
