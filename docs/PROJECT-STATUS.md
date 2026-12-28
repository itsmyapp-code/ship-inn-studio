# The Ship Inn Website — Project Status & Documentation

**Last Updated:** December 28, 2026  
**Status:** LIVE, OPTIMIZED & PHASE 1 + WINTER 2027 VELOCITY COMPLETE

---

## Production Overview

The official website for **The Ship Inn, Porlock Weir** is live on Next.js 16 (App Router) with a custom Staff Admin Hub, In-House Email Campaign Studio, Live POSH News & Events Publisher, Verified Guest Reviews system, Modular 2027 Monthly Calendar, and Outstatic CMS.

### Key Production URLs
* **Live Website:** [`https://www.theshipinnporlockweir.co.uk`](https://www.theshipinnporlockweir.co.uk)
* **2027 Monthly Calendar:** [`https://www.theshipinnporlockweir.co.uk/calendar`](https://www.theshipinnporlockweir.co.uk/calendar)
* **Live News & Events Feed:** [`https://www.theshipinnporlockweir.co.uk/news-events`](https://www.theshipinnporlockweir.co.uk/news-events)
* **Guest Reviews Directory:** [`https://www.theshipinnporlockweir.co.uk/reviews`](https://www.theshipinnporlockweir.co.uk/reviews)
* **Guest QR Review Portal:** [`https://www.theshipinnporlockweir.co.uk/review`](https://www.theshipinnporlockweir.co.uk/review)
* **Newsletter Preferences & Locals Opt-In:** [`https://www.theshipinnporlockweir.co.uk/preferences`](https://www.theshipinnporlockweir.co.uk/preferences)
* **Branded Email Video Player:** [`https://www.theshipinnporlockweir.co.uk/watch`](https://www.theshipinnporlockweir.co.uk/watch)
* **Staff Admin Hub (PWA Installable):** [`https://www.theshipinnporlockweir.co.uk/admin`](https://www.theshipinnporlockweir.co.uk/admin)
* **Email Campaign Studio:** [`https://www.theshipinnporlockweir.co.uk/admin/campaigns`](https://www.theshipinnporlockweir.co.uk/admin/campaigns)
* **Staff Mobile Publisher (POSH):** [`https://www.theshipinnporlockweir.co.uk/staff`](https://www.theshipinnporlockweir.co.uk/staff)
* **Gallery Manager (Atomic Batch Queue):** [`https://www.theshipinnporlockweir.co.uk/admin/gallery`](https://www.theshipinnporlockweir.co.uk/admin/gallery)
* **Menu Manager & PDF Uploader:** [`https://www.theshipinnporlockweir.co.uk/admin/menus`](https://www.theshipinnporlockweir.co.uk/admin/menus)
* **Guest Reviews Moderation & Auto-Sync:** [`https://www.theshipinnporlockweir.co.uk/admin/testimonials`](https://www.theshipinnporlockweir.co.uk/admin/testimonials)
* **Outstatic CMS Dashboard:** [`https://www.theshipinnporlockweir.co.uk/outstatic`](https://www.theshipinnporlockweir.co.uk/outstatic)
* **RSS Feed:** [`https://www.theshipinnporlockweir.co.uk/feed.xml`](https://www.theshipinnporlockweir.co.uk/feed.xml)

---

## Live Features & Architecture (December 2026)

### 1. Public Website Pages
| Page Route | Description | Data Source |
| :--- | :--- | :--- |
| `/` | Homepage with hero carousel, **2027 3D Flip-Page Calendar CTA** (`/calendar`), feature cards, live **Guest Testimonials Carousel**, and Newsletter + Locals signup | Outstatic `pages/home` + Live Reviews |
| `/calendar` | Modular 2027 Monthly Calendar (Jan, Feb, Mar) with UK 2027 Bank Holidays, weekly bar specials (Happy Hour Jan only, Wednesday Pie & Pint, Friday Fish & Chips), official Guinness Six Nations Rugby fixtures with expandable Feb/Mar full match schedule, Coming Soon dates, and Rooms update | Single source of truth: `src/data/calendarMonths.ts` |
| `/food-drink` | Dining menus pinned at the top in a balanced 2×2 grid above a single shared **"Ready to book a table?"** bar + slim mobile sticky booking bar; **Breakfast Menu (Residents Only)** placed cleanly in the Breakfast section with no table-booking CTA | Outstatic `menus` + `/admin/menus` |
| `/rooms` | Refurbished Guest Rooms 1, 2, and 3 galleries, top Direct Booking Bar, per-room **Check Room Availability** and **Call Reception** buttons (with 1-line `QBOOK_BOOKING_URL` switch ready for Phase 2) | Dynamic + Outstatic |
| `/contact` | Direct contact cards, opening hours, Google Maps directions, and **Smart Pre-Filled Contact Form** (reads URL `?type=`, `?room=`, `?menu=`, `?event=`, `?source=` and scrolls straight to `#contact-form`) | Outstatic `pages/contact` + Formspree |
| `/news-events` | Live POSH feed (All Updates, Upcoming Events, Pub News, Auto-Archiving Past Events), photo galleries, social videos, Menu PDFs, 1-tap share links, and tides/weather | `/api/demo-posh` + Outstatic |
| `/reviews` & `/review` | Full filterable Guest Reviews directory (with Google/TripAdvisor/Direct badges + JSON-LD star snippets) and QR Review Portal with in-browser WebP photo compression, GDPR newsletter + Locals opt-in, and branded auto thank-you email | GitHub JSON + Google Places API + TripAdvisor API |
| `/gallery` | Interactive filterable photo gallery with lightbox (including 19 new Ship Inn photos) | Outstatic `gallery` + `/admin/gallery` |
| `/preferences` | Self-service subscriber update page (add first name, toggle **I’m a Local**, or 1-click unsubscribe) | Resend Contacts API |
| `/watch` | Branded video landing page for email video banners with play/completion/CTA tracking | Vercel Blob / `/public/videos` |
| `/christmas` | Archived Christmas & Festive Dining page kept live for SEO | Static + Outstatic |
| `/things-to-do`, `/accessibility`, `/terms`, `/privacy` | Local guide and legal compliance pages | Static + Outstatic |

---

### 2. Staff Admin Hub & 1-Minute Tools
* **Admin Hub (`/admin`)**: Passcode-protected, PWA-installable ("Ship Admin") dashboard with updated 2026 Staff User Manual PDF and built-in Help guides.
* **In-House Email Campaign Studio (`/admin/campaigns`)**:
  * Connected to live **Resend** subscriber list at £0/month with **All Subscribers** and **Locals Only (Exmoor / West Somerset)** segment filtering.
  * **1-Click Monthly Calendar Mailshot Loader:** Loads any published month directly from `src/data/calendarMonths.ts` and **automatically populates all calendar images** (Pie & Pint, Valentine’s, Fish & Chips, Happy Hour, Sloe Gin, Rooms) into a side-by-side email photo gallery with captions and booking links.
  * Supports **Video Banners** (linking to `/watch`), 12+ branded templates (including Ship’s Log & Merry Christmas Video), saved drafts, scheduled sends, and a **3-Step Broadcast Safety Lock**.
  * Automatic branded **Welcome Email** for all new newsletter signups.
* **Atomic Batch Gallery Manager (`/admin/gallery`)**:
  * Staging queue (`localStorage`-persisted with `beforeunload` guard) supporting single/batch uploads, instant CSS 90° rotation previews, filename visibility, and deletions.
  * Commits all staged changes in **one single atomic GitHub commit** via `/api/admin/gallery-stage-blob` and `/api/admin/publish-queue` (GitHub Git Data API), with a dark glassmorphism floating Publish Bar and 3-minute idle auto-publish countdown (eliminating duplicate sequential Vercel builds).
* **Staff Mobile Publisher (`/staff`)**: Publish news, events, posters, videos, and Menu PDFs from any phone in 60 seconds with uncropped Facebook OG cards.
* **Reviews Moderation (`/admin/testimonials`)**: Auto-syncs new 4★–5★ Google & TripAdvisor reviews into Pending Approval so staff control everything before it goes live.
* **Menu Manager (`/admin/menus`)**: 1-minute PDF upload and Outstatic sync.

---

### 3. Analytics & Conversion Tracking (Vercel Web Analytics + Google Analytics 4)
* **Dual Reporting (`src/lib/analytics.ts`)**: All custom events fire simultaneously to **Vercel Web Analytics** (cookieless) and **Google Analytics 4 (`G-60V93GPD0C`)**.
* **GA4 Consent & SPA Fixes (`useCookieConsent.ts` & `AnalyticsScripts.tsx`)**:
  * Immediate GA4 activation the moment a visitor clicks Accept on the cookie banner (no page refresh required).
  * Full Next.js App Router SPA route-change pageview tracking (including query strings such as `/calendar?month=2027-02`).
* **Tracked Events:** Phone Call Clicks, Direct Email Clicks, Menu PDF Clicks, Table Enquiry Clicks, Room Availability Clicks, Contact Form Submissions (with `enquiry_type` and `source`), Newsletter Signups (with `is_local` and `has_first_name`), Newsletter Preferences / Unsubscribes, 2027 Calendar CTA & `/calendar` interactions, Guest Review submissions & filters, News & Events interactions, `/watch` Video Plays & CTAs, and Google Maps Directions.

---

### 4. Brand Styling & Build Performance
* **Typography & Brand System:** Standardised 16px root scale, Centaur H1/H2 headings (`font-synthesis-weight: none`), uniform sans-serif body/forms, and consistent hero overlays (`bg-black/40`). Brand guide saved in `docs/The_Ship_Inn_Brand_Colours_and_Typography_Guide_2026.docx`.
* **Image & Build Optimisation:** `SmartImage.tsx` serves `.webp` directly (eliminating `.avif` 404s); removed unused `prebuild` AVIF conversion script from `package.json` for faster Vercel builds; added `outputFileTracingExcludes` in `next.config.js` to keep serverless functions well under Vercel’s 250 MB limit.

---

## Upcoming Roadmap
* **Phase 2 (January 2027 — £850.00):** Proposal 01 — 5-Room Expansion & **Q-Book** Direct Commission-Free Booking Integration (pre-wired via `QBOOK_BOOKING_URL` on `/rooms`). Checklist ready in `docs/QBook_Call_Checklist_Jan2027.md`.
* **Phase 3 (Following Phase 2 — £195.00):** Proposal 04 — **ShipWreck Music Festival 2027** Hub & Live Printable A4 Pocket Timetable PDF.

---

## Technical Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router, Turbopack) | `16.1.6` |
| **Runtime / UI** | React | `19.2.4` |
| **Language** | TypeScript | `5.9.3` |
| **Styling** | Tailwind CSS (v4) + PostCSS | `4.1.18` |
| **CMS Engine** | Outstatic | `2.0.17` |
| **Email & Media** | Resend API + Vercel Blob | Live |
| **Analytics** | Vercel Web Analytics + Speed Insights + GA4 (`G-60V93GPD0C`) | Live |
| **Hosting & CI/CD** | Vercel (Production & Staging) | Live |
| **Code Repository** | GitHub | `itsmyapp-code/ship-inn-studio` (branch: `main`) |

---

## Common Maintenance Commands

```powershell
# Start local development server
npm run dev

# TypeScript check
npx tsc --noEmit

# Run production build
npm run build
```
