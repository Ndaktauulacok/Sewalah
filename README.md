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
  Masuk.dc.html         Log in (phone): phone number and one-time code
  Sertai.dc.html        Join with an invite code, or create a community and share its code
  Bayar.dc.html         Checkout (phone): FPX, card, e-wallet, or cash/DuitNow at pickup
  Chat.dc.html          Chat between renter and owner, with quick replies
  Pulang.dc.html        Return check: photo compare, condition, deposit deduction, dispute
  Ulasan.dc.html        Review: star rating, tags, comment
  Pendapatan.dc.html    Owner earnings and withdrawal, my items, availability calendar
  Notifikasi.dc.html    Notifications: rentals and payments, mark all as read
  Peta.dc.html          Map of nearby items with price pins
  Admin.dc.html         Community admin: approve members, handle reports, invite code
  Terma.dc.html         Terms, privacy (PDPA) and damage policy (draft for legal review)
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
web/build.py            Builds app/ from design/
```

After changing anything in `design/`, rebuild and commit `app/`:

```
python3 web/build.py
```

All data is sample data held in the browser; nothing is saved to a server yet.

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
