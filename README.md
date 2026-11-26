# LEGACY

*You are the hero of your life.*

LEGACY is a premium memory-vault website: four vaults (diary, audio, photos, limited video), a 16-character key with a downloadable recovery card, delivery by phone code plus key, and time-capsule messages that open on a date, at an age, or when you are gone. Ivory, midnight blue and gold.

The whole site is one self-contained page: [`index.html`](index.html).

## What is in the page

- **Landing:** procedural Three.js throne with a pinned GSAP scroll story, the vaults, the key, delivery, time capsules and membership.
- **Join flow:** Google (demo) or email sign-in, a secure sign-in step, then a details page. Details can be skipped on the first two sign-ins and are required after the first saved memory.
- **Vault workspace:** diary, audio and video recording (with an upload fallback), time capsules with a live email preview, people, and plan.
- **Membership:** Free, Keepsake ($9.99/yr), Storyteller ($19.99/yr), Forever ($49.99 once, 20 GB); add-ons for storage ($1.99/GB/month), extra beneficiaries ($4.99 each after two) and special-day messages ($4.99 each); the Heirloom Box at AED 109/yr; a USD/AED toggle (fixed 3.6725 peg).

## Preview mode

This is a front-end prototype. Google sign-in is a demo, sign-in codes are shown on screen, payments are not processed, and no email is sent. Accounts, entries and recordings stay in the visitor's browser (`localStorage` and IndexedDB). To go live you need a backend for real Google OAuth, email/SMS delivery, payments, and storage for recordings and capsule release.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | The built site. Open it, or host it as is. |
| `legacy_v2_base.html` | The landing page the build starts from. |
| `src/` | Account layer and membership: `app.css`, `app.js`, `capsules.html`, `pricing.html`, `overlay.html`. |
| `build.py` | Splices `src/` into the base page and writes `index.html`. |
| `test/` | Playwright end-to-end tests. |

## Build

```sh
python3 build.py
```

## Test

```sh
cd test
npm install
npm install playwright   # and: npx playwright install chromium
node flow.js 1440 900 0 d      # join, details, vault, recording, capsules, people, plans
node landing.js 1440 900 0 d   # pricing, currency toggle, capsule demo, plan intent, Google path
node persist.js                # reload persistence and plan limits
```

Arguments are `width height dark(0|1) tag`. Screenshots are written to `shots/`.

## Host it

GitHub Pages works as is: serve the repository root from the default branch.
