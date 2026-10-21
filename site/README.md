# Lakeside Pavilion — landing site

Vite app, separate from the 3D viewer. Built in the reference video's language (`reference/video/README.md`) as a light theme; every transition is timed from `site/MOTION-SPEC.md`.

```sh
cd site
npm install
npm run images     # export image slots (generated photographs only) → public/img, src/generated/slots.json
npm run dev        # http://127.0.0.1:5174  (the 3D viewer should run on 4173: `npm run dev` in the repo root)
npm run build      # runs the image export, then vite build → dist/
npm run preview    # serve dist/ on 5174
```

From the repo root: `npm run dev:site`, `node scripts/site-check.mjs [url] [outDir]` (Chromium scroll-through at 1440×900 and 390×844: console errors, failed requests, missing slots, screenshots), `node scripts/voice-check.mjs` (voice agent + chat against the running server). The API proxy must run for the AI features: `node server/index.mjs` (127.0.0.1:8787); Vite proxies `/api` to it.

## Files

| Path | What |
|---|---|
| `index.html` | the whole page, 19 sections, readable without JavaScript (`body.no-js` static states) |
| `src/styles.css` | design tokens and components (light system, dark interludes, sticky stages, reduced-motion/no-JS states) |
| `src/motion.js` | GSAP ScrollTrigger timelines, one per MOTION-SPEC row group; reveal observer; persistent chrome |
| `src/wall.js` | three.js curved image wall (vertex-shader cylinder bend, film grade in the fragment shader) |
| `src/voice.js`, `src/orb.js`, `src/knowledge.js`, `src/voice.css` | voice guide: Azure gpt-realtime over WebRTC via `/api/realtime/token`, WebGL2 orb, knowledge pack, push-to-talk fallback (`/api/transcribe` → `/api/chat` → speechSynthesis) |
| `src/chat.js` | text chat panel and bubble (`/api/chat` SSE), same knowledge pack |
| `src/lightbox.js` | interior photograph lightbox opened from the wall cards (the lobby card plays `lobby.mp4`) |
| `src/video.js`, `src/config.js` | Omni clip loader (lazy, cross-fade loop, reduced-motion/Save-Data off) and the platform/viewer URLs |
| `src/forms.js` | projection calculator, lead form, gated downloads, FAQ tracking, the single viewer link, sample feed |
| `src/track.js` | UTM / ref capture (90 days), `track()` → `dataLayer` + `localStorage['lp:events']`; no consent banner, no third-party pixels |
| `src/i18n.js` | Bangla strings (`data-i18n` keys) and the toggle (`?lang=bn`, `localStorage['lp:lang']`) |
| `image-slots.json`, `scripts/images.mjs`, `vite.config.js` | image slot pipeline and the `<x-img>` → `<picture>` HTML transform |
| `IMAGE-SLOTS.md` | slot → file map and swap status |
| `motion/` | motion-study artefacts: `diff.csv`, contact strips, layout sheets, check screenshots |

## Configuration (`src/config.js`)

| Constant | Default | Override |
|---|---|---|
| `PLATFORM_URL` | `http://127.0.0.1:5173` | `VITE_PLATFORM_URL` (`.env`, see `.env.example`) |
| `VIEWER_URL` | `http://127.0.0.1:4173` | `VITE_VIEWER_URL` |

Every `[data-platform="<key>"]` anchor is rewritten at load to `PLATFORM_URL + path` with the visitor's `utm_*` and `ref` carried over (`register`, `login`, `market`, `property` = `/market/hotel-suites-tower-a`, `community`, `leaderboard`, `guide` = `/support/guide`, `contact`, `support`). The "Explore in 3D" pill (`[data-viewer-link]`) is the only link to the viewer. "Talk to our AI" stays on the landing voice client. The `lp:viewer` / `lp:portal` meta tags are informational only.

## Video (Omni clips, `public/video/`)

`hero-night.mp4`, `mist.mp4`, `pool-dusk.mp4`, `lobby.mp4` (8 s, 720p) sit in `[data-video]` containers over the approved photograph (`src/video.js`): the first `<video>` always shows and its `poster` is the same photograph, so slow networks see a still; clips load when within 1.5 viewports and pause when far away; `data-video-min="768"` keeps the photograph on phones (hero); `data-video-loop="xfade"` loops with a 400 ms cross-fade between two stacked copies (mist, lobby ambient). Under `prefers-reduced-motion` or Save-Data no video is loaded at all.

Replace `https://lakesidepavilion.example/` in the canonical / Open Graph / sitemap / JSON-LD with the real origin.

## Events and hooks for the main session

- `window.lp.track(event, props)`; events mirror to `window.dataLayer` and `localStorage['lp:events']`. Fired: `page_view`, `scroll_depth`, `chapter_viewed`, `calculator_used`, `3d_opened`, `brochure_download`, `faq_opened`, `voice_call_started`, `lead_submitted`, `whatsapp_click`, `call_click`, `signup_started`, `signin_click`, `property_opened`, `ai_chat_started`, `lightbox_opened`.
- `window.addEventListener('lp:lead', e => …)` — every enquiry and every gated download; the lead is also appended to `localStorage['lp:leads']` with attribution.
- `lp:open-voice` is dispatched by every "Talk to our AI" button and handled by `src/voice.js` (also `window.lp.voice.open()`); `lp:open-chat` / `[data-open-chat]` opens the text chat. Voice and chat leads (`source: 'voice' | 'chatbot'`) go to `localStorage['lp:leads']` and the `lp:lead` event like form leads.
- `window.addEventListener('lp:lang', e => e.detail.lang)` — language changes.
- Sample data is flagged with `data-sample="true"` (leaderboard, feed, dashboard, transcript, builder record, progress ring).
