# Lakeside Pavilion — interactive 3D

## Client preview on Vercel

This repository can deploy the complete **frontend demonstration** as one static site:

| Path | Surface |
| --- | --- |
| `/` | Landing website |
| `/app/` | Investor/owner portal (demo sign-in available) |
| `/app/login` | Investor, owner and staff demo account picker |
| `/app/admin` | Admin console after selecting an admin demo account |
| `/viewer/` | Interactive 3D viewer |

Import this GitHub repository into Vercel, keep **Root Directory** at the repository root, and deploy.
`vercel.json` sets Framework Preset **Other**, installs the three frontend packages, runs
`npm run build:preview`, and publishes `.preview-dist`. Node.js **24.x** is specified in `package.json`.
**No environment variables or API keys are needed.** Do not change the output to the old `dist` folder:
that contains only the standalone local viewer.

The preview uses browser-local demo accounts and records. No real payments, SMS, email, KYC
verification or AI requests are made. Landing enquiries are stored only in that browser and can
be imported into its demo admin console. Do not enter real identity documents or financial details.
Search indexing is disabled; this is not access control. Enable Vercel Deployment Protection if
the client preview should require authentication.

Private person-model files, credentials, lead records, original/rejected generated images and
research captures are excluded from Git. The preview builder also independently excludes private
models and disables `?private=1`. Approved optimized images are checked in, so cloud builds do not
need to regenerate images or access the original files.

Local preview:

```sh
npm ci
npm --prefix app ci
npm --prefix site ci
npm run build:preview
npm run preview:client
```

Open `http://127.0.0.1:4175`. Run `npm run test:preview` for browser smoke tests (requires Playwright
Chromium, or locally installed Microsoft Edge/Chrome). The sections below describe the original
local development setup; its API and private source files are not needed for this preview.

Current status, recent changes and open items are in `HANDOFF.md`.

## Open the viewer

Double-click **Start Viewer.command**. It starts a local server and opens **Microsoft Edge** at http://127.0.0.1:4173. Keep the Terminal window open while viewing. The built viewer and fonts are local; internet access is not required. Node.js must be installed (it is installed on this Mac).

This is a local browser viewer, not a publicly hosted website. Other computers cannot reach its loopback address. The original PowerPoint in Downloads is unchanged.

## Explore

- Left-drag: orbit around the building. Scroll/pinch: zoom. Right-drag or two-finger drag: pan.
- Overview, Lake plaza, Shopping, Central pools, Lakefront, Sky garden, Site plan, and Arrival: eight camera presets.
- **Explore spaces** flies to the selected floor and then enters its furnished gym, restaurant, lobby or guest-room study. Camera-side walls and ceilings automatically cut away when orbiting outside. Select an exterior preset to return. Reduced-motion mode skips the travel animation.
- Daylight, Golden, Evening: change lighting (HDR skies, sun matched to the sky, interior glow and street lighting at evening). The **Lake mist** slider fades a volumetric-style fog layer in and out.
- **Explore spaces** now also offers the coffee shop, conference suite, retail shopfront and a guided tour over the central pools. Each space flies in along a smooth spline, then runs a slow, pausable guided tour with hotspot labels (space bar or the Pause tour button).
- **Render quality** defaults to Auto: an adaptive monitor steps pixel ratio, ambient occlusion, bloom, shadow resolution and lake reflections down when the frame rate slips and back up when it is stable.
- Toggle landscape, labels, white study materials, floor lighting, moving traffic and slow orbit in the settings panel.
- Zoom, left/right orbit and reset buttons are keyboard accessible. Arrow keys pan when the canvas has focus; `+` / `-` zoom, `H` resets.
- The corner button enters fullscreen. Close the settings panel for an unobstructed view.
- **Save 4K image** creates a clean 3840 × 2160 PNG of the current camera without the interface (ACES filmic, ambient occlusion, bloom and a gentle lens pass).
- Landing-site embedding, `?scene=` live modes and the `postMessage` contract are documented in `docs/viewer-api.md`. The cinematic shot list for the landing site is in `renders/cinematic/` (regenerate with `node scripts/render-cinematic.mjs` while `node scripts/serve.mjs --no-open` is running).
- **Model: As built / Construction** switches to the animated construction-progress mode: a scrubber with the ten build phases (site setup, piling, excavation, basements, podium, towers, services, façade, fit-out, landscape) and a **Play build** button (about 30 s). Unbuilt parts are a faint ghost wireframe; cranes, hoists and workers appear during the structure phases. Illustrative only, not a programme.
- **VR View** (top right) is visible in every view but disabled for now ("VR view coming soon"); it reports WebXR support and tells an embedding page when it is clicked.
- **Per-property views** for the investment platform: `/?unit=suite|apartment|retail|restaurant|gym|pool|lobby|conference|overview` opens the matching 3D view; add `&embed=1` for the minimal embedded interface. The serviced apartment is a new concept interior in Tower A. See `docs/viewer-api.md` for the `postMessage` API (`setUnit`, `setLighting`, `setProgress`, `setMode`) and the embed test page `renders/B2/embed-test.html`.
- **Download 3D model** creates a GLB containing visible architecture, site and landscaping with materials. One model unit is one metre. The infinite lake, atmospheric sky, distant context, separate interior studies and licensed scanned people are excluded from the GLB.

Interactive rendering follows your display resolution. Ultra increases the render buffer up to approximately a 4K-wide display (with a cap on pixel density); export is always exactly 3840 × 2160. This is real polygon geometry, not a panoramic image. The 4K figure describes image pixels, not geometric survey accuracy. Very high resolutions may reduce frame rate; use Balanced if needed.

## Source and modelling assumptions

Source: `Downloads/Lakeside_Pavilion_Concept_Architectural_Presentation (1).pptx`, 10 slides. Extracted source parts and original embedded architectural references are in `reference/presentation/`.

The twin sculpted towers, curved glazing/slabs, roof crowns and planted sky bridge are informed by the elevation and section. **The user's later marked site-plan references take precedence for the retail front, roads, two central pools, rooftop planting and crescent-shaped lake plaza.** The diagonal braces and rooftop pools from the first interpretation were removed. Project prompts and marked screenshots are recorded in `USER-REQUESTS.md` and `reference/user-images/`.

- Written podium brief: 250 × 420 ft (76.2 × 128.016 m). The revised **visual model** uses approximately 128 × 104 m to follow the proportions of the user's preferred plan image, which conflicts with those written dimensions.
- Five podium levels at 15 ft (4.572 m) floor-to-floor.
- Two hotel towers with 16 modelled storeys each. The written brief proposes approximately 10,000 sq ft floor plates; the revised visual plates are approximately 31 × 48 m before rounded corners, with subtle variation up the height. They are not area-certified.
- Tower floor-to-floor: **3.55 m assumed**. The deck gives 9.5 ft guest-room **clear height**, which is not the full floor-to-floor dimension.
- The presented site area of approximately 1.5 acres contradicts the stated 105,000 sq ft podium footprint. **The user explicitly prioritized the pictured layout.** The site proportions now follow that direction, not a measured boundary.
- Two basement parking levels are described in the source but **not modelled** in this exterior viewer.
- Tower footprints, core locations, bridge structure, back elevation, rooftop layouts, planting, furniture, glazing details, vehicles and surrounding context are concept interpretations. There are no construction-level interior layouts or engineering claims.

**For concept discussion only — not for construction, surveying, structural approval or area certification.** A PowerPoint does not contain sufficient geometry to recover a precise architectural CAD/BIM model.

## Saved deliverables

- `exports/Lakeside-Pavilion-Overview-4K.png` — actual browser-rendered 4K image.
- `exports/Lakeside-Pavilion-Concept.glb` — downloadable 3D geometry and materials.
- `renders/` — browser QA views.
- `dist/` — built application for this private localhost viewer; do not publicly host or redistribute the included Renderpeople files.
- `verification.json` — automated browser checks and export validation.
- `src/model.js` — procedural, editable building geometry.
- `src/main.js` — lighting, water, camera controls, export and interactions.
- `src/interiors.js` — furnished, navigable concept rooms based on presentation imagery; not measured floor plans.
- `src/traffic.js` — detailed moving vehicles, public-road and driveway routes.
- `src/people.js` — locally licensed photographed civilian scans, excluded from model downloads. These are natural static poses, not animated walking characters.
- `public/textures/limestone-4k.png` — original 3840 × 2160 generated texture.
- `public/textures/limestone-4k.webp` — browser-optimized version.

## Image generation

The limestone texture was generated through the local **neoimg** terminal command using **GPT Image 2 on Azure**, at 3840 × 2160, high quality. No image generation was used as a substitute for the 3D building. The final prompt is in `reference/texture-prompt.txt`.

## Development

```sh
npm install
npm run dev
npm run build
npm test
```

Tests launch installed Microsoft Edge using Playwright, inspect mouse interaction and controls, save the 4K PNG and GLB, and validate their headers/dimensions. The built viewer can run without npm dependencies through `node scripts/serve.mjs`.

Stack: Three.js, WebGL, OrbitControls, physically based materials, planar-reflected lake water, sun shadows, logarithmic depth precision, procedural architecture and instanced textured CC0 tree models, Vite. Google Fonts families DM Sans and Manrope are bundled locally through Fontsource. UI/UX skill guidance informed accessible controls and keyboard/reduced-motion support; frontend-design guidance kept the architecture as the main visual. The local GPT Image 2 texture and Poly Haven HDR environment improve material detail/lighting. See `ASSET-CREDITS.md`.

## Private scanned-person assets

Renderpeople scans improve faces, clothing and proportions. Their licence allows this local rendering workflow, not freely downloadable model redistribution. The GLB exporter excludes them. Do not share `public/models/human-*`, their source files, or this app's complete `dist` directory publicly. See `reference/human-source/HUMAN-ASSET-LICENSE.md`. Rendered images may be shared under the asset licence. Tree and ground assets have separate CC0 terms.

## Independent visual review

The requested 95% resemblance is a visual target, not a certified numerical measurement. A separate, non-building reviewer records reference comparisons and remaining differences in `reference/INDEPENDENT-VISUAL-REVIEW.md`; low-resolution source imagery does not establish exact tree species or survey coordinates.

The final independent review followed three build/review rounds plus a collision recheck: 251 broadleaf/ornamental trees and six palms, with fuller crowns and connected planting. It estimates planting composition at 80–90% and overall architectural/site resemblance at 75–85% on its subjective rubric. **The requested 95% full-design resemblance remains unachieved.** Remaining differences include arrival proportions, pool-deck detail, retail façade proportions, context buildings and lighting. The final build passes the interaction/export suite; all four floor-entry transitions and camera-side cutaway walls pass separate checks.

## Running everything

The project is four local surfaces plus one API process. One command starts them all (each is skipped if its folder is missing, and a port already in use elsewhere does not stop the others):

```sh
npm install && npm --prefix app install && npm --prefix site install && npm --prefix server install   # once
cp server/.env.example server/.env && chmod 600 server/.env                                               # once, then fill in the keys
npm run dev:all
```

| Surface | URL | What it is |
|---|---|---|
| Landing site | http://127.0.0.1:5174 | Marketing page with the voice/text guide, lead forms, links into the platform (`site/`) |
| Platform (investor / owner portal) | http://127.0.0.1:5173 | Registration + KYC, market, trade desk, cart, payments, holdings, permanent purchase, reports, affiliate, community (`app/`) |
| Admin console | http://127.0.0.1:5173/admin | Registrations, KYC, payments, pricing, inventory, trades, rules, properties CMS, paperwork, affiliate, news/notices, community, elections, leaderboard, notifications, leads, reports, AI console, staff, audit, settings |
| 3D viewer | http://127.0.0.1:4173 | Three.js model, embedded by the landing and the listing pages (`?unit=…&embed=1`). Serves the built `dist/` when present; set `VIEWER_MODE=dev` to use the Vite dev server instead |
| API server | http://127.0.0.1:8787/api/health | Node proxy that holds the keys (chat, realtime voice token, transcription, image) and the landing-lead store (`server/`) |

Subsets: `node scripts/dev-all.mjs server app`. Individual: `npm run dev:server`, `npm run dev:app`, `npm run dev:site`, `npm run dev` (viewer).

### Demo accounts

Sign-in is by mobile number + one-time code (any 6 digits are accepted in this build; the exact code is also shown as a dev hint). The login page has quick-enter buttons and a **staff picker** that signs in with the real staff record so role permissions apply.

| Account | Role | Mobile | Id |
|---|---|---|---|
| Rahim Uddin | Investor (approved KYC, holdings, instalments, referrals) | +8801712345678 (or `/login` → Investor) | `u-rahim` |
| Nasrin Akter | Owner (permanent unit, paperwork, service charges, owner views) | +8801811223344 (or `/login` → Owner) | `u-nasrin` |
| Farhana Karim | Super admin | +8801711000001 | `a-super` |
| Tanvir Hossain | Compliance (KYC, registrations, fraud flags) | +8801711000002 | `a-compliance` |
| Mahmud Alam | Finance (payments maker, pricing, payouts) | +8801711000004 | `a-finance` |
| Nusrat Jahan | Finance (second approver for maker-checker) | +8801711000005 | `a-finance-2` |
| Imran Chowdhury | Property manager (CMS, milestones, inventory, paperwork) | +8801711000006 | `a-property` |
| Mithila Sen | Community moderator (posts, notices, elections) | +8801711000007 | `a-moderator` |
| Rakib Sarker | Support (leads, tickets) | +8801711000008 | `a-support` |

The user menu (top right) has a role switcher: Investor / Owner / Admin, and for admin a staff member selector; switching also switches the acting user in the data layer, so the audit log shows the right person.

### Resetting the data

All platform data lives in the browser (IndexedDB, mirrored across tabs); nothing is on a server. To start again from the seed either clear site data for 127.0.0.1:5173 (browser dev tools → Application → Clear site data) and reload, or run `await (await import('/src/data/index.ts')).resetToSeed()` in the browser console on 5173 (dev server). A schema bump also reseeds automatically on the next load. The seed is deterministic (same people, orders and prices every time); the live engine then keeps ticking prices and news. Landing leads collected by the API server are in `server/data/leads.json` (delete the file to clear them; the platform remembers what it already imported, so clear site data too if you want them re-imported).

### Where the keys live

Only `server/.env` (copy of `server/.env.example`; `chmod 600`; never committed, never logged). The browser apps never see a key: they call `/api/*` on their own dev server, which proxies to 127.0.0.1:8787. Required: `ANTHROPIC_API_KEY`, `AZURE_OPENAI_ENDPOINT` + `AZURE_OPENAI_KEY` (realtime voice + transcription); optional: `AZURE_IMAGE_ENDPOINT` + `AZURE_IMAGE_KEY`. The full variable table is in `server/README.md`.

## Testing guide for the client

Everything below works offline except the AI chat, the voice guide and transcription, which need the API server with keys. Try each surface at desktop width and at phone width (390 px); everything should work in English and Bangla (toggle top right) and in light/dark.

**Landing (5174)**
- Scroll the whole page: hero video/photo, nav bar, auto-slide gallery, interiors, pools, map, FAQ, footer wordmark with readable links underneath.
- Links: "Start investing" / hero CTA → platform `/register` with `?ref=&utm_*`; "Sign in" → `/login`; property cards → `/market/<slug>`; community / leaderboard teasers; footer → guide, contact, support. Confirm the platform's brand logo and the login page's "Back to site" bring you back.
- Voice guide ("Talk to our AI"): allow the mic, ask "What is the minimum investment?"; the orb should listen (teal), think (gold), answer and show both transcripts. Speak Bangla and expect Bangla back; interrupt while it speaks; say "My name is … and my number is 017…" then end the call — the lead is saved (and, once the site posts to `/api/leads`, appears in Admin → Leads within a minute).
- Text chat ("Ask anything") in both languages; the brochure gate and the lead form.

**Registration and KYC (portal)**
- `/register`: phone → code → account (password rules, NRB toggle, referral code pre-filled from `?ref=`) → identity (NID/passport upload, camera selfie) → address → profile → nominees (shares must total 100) → payout account → risk questionnaire → terms → submitted. Resume after a reload; edit after "needs changes".
- Admin → Registrations: approve / reject with a note; Admin → KYC: take a case, view the document placeholders, accept / reject individual documents, approve or send back; the member sees the status, the notification and (in Admin → Notifications → log) the email/SMS entries.

**Market, cart, payments (portal + admin)**
- `/market` → listing: gallery, 3D tab (needs the viewer on 4173), VR button disabled, construction progress, price history, documents, calculator, call-back form.
- Add shares to the cart, change quantity, check the fee and the per-member cap, place the order, pay with each method family: bKash/Nagad (reference), bank transfer, deposit slip / pay order (upload), cash at office. Orders → payments show "awaiting verification".
- Admin → Payments (sign in as Mahmud Alam, finance): verify or reject with a note; a payment at or above the maker-checker threshold (Settings) needs Nusrat Jahan as second approver — confirm the first approver cannot check their own verification. The member's order becomes confirmed, shares appear in Holdings, the receipt notification is logged.

**Holdings, sell-back, maturity**
- Holdings: lots with buy date, lock-in, maturity, buy-back window; sell-back preview shows the penalty before maturity and zero after; a request becomes a trade on the desk; hardship exemption is granted by admin (Trades).
- Trade desk: live prices tick (engine), order book / recent trades are anonymised.

**Permanent purchase and paperwork**
- Buy a whole unit from inventory, choose instalments, follow the paperwork tracker: uploads, the typed e-signature (name must match the account), admin steps, duties (fees from Settings), allotment and handover. Admin → Paperwork drives the other side; Admin → Inventory shows the unit booked / sold.

**Reports, notifications**
- Reports: generate statement / tax / holdings reports (CSV, HTML), delivery log shows the email/SMS entries; notification preferences in Settings; the bell and the full list; Admin → Notifications: templates (EN/BN), broadcast, delivery log.

**Affiliate**
- Portal: referral link / code, invitees, tier progress, bonus ledger, payout request (needs KYC + payout account, min ৳500). Admin → Affiliate: rules, referrals (re-run qualification, flag / clear flags, **claw back** with a reason — the inviter's ledger drops), fraud scan, payout batches → paid.

**Community, elections, leaderboard, owner views**
- Community posts and replies, likes, moderation (hide), notices (EN/BN titles and bodies, pinned, per-property, read state), polls, elections (nominations → voting → result). Leaderboard respects opt-out and admin hiding; names are anonymised.
- Owner (Nasrin): unit, deed and handover records, service charges, maintenance requests, documents.

**AI chat (portal and admin)**
- Launcher bottom right (moves above the mobile buy bar; hidden behind admin drawers on narrow screens). Ask about your own portfolio as an investor (it only sees your data), about queues as admin; try Bangla; the mic button records and transcribes; "Talk" opens the voice orb; a chat lead ends up in Admin → Leads.

**Admin modules (sign in with each staff member)**
- Permissions: compliance cannot verify payments, finance cannot approve KYC, support only sees leads/tickets, property manager edits CMS / milestones / inventory; everything each person does appears in Admin → Audit with before/after values.
- Settings: USD rate, thresholds, fee rates, engine speed, office details, payment channel payees and ETAs — changes show immediately in the portal (checkout instructions, contact page).
- Leads: table and pipeline views, UTM and source, follow-ups, assignment, "Import from site" (pulls from the API server).
- Staff: roles and 2FA flags; AI console: knowledge pack and tool log.
