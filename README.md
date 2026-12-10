# Sewalah

Rent from next door. Sewalah lets neighbours rent things to each other in any community: a taman, an apartment, a kampung, an office or a campus. Owners set a daily price and a refundable deposit. Renters pay in the app, or by cash or DuitNow at pickup.

This repository holds the Phase 1 UI/UX design (English, switchable to Bahasa Melayu) and every asset it uses.

Live design canvas: https://claude.ai/artifact/QxpnZLZjba9c9FM5pgRigB (private to the owner).

## What is inside

```
design/                 The design canvas: one file per screen
  Main.dc.html          Landing page (3D hero, rental records belt, how-renting-works scroll section, story, features)
  Komuniti.dc.html      Items near you (desktop list with search, categories, prices)
  Barang.dc.html        Item details (phone) with the rent sheet: dates, length, payment choice, total
  Pinjaman.dc.html      My rentals (phone)
  Tambah.dc.html        Add an item (phone): photos, price a day, deposit, longest rental
  Profil.dc.html        Profile (phone): trust score, history
  Masuk.dc.html         Log in (phone): email link or 6-digit code
  Sertai.dc.html        Join with an invite code, or create a community and share its code
  Bayar.dc.html         Checkout (phone): FPX, card, e-wallet, or cash/DuitNow at pickup
  Chat.dc.html          Chat between renter and owner, with quick replies
  Pulang.dc.html        Return check: photo compare, condition, deposit deduction, dispute
  Ulasan.dc.html        Review: star rating, tags, comment
  Pendapatan.dc.html    Owner earnings and withdrawal, my items, availability calendar
  Notifikasi.dc.html    Notifications: rentals and payments, mark all as read
  Peta.dc.html          Map of nearby items with price pins
  Admin.dc.html         Community admin: approve members, handle reports, settle disputes, invite code
  Terma.dc.html         Terms, privacy (PDPA) and damage policy (draft for legal review)
  Simpan.dc.html        Saved items (wishlist)
  Tetapan.dc.html       Settings: profile, photo, bank for withdrawals, notifications, language, blocked users, leave
  Mesej.dc.html         Messages: every chat in one list, unread first, filter by unread or as owner
  Jiran.dc.html         Neighbour profile: trust score, reviews with tags, their items, report or block
  canvas.json           Canvas layout and artboard sizes
assets/
  photos/               Item photos used on the inner pages (stand-ins until owners upload their own)
  stills/               Still renders of the 3D models (fallback for the landing hero and belt)
  3d/                   glTF models shown in the landing hero
  brand/logo.svg        Logo: two houses sharing the middle
  brand/noise.png       Grain texture
  blob-map.json         Maps each /_blob/<id> address in the design files to its file here
src/3d/
  stage.js              Source of the 3D turntable stage (three.js)
  stage-iife.js         Built bundle the landing page loads (global PJStage)
  package.json          npm install && npm run build
```

## Website

The design runs as a plain website on GitHub Pages: https://ndaktauulacok.github.io/Sewalah/

```
index.html              Sends visitors to app/
app/                    Built pages, one per screen (app/index.html is the landing page)
web/runtime.js          Small runtime that renders the design files in a normal browser
web/data.js             Live data for every screen (window.SW), backed by Supabase
web/config.js           Supabase project URL and publishable key (safe to ship; every table has row level security)
web/fx.js               Motion and glass: page transitions, scroll-driven reveals, landing moments, reading progress, liquid glass, press and ripple, skeleton, badges, install prompt
web/pwa/                App manifest, icons and service worker (works offline, installs to the home screen)
web/vendor/             Supabase JS client 2.120.0 (MIT, licence beside it)
web/build.py            Builds app/ from design/
supabase/migrations/    Database schema, security rules and server functions, in order
```

After changing anything in `design/`, rebuild and commit `app/`:

```
python3 web/build.py
```

On the website every screen reads and writes real data. Pages slide between each other (View Transitions where the browser has them, a fade elsewhere), content rises in as you scroll, and buttons press and ripple; all of it switches off when the system asks for reduced motion.

Scrolling: in browsers with scroll-driven animations, sections below the fold rise, sharpen and scale in as they enter and ease back as they leave, card photos settle from a slight zoom, screen titles drift back, and a thin bar at the top shows reading progress (other browsers get a one-time reveal). The landing page has two scroll moments: the closing orange band opens from a circle (iris), and the features line lights up word by word.

Liquid glass: in Chromium browsers every glass panel uses an SVG displacement map as its `backdrop-filter`, drawn to the panel's own size, so the page behind bends at the rim like the edge of a thick lens while the centre stays clear. Small controls are nearly clear; large panels with text keep more frosting so the text stays readable. WebGL is not used because it cannot see the page behind a panel. Safari and Firefox keep the frosted blur. The EN/BM language switch is a glass lens you can slide (drag, tap or arrow keys); it snaps to the nearest language. In the design canvas the same files show sample data, because `window.SW` is not there.

### Backend (Supabase)

Accounts, communities, items, photos, bookings, chat, reviews, notifications, saved items, reports, blocks, disputes and payouts live in Supabase. Run the files in `supabase/migrations/` in order on a new project, then put its URL and publishable key in `web/config.js`.

- Every table has row level security. A member sees only their own community. Changes that move money or status go through server functions that check the signed-in user.
- Photos go to the `item-photos` storage bucket, in a folder named after the user.
- Chat and notifications update live (Supabase Realtime).
- Unread messages are tracked per chat (`messages.read_at`); the menu shows a badge for unread messages and notifications.
- Return reminders: the app asks the server once per session to post "due tomorrow", "due today" and "overdue" notifications (`due_reminders`, at most one a day per rental).
- Owners remove a listing through `delete_item`: refused while a rental is active, hidden (not deleted) when it has past rentals, so nobody loses their rental history.

### Sign-in

People sign up with name, email and password, and log in with the same email and password on any device, so a phone and a laptop see the same data.

Sign up goes through the `sign_up` database function (migration 0007), which creates a ready-to-use account without a confirmation email. Supabase's built-in mail service only delivers to the project team, so confirmation emails could not reach other people. Once custom SMTP is set up (Authentication > Emails > SMTP Settings, for example with Resend), switch `SW.signUp` in `web/data.js` back to `supabase.auth.signUp`, keep "Confirm email" on, and drop the function.

For the email link (forgotten password) to open the site, set in Authentication > URL Configuration: Site URL `https://ndaktauulacok.github.io/Sewalah/app/` and Redirect URL `https://ndaktauulacok.github.io/Sewalah/app/**`.

Sign-in by SMS needs an SMS provider such as Twilio, set under Authentication > Sign In / Providers > Phone.

### Payments

Payments run in test mode: pressing Pay marks the booking paid and no money moves. Real FPX, card and e-wallet payments need a Malaysian payment gateway account (for example Billplz or ToyyibPay) and a server function that confirms each payment from the gateway's callback. Cash or DuitNow at pickup works as it is: the owner confirms the pickup in the app.

## Design system

- Font: Nunito Sans (400, 600, 700, 800)
- Colours: teal `#0D4F57` / `#138A8A`, coral `#FF6B4A` (dark text `#2A0D06` on coral), ink `#0F1B1E`, muted `#5A686B`, page `#F4F6F3`, white
- Glass panels: `rgba(255,255,255,.34)` with `backdrop-filter: blur(26px) saturate(180%)`, over teal and coral colour shapes
- Language: each screen has an `en` and `ms` text dictionary; the choice is kept in `localStorage['sewalah-lang']`
- Motion: one easing curve `cubic-bezier(.22,1,.36,1)`; every animation stops for `prefers-reduced-motion`

## Using the design files outside the canvas

The `.dc.html` files are Claude design-canvas components. They load images and models from `/_blob/<id>`. To use them elsewhere, replace each address with the path given in `assets/blob-map.json`.

## Rebuild the 3D stage

```bash
cd src/3d
npm install
npm run build
```

## Credits

- 3D models: Poly Haven (CC0)
- Photos via Wikimedia Commons: Fructibus (CC0), Tony Webster (CC BY 2.0), Davronov Alexander (CC BY-SA 4.0), Fowler&fowler (CC BY-SA 3.0), Zipacna1 (CC BY 3.0), Rieul Techer (CC BY-SA 4.0), Scott Ehardt (public domain), Mattes (CC BY 2.0 DE), Andrew Fogg (CC BY 2.0), TaurusEmerald (CC BY-SA 4.0). Logos on some photos were blurred and all were cropped to 4:3.
- Prices, deposits, names and places in the design are sample content.
