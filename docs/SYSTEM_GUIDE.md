# CLAW Hiriketiya — How the System Works

This guide explains the system in simple words. It also explains how to add data.

## 1. What the system is

CLAW Hiriketiya is a venue website and staff desk.

- The public site shows the club page. It has a hero, next night, experience cards, tickets, VIP tables, gallery, past nights, reservations, visit info and FAQ.
- The staff desk is private. Staff log in at `/staff`. Staff add and edit events, gallery, media, content, reservations and settings there.
- The API server (Node.js) saves data in a SQLite file. The React front end shows that data.

## 2. Main parts

- `server/` — Node.js + Express API. Handles login, events, media, gallery, content, reservations, analytics, backup and restore.
- `src/` — React + TypeScript front end. Public pages and staff desk.
- `data/` — SQLite database and uploaded files. Do not commit this folder.
- `docs/` — plans and guides.

## 3. How data flows

1. Staff logs in at `/staff`.
2. Staff edits an event, gallery item, or site content in the staff desk.
3. The front end sends the change to the API.
4. The API saves it in the SQLite database.
5. The public site reads the same data from the API and shows it.

## 4. How to add an event (night)

1. Open `/staff` and sign in.
2. Go to Events.
3. Click "New event" (or edit an existing one).
4. Fill in title, slug, date, doors time, end time, status and ticket link.
5. Add lineup, entry rules, FAQ and flyers.
6. Save. The event appears on the public site.

An event moves to "Past nights" automatically when its end time passes.

## 5. How to add gallery images

1. Open `/staff` and go to Gallery.
2. Open the media picker.
3. Upload images or pick existing ones from the media library.
4. Add captions and alt text.
5. Reorder frames and save.

The home page shows the first ten gallery frames.

## 6. How to add media (flyers and photos)

1. Open `/staff` and go to Media Library.
2. Upload an image file.
3. The server converts it to WebP and keeps the original shape.
4. Copy the media URL and reuse it in events or gallery.

## 7. How to edit site content (text)

1. Open `/staff` and go to Content.
2. Edit the experience cards, tickets text, visit info and FAQ.
3. Save. The public site reads the new text from the API.

If the API is offline, the site falls back to default text.

## 8. How reservations work

1. A visitor fills the reservation form on the public site.
2. The form builds a WhatsApp message with name, date, time, guests, area, phone and notes.
3. A draft is saved in the database.
4. Staff can view and update reservation status in Staff → Reservations.
5. Staff can export reservations as CSV.

A reservation is a request. It is not a confirmed booking.

## 9. How to run the system locally

```bash
npm install
npm run dev        # API on 8787, web on 5173
```

Open http://localhost:5173/ . Staff login is `staff` / `claw-staff-2027` by default.

## 10. How to build for production

```bash
npm run build      # typecheck + build
npm start          # serve on port 8787
```

## 11. Where settings live

- `.env` holds port, staff seed, site URL and optional GA4 id.
- `data/claw.sqlite` holds all content.
- `data/uploads/` holds uploaded media.

Keep credential values out of commits and chat.
