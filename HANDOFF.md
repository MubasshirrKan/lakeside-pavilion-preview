# Lakeside Pavilion — handoff

Last updated: 2026-10-31. Update this file whenever work is merged to `main`.

## Current state

- **Live site:** https://lakeside-pavilion-preview.vercel.app/
- **Deployment:** Vercel deploys `main` automatically. Pushing to a branch only creates a preview; the live site changes after a merge.
- **Previews:** branch previews require a Vercel login. Test them while signed in to Vercel, or test on the live site after merging.
- **Scope:** frontend demonstration only. See `README.md` for surfaces, demo accounts and the client testing guide. See `USER-REQUESTS.md` for every client request.

## Recent work

| PR | Merged | What changed |
|---|---|---|
| [#16](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/16) | 2026-10-31 | Admin: Manual payments tab with statement upload, scripted matching demo and approvals; 20 seeded receipts |
| [#15](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/15) | 2026-10-31 | New design: readable hero proof strip on phones |
| [#14](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/14) | 2026-10-31 | Handoff and request log for #13 |
| [#13](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/13) | 2026-10-31 | New design: client headline, news and notice box, community, affiliate section, offer notifications, icon set, no generated faces |
| [#12](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/12) | 2026-10-31 | Handoff and request log for #11 |
| [#11](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/11) | 2026-10-30 | New design: sliding hero selector, fixed Invest Now on phones, Talk to Sales modal, phone modal layout |
| [#10](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/10) | 2026-10-30 | New design: video hero, investor sections, chat redesign, downloads behind a lead form, full footer |
| [#9](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/9) | 2026-10-30 | Client corrections applied to the current site; first version of the new design at `/v2/` |
| [#8](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/8) | 2026-10-30 | Handoff updated with the grid and the #5 incident |
| [#7](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/7) | 2026-10-30 | 8-photo grid under the gallery slider |
| [#6](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/6) | 2026-10-30 | Restored three site files emptied by #5 |
| [#5](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/5) | 2026-10-30 | Failed grid attempt; see Incident below |
| [#4](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/4) | 2026-10-30 | Added this handoff |
| [#3](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/3) | 2026-10-30 | Sign in link made visible in the mobile menu |
| [#2](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/2) | 2026-10-30 | Fixed nav bar and mobile menu; auto-slide gallery replaces the scroll-driven mist and towers chapters |
| [#1](https://github.com/MubasshirrKan/lakeside-pavilion-preview/pull/1) | 2026-10-28 | Website and portal corrections, including the notice board and two-stage payment confirmation |

## Landing page changes in #2 and #3

- **Nav bar:** `.top` stays fixed with a dark blurred background over every section. Links are Gallery, Invest, Property, Progress, FAQ and Enquire, and the current section is highlighted. Logic is in `site/src/nav.js`.
- **Mobile menu:** below 1100 px the links move into a full-screen menu. Below 600 px Sign in, Start investing and the language switch also move into it.
- **Gallery:** `#gallery` sits directly under the hero and holds 9 photos. It advances every 5 seconds and pauses on hover or focus, off screen, and in a hidden tab. It has arrows, dots, swipe and arrow keys, and does not auto-advance under reduced motion. Logic is in `site/src/gallery.js`.
- **Photo grid:** `.gallery__grid` sits under the slider with 8 further photos, in 4 columns on desktop and 2 on phones. Each opens in the existing lightbox, after the 8 interior photos in its order, so its counter reads 09–16 of 16.
- **Removed:** the `#create` and `#towers` chapters, including `mistChapter()` and `towers()` in `site/src/motion.js`. Their captions and statement text now sit in the gallery section.
- **Unchanged:** the hero zoom on scroll, the floating chapter menu on wide screens, and the other scroll chapters (interiors wall, A day, Arrive, finale).

## Tested on the live site (2026-10-30)

- Desktop at 1440 × 900: nav stays fixed, gallery auto-advances, the active link follows the section, no sideways scroll, no console errors.
- Phone at 375 × 812: menu opens and closes, links jump to their sections, Sign in is visible, no sideways scroll.
- Bangla: nav links and the language switch work on phone width.
- Photo grid: 8 photos load, 4 columns at 1440 px, 2 columns at 375 px, the lightbox opens at the right photo, no sideways scroll.

Not tested: real phones, Safari and Firefox, swipe by touch, `npm run test:preview`, and the 1100 px layout breakpoint.

## Incident: 2026-10-30

PR #5 emptied `site/index.html`, `site/src/styles.css` and `site/src/lightbox.js` on `main`. A local edit step failed, but the script carried on and committed empty content, then merged. PR #6 restored the files about two minutes later, and the compare against `468e795` showed no differences. The live site may have been broken briefly if that deploy finished. The grid was then redone in #7, with the script stopping on any error and the diff checked before merging.

When committing through the GitHub API, stop on errors and check the diff before merging.

## Open items

1. **Confirm the photos with the client.** PR #1 records that the project PDFs show one infinity pool and no sky bridge or crescent plaza. Several gallery photos still show the sky bridge, and `pool-walkway` shows two pools. Replace or remove them if the PDFs are final.
2. **Translate screen-reader labels.** The nav button and gallery control labels are English only.
3. **Refresh the docs.** `site/MOTION-SPEC.md` still describes the removed chapters.
4. **Clean up unused media.** `site/public/video/mist.mp4` is no longer used by the page.

## Corrections and new design (30 October 2026)

Corrections from `lakeside_website_corrections_prompt.md` are applied to the landing page, its Bangla text and the chat knowledge pack: no total share count, no katha, 50 sq ft and approx. 0.020 decimal per share, 840 parking spaces, ৳495,000 with a 10% upfront price of ৳445,500, the Lakeside Club, 9%–11% profit after completion, the ৳10,000 units with tiers, and the ৳2 crore to ৳5 crore option with Talk to Sales.

The new design is a plain static page in `site/public/v2/`, served at `/v2/` and linked from the current footer. It has no build step and no scroll animation. Fonts are Poppins and Anek Bangla, loaded from Google Fonts.

- Hero video: `site/public/v2/hero.mp4` and `hero.webm` (10 s, 1280×720, no audio) with `hero-poster.jpg`. Replace these files to change the clip.
- Live status: edit `site/public/v2/status.json`. Set `sample` to false when real figures start.
- WhatsApp: set `WHATSAPP` at the top of `site/public/v2/v2.js`.

Removed from the current site because they conflict with the brief: early dividends for property shares, the 6%–12% projection, and the 90-day exit, early-exit fees and May and November buy-back windows.

Open questions for the client:
- 50 sq ft and 0.020 decimal do not match as a conversion: 0.020 decimal is about 8.7 sq ft.
- How the 3-year maturity works if the project completes earlier, and how principal is repaid.
- Installment schedule, land allocation, remuneration and commission are not supplied.
- Real WhatsApp number, phone number, company name and team names.
- Whether the price rise on the new page can be stated as fact, and the legal basis for selling company investments to the public.
- Leads still stay in the visitor's browser because there is no backend. Reviews are example quotes and are no longer labelled as such.

## New design, second pass (30 October 2026)

The `/v2/` page was rebuilt to be closer to the reference screenshot and to sell harder: video hero with a featured card and a path selector, a trust strip, three option cards, a "Why Lakeside Pavilion" block, a coins-in-jar image on the ৳10,000 section (`site/public/v2/coins-jar-*.webp`, generated), "How it works", tall explore cards, construction photos above the status, a FAQ, a review carousel and a lead form with a side image. Motion is limited to one fade-up per element, hover lifts and counting numbers; nothing is tied to scroll position. The chat widget is a text-only canned assistant with no "Demo" label in the UI; the details modal has a side image on desktop and a top image on phones.

Still open: real WhatsApp number (`WHATSAPP` in `v2.js`), lead storage (browser only), reviews are example quotes, and the client questions listed above.

Later the same day: the management tabs swap their photo (`site/public/v2/mg-*.webp`, generated), reviews auto-advance every 7 seconds and pause on hover, FAQ items animate open, and every number uses English digits in both languages.

The lead form now asks for an email and ends with a drawn tick. At the user's request the word "demo" no longer appears anywhere on the new page, so the example reviews read as real ones: the client must replace them with genuine reviews, or approve them, before launch.

Also on the new page: the hero featured card opens a register-to-invest modal; a Downloads section offers three PDFs (`site/public/v2/docs/`, generated from the brief with reportlab) behind a short name, phone and email form, after which the file downloads and a tick confirms it. The PDFs are a preview edition and should be replaced by the client's designed versions.

Hero path selector: the three options slide and auto-advance every 5 seconds; on phones the tabs are replaced by the option name inside each card and dots. Phones also get a fixed Invest Now button beside the WhatsApp and chat buttons.

Every "Talk to Sales" on the new page opens a modal that takes a full name and phone number, as the brief asks, and stores it as a `talk-to-sales` lead. Modals on phones show a short image on top, a close button over it, and a scrolling body.

## New design, third pass (31 October 2026, PR #13)

- **Hero headline** is the client's line: ঢাকা পূর্বাচলে ফাইভ স্টার হোটেলে হালাল ইনভেস্টমেন্টের সুযোগ / "A halal investment opportunity in a five-star hotel in Purbachal, Dhaka". The five-star hotel claim appears only here; the brief does not mention it, so the client should confirm it or it should be carried into the project facts.
- **News and public notice** box under the hero and the **notification toasts** both read `site/public/v2/news.json` (`notice`, `items`, `toasts`), in both languages. Edit that file to post a notice; no page change needed. The current items are placeholders and the toasts are invented social proof (names, "৳40,000,000", "12 investors today"): replace with real events before launch or remove them, or they are misleading.
- **Notifications**: Windows-style toast bottom-right on desktop, iOS-style banner on phones; the lucky-customer offer first, then random news items every 45 s, at most four per visit. The offer's "Contact us" opens a name + phone modal stored as a `lucky-offer` lead. `?offer` in the URL shows one at once. A dashed **Show notification (test)** button sits in the footer legal row: remove it (`#offer-test` in index.html, v2.css, v2.js) before launch.
- **Affiliate section** (`#refer`): ৳1,000 per referral, no cap, slider calculator. The portal's own affiliate rules (`app/src/data/rules.ts`) are percentage based with Bronze/Silver/Gold tiers, so the two disagree; the client must confirm which is right. The photo (`refer-*.webp`) is generated: hands only, phone screens rendered from `scratchpad` HTML and composited in.
- **Community section** with Transparency as the centrepiece card. **Lakeside Club** detail cards use only the brief's two facts (shareholder access, complimentary tea and coffee).
- **No generated human faces**: the client's rule. Management photo regenerated with backs to camera, contact photo swapped to the lobby, proof strips use project thumbnails. Exception, at the client's request: reviewer headshots and the "Early investors" strip use the main site's portraits (`/img/avatar-*.webp`). Two main-site photos still contain a tiny distant figure (`interior-coffee`, `interior-pool`); regenerate if the rule is applied strictly.
- **Icon set**: `site/public/v2/icons/*.png`, one generated sheet cut into 12 transparent icons, used on the Why cards, community cards, referral section and the Live status and large-investor tags. The trust strip keeps its glyphs by the client's choice.
- Also: hero tabs fixed (a stale handler collapsed the panels), Large investor card lists all eight benefits, How it works fixed at tablet width, live sheen and pulse on the progress bar, animated hammer, stepped price curve on the fomo card, detailed example reviews (still to be replaced by real ones), phone nav with Invest Now in the bar and the language toggle in the menu.

## Payment reconciliation demo (31 October 2026, PR #16)

The client asked how the system copes with several transactions under the same name at the same time. The answer shown in the admin console: matching is done on the transaction id printed on the receipt and in the bank statement, never on name, time or amount.

- **Where:** Management Console → Payments → **Manual payments** tab (`/app/admin/payments`). Component `app/src/admin/features/payments/ManualPayments.tsx`.
- **Seed data:** `app/src/data/manualReceipts.ts` (generated from `scratchpad/receipts/data.py` in the working session) defines 20 bank-transfer receipts; `buildManualReceipts` in `seed.ts` creates 19 investors, 20 orders (status verifying) and 20 payments awaiting verification with `slipDataUrl` under `/uploads/receipts/`. Five receipts are "Md. Rafiqul Islam" at exactly 11:42:17; two of those come from the same account with the same amount (one investor, two transfers). `SCHEMA_VERSION` went 5 → 6 so existing browsers reseed.
- **Images:** `app/public/uploads/receipts/rcpt-01..20.webp` are rendered HTML (three fictional banks: Shapla Digital Bank, Doyel Commerce Bank, Sundarban Trust Bank; logos generated with GPT Image 2) so the transaction ids are exact. No real bank's branding is used. `statement-sample.webp` is the collection-account statement (Shapla Digital Bank, A/C 1501-2034-5678-901): the 20 credits plus one unrelated credit and one fee line.
- **The demo is scripted.** Uploading any image or PDF starts a timed animation (read statement → extract 22 rows → read 20 receipts → match). Nothing is OCR'd; the rows come from `manualReceipts.ts`. The result table then lets a finance user approve each payment through the real `verifyPayment` action (orders confirm, shares allot). Amounts are all below the ৳5,00,000 maker-checker threshold so one approval completes.
- **Client files:** the same 20 receipts (JPG), the statement (PDF and PNG) and `receipts-index.csv` were saved to the user's `~/Downloads/Lakeside payment demo/` folder for the demo; they are not in the repository.
- Real OCR, real statement parsing and duplicate detection against the bank feed are not built; this is the presentation of the approach.
