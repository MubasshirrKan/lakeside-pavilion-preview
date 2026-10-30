# Lakeside Pavilion — handoff

Last updated: 2026-10-30. Update this file whenever work is merged to `main`.

## Current state

- **Live site:** https://lakeside-pavilion-preview.vercel.app/
- **Deployment:** Vercel deploys `main` automatically. Pushing to a branch only creates a preview; the live site changes after a merge.
- **Previews:** branch previews require a Vercel login. Test them while signed in to Vercel, or test on the live site after merging.
- **Scope:** frontend demonstration only. See `README.md` for surfaces, demo accounts and the client testing guide. See `USER-REQUESTS.md` for every client request.

## Recent work

| PR | Merged | What changed |
|---|---|---|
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
