# Lakeside Pavilion — Investment Platform: Plan & Tracking Guide

This one file is the plan, the phase-by-phase implementation guide and the tracking checklist. Tick boxes as work lands; update the status board at the top after each phase.

Frontend only. All "live" data (prices, trades, news, leaderboard, KYC queues) comes from a seeded local data layer that behaves like a real backend, so a later API can replace it without UI changes. Product copy never calls it a demo.

| Track | Who | Scope |
|---|---|---|
| **A** | Fable 5.1 (this Claude Code session, subscription) | Investor/trader portal, permanent-owner portal, admin portal, data layer, AI proxy, AI chat + voice agent, integration, QA |
| **B** | Fable 5.1 (`claude-fable-5-1`, user's Anthropic key, headless Claude Code via `scripts/fable-run.sh`) | Full photoreal rebuild of the 3D model + cinematic render set, per-property 3D/VR entry, construction-progress animation, cinematic scroll landing site built from that model |
| **IMG** | `neoimg` → GPT Image 2 on Azure `aif-neogpt-img` via its API key (Exambinary Sponsorship credit) | All raster imagery (§6) |

Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked

**Testing policy (user decision 2026-10-19):** the user does all testing. Build phases end when the code compiles and opens once in the browser; "exit checks" below describe what should work, for the user to verify. No Playwright suites, screenshot matrices, fps benchmarks or Lighthouse runs by the agents.

---

## Status board

| Phase | Track | Owner | Depends on | Status | Started | Done |
|---|---|---|---|---|---|---|
| P0 Setup & access | A | Session (Fable) | — | [x] | 2026-10-18 | 2026-10-19 |
| P1 Design system & data layer | A | Session (Fable) | P0 | [x] | 2026-10-19 | 2026-10-19 |
| P2 Investor / owner portal | A | Session (Fable) | P1 | [x] all 15 feature areas + owner views built (A, B, C reports in `tasks/track-a/`); reconciliation pending | 2026-10-19 | |
| P3 Admin portal | A | Session (Fable) | P1 | [x] all 17 modules (Admin A + B) (A: approvals/KYC/payments/pricing/trades/rules, B: CMS/paperwork/affiliate/content/leads/reports/AI console/staff) | 2026-10-19 | |
| P4 AI chat & voice | A | Session (Fable) | P0, P2 shell | [x] chat + tools + charts + voice orb (WebRTC verified; mic test by user) | 2026-10-19 | 2026-10-19 |
| IMG Image generation (people/lifestyle only) | IMG | Session (Fable) runs neoimg | P0 | [x] 25/25 approved, web exports, manifest | 2026-10-19 | 2026-10-19 |
| B1 Photoreal 3D rebuild + cinematic render set | B | Fable | P0 | [x] report + 41 cinematic shots + viewer API; user to review in Edge | 2026-10-19 | 2026-10-19 |
| B2 3D routes, VR button, build-progress | B | Fable | B1 | [x] report + unit captures + progress captures + embed test page | 2026-10-19 | 2026-10-19 |
| B3 Landing site (generated photographs + Omni videos, no 3D) | B | Fable | IMG | [x] fix-2 done: approved set, 4 Omni clips placed, footer fixed, platform links; main session repointing links to signed-in demo entries + lead POST | 2026-10-19 | 2026-10-19 |
| P5 Integration (no QA; user tests) | A+B | Session reviews, API Fable fixes | all | [x] brand links, acquisition capture, lead import API, admin gaps, staff picker, README hand-over + testing guide | 2026-10-19 | 2026-10-19 |
| P6 Six-page presentation | A | Fable | everything else | [ ] deferred: user rejected the current design; redo from scratch after the platform, 3D and landing are finished, using real screenshots of the built product | | |

---

## 1. Inputs analysed

| Source | What it gives us |
|---|---|
| `Lakeside_Pavilion_Concept_Architectural_Presentation (1).pptx` (10 slides) | Purbachal, Dhaka. 250 × 420 ft podium, 5 podium floors (15 ft), 2 basements (10 ft), twin 16-storey hotel towers (~10,000 sq ft/floor, 18 rooms/floor, up to 576 rooms), rooftop pool + gym, two dining halls + coffee shop, conference suite, retail, kids' zone, banks, medical, pharmacy. 8+4 podium lifts, 4×4 escalators, 6+2 lifts per tower. |
| `Video-23506.mp4` (49.9 s, 720×1280 screen recording of an "Altura" site) | Landing-site reference: full-bleed cinematic hero with giant wordmark; mist/fog cross-fades; "Come inside" curved 3D image wall that warps on scroll; dark glass caption cards with small-caps eyebrows; ultra-wide panoramic strips; day→evening narrative; topographic line map with pinned location; split image-strip "Arrive" transition; stat cards; night hero finale with nav pills and "Request a viewing" CTA. Palette: near-black, deep forest green, warm gold; thin serif + geometric sans. |
| Existing project (`src/*.js`, Three.js 0.180, Vite) | Procedural building, trees, scanned people, traffic, interiors (gym, restaurant, lobby, guest room), 4K + GLB export. Open items in `README.md`, `USER-REQUESTS.md`, `reference/INDEPENDENT-VISUAL-REVIEW.md`: stylised colours, tree realism, 75–85 % resemblance, Renderpeople scans cannot be publicly hosted. |
| Azure (`Exambinary Sponsorship`) | `aif-neogpt` (eastus2): `gpt-realtime-2.1`, `gpt-realtime-1.5`, `gpt-4o-transcribe`, `whisper`, `gpt-6.1-sol`. `aif-neogpt-img` (westus3): `gpt-image-2`. `spch-neochat-*`: Speech Services (Bangla TTS/STT fallback). |
| Anthropic key (user's, in `server/.env`) | Verified 2026-10-18: Messages API `claude-fable-5-1` → HTTP 200; headless Claude Code with Fable → OK. Site chat uses Sonnet 4.5 (`claude-sonnet-4-5`), falling back to `claude-sonnet-5-5` if 4.5 is unavailable on the key. |

---

## 2. Architecture

```
Lakeside-Pavilion-3D/
├─ src/ …                 existing 3D viewer (Track B upgrades in place)
├─ site/                  landing site (Track B) — Vite, GSAP ScrollTrigger, Lenis
├─ app/                   platform (Track A) — Vite + React + TypeScript + Tailwind
│  ├─ src/portal/         investor/trader + permanent owner
│  ├─ src/admin/          management portal
│  ├─ src/data/           seeded store + event engine (Zustand + simulated sockets)
│  └─ src/ai/             chat + voice clients
├─ server/                local Node proxy — the only place secrets live
│  ├─ .env                ANTHROPIC_API_KEY, AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_KEY,
│  │                        AZURE_IMAGE_ENDPOINT, AZURE_IMAGE_KEY (git-ignored, mode 600)
│  ├─ /api/chat           → Anthropic Messages API, streaming
│  ├─ /api/realtime/token → Azure gpt-realtime-2.1 ephemeral session, minted server-side
│  │                        with the `api-key` header (no Entra ID, no `az` at runtime)
│  └─ /api/transcribe     → Azure gpt-4o-transcribe (push-to-talk fallback), same key
├─ assets/generated/      neoimg output
├─ tasks/fable/           Track B task files, reports, logs
└─ presentation/          six-page HTML deck
```

Rules:
- No key ever ships in browser code.
- **Azure is an API provider only, never a host.** Nothing is deployed to Azure; the site, portal, admin and server all run locally (and later on whatever host the client picks). We use the existing `aif-neogpt` (realtime, transcribe) and `aif-neogpt-img` (gpt-image-2) resources through their API keys.
- The Azure keys are copied **once** from the CLI straight into `server/.env` (piped to file, never printed to the terminal or logs) and read only by `server/`. The CLI is not needed after that; the demo runs with the key alone.
- Browsers: latest Chrome, Edge, Safari (macOS + iOS), Firefox, Samsung Internet. 60 fps scroll on a mid-range Android. WebGL2 with fallback. `prefers-reduced-motion` honoured.

---

## 3. Feature specification

### 3.1 Investor / trader portal (`/portal`)
1. **Registration + detailed KYC**: mobile OTP → email → NID front/back (passport for international) → selfie liveness → address (division/district/upazila) → occupation, income band, source of funds → nominee (relation, NID, share %) → payout account (bank/MFS) → TIN (optional) → risk questionnaire → e-sign terms. Status: Submitted → Under review → Approved / Needs changes / Rejected. No trading until admin approval.
2. **Dashboard ("glimpse")**: portfolio value, invested capital, unrealised appreciation, holdings by property, maturity countdowns, value up/down panel (day/week/month/all), news ticker, live trade feed, quick buy, AI insight card.
3. **Marketplace + detailed listing page** (international-listing style): gallery, 3D view, VR button (disabled, "coming soon"), floors/amenities, location map, construction progress, price history, documents (brochure, floor plans, approvals) download, lead form, enquiry, share calculator.
4. **Trade desk**: buy from management, sell back to management only. Cart across properties, order preview with fees, maturity check, early-exit penalty preview, management bid/ask, order states Pending payment → Verifying → Confirmed.
5. **Payments**: bKash, Nagad, Rocket, Upay, card/net banking via gateway, bank transfer (BEFTN/NPSB/RTGS), offline (deposit slip upload, pay order, cash at office). Every payment shows **Awaiting human verification** until an admin verifies it.
6. **Holdings + maturity**: per lot purchase date, maturity date, lock state, projected appreciation (labelled as projection), early-sale rules.
7. **Permanent purchase**: buy a whole unit, guided BD paperwork tracker (§3.4).
8. **Paperwork centre**: documents per holding/purchase, status, upload, e-sign, download.
9. **Reports**: portfolio statement, tax summary, trade history, appreciation report; PDF/CSV; email delivery plus SMS ("Your statement is ready, please check your email").
10. **Affiliate**: referral link + QR, invitees with KYC status, bonus ledger, tiers, payout requests.
11. **Community**: feed, property channels, notice board, polls, leader election.
12. **Leaderboard**: top investors by name + photo only, rank movement; never amounts or share counts.
13. **Notifications**: in-app, email, SMS preferences.
14. **AI analyst**: chat with portfolio context; voice agent with full-screen orb.
15. **Support / contact**: step-by-step guide, FAQ, tickets, callback booking, office map, phone/WhatsApp.

### 3.2 Permanent owner portal
Same shell, owner role: owned units, handover status, paperwork tracker, service-charge invoices, maintenance requests, property news, document vault, reports, community.

### 3.3 Admin portal (`/admin`)
Roles: Super admin, Compliance, Finance, Property manager, Community moderator, Support.
- Overview: AUM, investors, pending KYC/payments, today's buys/sells, alerts.
- Registration approvals + KYC review (document viewer, checklist, approve/reject/request changes, audit log).
- Payment verification queue (txn ID match, slip image, verify/reject, maker-checker above threshold).
- Share pricing + inventory (management buy/sell price, issue/retire lots, freeze trading).
- Trade desk (approve buy-backs, early-exit overrides).
- Maturity + rule management (lock-in, penalty tiers, holding caps, cool-off; versioned rules).
- Properties CMS (listings, media, brochures, milestones + photo updates, documents).
- Paperwork management (per investor/owner workflow, templates, assignment, deadlines).
- **Affiliate engine** (separate module): commission rules (tiers, % of first purchase, caps, KYC-approved gating, clawback on early exit), fraud flags (self-referral, shared device/NID), payout batches.
- News ticker + notice board publishing (maintenance team / property management), schedule, pin.
- Community moderation + elections.
- Leaderboard controls (opt-out, hide).
- Notification templates (email/SMS), broadcast, delivery log.
- Leads CRM: inbox from listing pages + chatbot, source/UTM, pipeline stages, assignment, follow-ups.
- Reports; investor report generation and send.
- AI console (Sonnet 4.5) over platform data: report drafts, user understanding, financial analysis.
- Audit log, staff/roles, settings.

### 3.4 Bangladesh permanent-purchase steps (tracker)
Base sequence; fees and details finalised from research in §8.
1. Booking + allotment letter
2. Title verification: CS/SA/RS/BS/City Jarip khatian, deed chain (bia dalil), DCR, mutation (namjari), land development tax receipts (khajna)
3. RAJUK plan approval + occupancy certificate check
4. Non-encumbrance / bank lien check
5. Registered sale agreement (bainanama)
6. Instalment schedule and receipts
7. Sale deed (saf-kabala) drafting; stamp duty, registration fee, local government tax, gain tax
8. Registration at Sub-Registry Office (biometric)
9. Mutation into buyer's name, DCR
10. Handover + possession letter, utility transfer
Each step: required documents, actor (buyer/developer/lawyer/office), configurable fees, status, upload slot.

### 3.5 Community leader election (rules we set)
- Voters: KYC-approved shareholders holding ≥ 1 share for ≥ 30 days. One person, one vote (not weighted, preserves leaderboard privacy).
- Candidates: holders ≥ 90 days, no compliance flags, 10 nominations, moderator approval.
- 12-month term, max two consecutive, 7-day voting window, results with turnout, recall by 25 % of voters.
- Role: monthly owner Q&A with management, curates notices, escalates issues; no access to members' financial data.

### 3.6 Share rules (configurable defaults)
- Sold only by management; bought back only by management.
- Maturity 12 months per lot. Early sale after 90 days with penalty (90–180 days 5 %, 180–365 days 2.5 %); none before 90 days unless admin approves hardship.
- Appreciation only: buy-back price = management's published price on the sale date.

---

## 4. Phase-by-phase implementation guide

Each phase lists steps, deliverables and an **exit check**. A phase is done only when its exit check passes.

### P0 — Setup & access · Track A · ~0.5 day
- [x] Verify Anthropic key on Messages API (Fable 5.1 → 200)
- [x] Save key to `server/.env` (mode 600), add `.gitignore`
- [x] Verify headless Claude Code runs with `--model claude-fable-5-1`
- [x] `scripts/fable-run.sh` launcher (logs → `tasks/fable/logs/`)
- [x] List Azure deployments (realtime, transcribe, image)
- [x] Copy Azure endpoint + key for `aif-neogpt` and `aif-neogpt-img` into `server/.env` (`az cognitiveservices account keys list … -o tsv >> server/.env`, piped to file, never printed); confirm each with a 200 from `/openai/deployments` using the `api-key` header
- [x] Verify Sonnet 4.5 availability on the key; record fallback — **4.5 returns 404 on this key; chat runs on `claude-sonnet-5-5`**
- [~] Scaffold `app/` (done: Vite + React 19 + TS + Tailwind v4, contracts in `app/ARCHITECTURE.md` + `app/src/data/types.ts`), `server/` (subagent), `site/` (Fable B3)
- [ ] `server/` routes: `/api/chat` (streaming SSE), `/api/realtime/token` (API key → ephemeral Azure realtime session), `/api/transcribe`, `/api/health`
- [ ] Single `npm run dev:all` starts server + app + site + 3D viewer
- **Exit check:** `curl /api/health` ok; `/api/chat` streams a reply; `/api/realtime/token` returns a session token minted with the API key; all four dev servers open.

### P1 — Design system & data layer · Track A · ~1 day
- [ ] Tokens (`app/src/styles/tokens.css`, shared with `site/`): lake ink #173A43, water teal #276E6B, mist #DCE5E6, porcelain #FAFDFC, bronze #907451, soft gold #E7C990; dark: #07090A, forest #0F1A16
- [ ] Type: Manrope (display), DM Sans (UI), Noto Sans Bengali; tabular figures for money
- [ ] Components: app shell, side nav, tabs, data table, KPI tile, sparkline/area/candle chart, stepper, file upload, document viewer, toasts, live ticker, cart drawer, modal, empty/loading/error states
- [ ] Seed data: 6 properties (Lakeside Pavilion suites, retail, serviced apartments + sister projects), 2,000 investors, 90-day price history, admin staff
- [ ] Event engine: trade stream, news stream, price ticks, KYC/payment queue arrivals (deterministic seed, adjustable speed)
- [ ] Persistence in IndexedDB so admin actions are reflected in the portal across tabs (BroadcastChannel)
- [ ] i18n English + বাংলা; ৳ BDT primary, USD toggle for international users
- **Exit check:** component gallery page renders in light/dark, EN/BN; an admin action in one tab updates the portal in another.

### P2 — Investor / owner portal · Track A · ~3 days
Build in this order (each = route + states + mobile layout):
- [ ] 2.1 Auth + registration + KYC wizard (§3.1-1) with save-and-resume
- [ ] 2.2 Dashboard glimpse
- [ ] 2.3 Marketplace + detailed listing page (brochure/material download, lead form, contact, calculator, progress, 3D + VR buttons)
- [ ] 2.4 Trade desk + cart + buy + sell-back with maturity/penalty logic
- [ ] 2.5 Payments: all BD methods + offline + verification status timeline
- [ ] 2.6 Holdings + maturity
- [ ] 2.7 Permanent purchase + paperwork tracker
- [ ] 2.8 Paperwork centre
- [ ] 2.9 Reports + email/SMS notification log
- [ ] 2.10 Affiliate
- [ ] 2.11 Community, notice board, elections
- [ ] 2.12 Leaderboard
- [ ] 2.13 Notifications + settings + security (2FA, devices)
- [ ] 2.14 Contact + support guide
- [ ] 2.15 Owner role views (§3.2)
- **Exit check:** full flow register → KYC submit → (admin approve) → add 2 properties to cart → pay by bKash and by deposit slip → (admin verify) → holdings show lots with maturity → sell-back shows correct penalty → report generated → email + SMS log entries.

### P3 — Admin portal · Track A · ~2.5 days
- [ ] 3.1 Overview
- [ ] 3.2 Registration approvals + KYC review
- [ ] 3.3 Payment verification (maker-checker)
- [ ] 3.4 Share pricing + inventory + trading freeze
- [ ] 3.5 Trade desk / buy-back approvals
- [ ] 3.6 Maturity + rule management (versioned)
- [ ] 3.7 Properties CMS + construction milestones
- [ ] 3.8 Paperwork management (investor + owner)
- [ ] 3.9 Affiliate engine (rules, fraud flags, payouts)
- [ ] 3.10 News ticker + notice board
- [ ] 3.11 Community moderation + elections
- [ ] 3.12 Leaderboard controls
- [ ] 3.13 Notification templates + broadcast + delivery log
- [ ] 3.14 Leads CRM
- [ ] 3.15 Reports
- [ ] 3.16 AI console
- [ ] 3.17 Staff, roles, audit log, settings
- **Exit check:** every investor-facing feature has its matching admin control; role switch hides modules correctly; every action writes an audit entry.

### P4 — AI chat & voice · Track A · ~1.5 days
- [ ] Chat widget across site, portal, admin (Sonnet 4.5 through `/api/chat`, streaming, markdown, charts in replies)
- [ ] Context packs: public (presentation facts, rules, FAQ), investor (own portfolio only), admin (platform aggregates)
- [ ] Tools: `get_portfolio`, `get_property`, `get_price_history`, `draft_report`, `create_lead`, `explain_rule`
- [ ] Voice agent: full-screen animated orb (WebGL shader driven by mic + output levels), live dual transcript, interrupt, mute, end; English + Bangla; `gpt-realtime-2.1` over WebRTC with an ephemeral token minted by `server/` from the Azure API key (browser never sees the key)
- [ ] Fallback: push-to-talk via `gpt-4o-transcribe` → chat → Azure Speech TTS (bn-BD voice)
- [ ] Chatbot leads land in Admin → Leads with transcript
- **Exit check:** live voice call answers "What is the minimum investment and when can I sell?" correctly from the knowledge pack; admin AI drafts a monthly report from platform data.

### IMG — Image generation · ~0.5 day (parallel)
- [x] Generated people/lifestyle/abstract set into `assets/generated/` (building imagery comes from B1 instead); 31 generations; child scenes recomposed without a minor (Azure safety filter)
- [x] Reviewed each; 2 recomposed
- [x] Export AVIF/WebP at 640/1280/1920/3840 widths (`scripts/img/export.mjs`)
- **Exit check:** image manifest `assets/generated/manifest.json` lists file, prompt, size, approved flag.

### B1 — Photoreal 3D model: full realism rebuild + cinematic render set · Track B (Fable) · task file `tasks/fable/B1.md`
Not a fix list: the whole model is taken to the most realistic result the browser can deliver, and it becomes the source of every building image and live scene in the landing site.
- [ ] Audit: before-screenshots of every preset and interior; written list of every stylised element and design difference
- [ ] Lighting and atmosphere: ACES filmic, physical exposure per mode (hazy day, golden, night with interior glow), HDR sky, fadeable lake mist, soft cascaded shadows, SSAO/N8AO, light bloom, water/pool/floor reflections, DOF for stills
- [ ] Materials and detail: true glass (tint, reflection, transmission, interior depth), real concrete/limestone/aluminium/bronze, real-scale textures everywhere, railings, mullions, signage, fixtures, loungers, planters, retail displays, rooftop planting, Purbachal context and horizon
- [ ] Trees: textured leaf-card instanced CC0 trees of the reference species, wind, LOD, impostors
- [ ] People and traffic: public-safe animated Bangladeshi-dressed people (walking, sitting, exercising, dining, poolside); Renderpeople only behind `?private=1`; smooth vehicle paths
- [ ] Exact design: every item in `USER-REQUESTS.md` and the independent review closed or listed as unsettled by source
- [ ] Interiors: eased spline fly-in/out, guided tours, hotspots; gym, restaurant, coffee shop, lobby, pools, guest room animated
- [ ] **Cinematic shot list** in `renders/cinematic/` with `manifest.json`: hero night/day/mobile, mist ×3, push-in ×4, 8 interior heroes, 2 panoramas, morning/afternoon/evening, aerial, 5 detail stills, night finale, 5 strip slices, build-progress placeholders
- [ ] **Scroll-ready live scenes** `?scene=hero|approach|mist|daycycle` scrubbed by `postMessage` progress, documented in `docs/viewer-api.md`
- [ ] Smooth everywhere: adaptive quality (hold 50 fps), KTX2 + meshopt, lazy interiors, WebGL fallback; Chromium, WebKit, Firefox tested
- **Exit check:** build passes; full `renders/cinematic/` set; `docs/viewer-api.md`; `tasks/fable/B1-report.md`. Testing by the user.

### B2 — 3D routes, VR button, build progress · Track B (Fable) · task file `tasks/fable/B2.md`
- [ ] Per-property-type routes (`?unit=suite|retail|apartment|gym|restaurant|pool`) embeddable by `app/` listing pages
- [ ] **VR View** button (WebXR detection; disabled "coming soon" state)
- [ ] Construction-progress mode: excavation → basements → podium slabs → tower floors → façade → landscape, driven by `?progress=0–100` and a postMessage API from `app/`
- **Exit check:** build passes; `docs/viewer-api.md` updated; `tasks/fable/B2-report.md`. Testing by the user.

### B3 — Landing site · Track B (Fable) · task file `tasks/fable/B3.md` · style reference `reference/video/` · imagery source: B1 `renders/cinematic/` + live `?scene=` modes
Scroll story in the video's language, Bangladesh context. Every building exterior and interior on the page comes from the B1 model (stills or embedded live scenes); generated images are used only for people and lifestyle:
- [ ] 1 Hero: "LAKESIDE PAVILION" wordmark over night render, nav pills, "Start investing", "Talk to our AI"
- [ ] 2 "Create the future with us" (mist transition)
- [ ] 3 "Invest small, own a part of something big" + projection calculator
- [ ] 4 "You invest. We manage the rest."
- [ ] 5 "Trusted builder" + approvals (real ones only, §7)
- [ ] 6 "Come inside" curved image wall → 3D
- [ ] 7 Construction progress timeline
- [ ] 8 "Invest for your child" (nominee/family plan)
- [ ] 9 Withdrawal flexibility (maturity + early-exit, plain language)
- [ ] 10 AI guide: voice orb teaser → full-screen call
- [ ] 11 Tracking & visibility (dashboard preview)
- [ ] 12 Paperwork done properly (BD steps)
- [ ] 13 Location: topographic Purbachal map + travel times
- [ ] 14 Leaderboard teaser, community, FAQ, lead form, contact, footer
- [ ] Lenis + GSAP ScrollTrigger, WebGL image transitions, responsive AVIF/WebP, readable without JS
- **Exit check:** build passes; `site/MOTION-SPEC.md`; `tasks/fable/B3-report.md`. Testing by the user.

### P5 — Integration · Track A + B · ~0.5 day
- [ ] One nav across site ↔ portal ↔ admin ↔ 3D; shared tokens; lead and voice events wired from the landing into the portal and admin
- [ ] Review Fable's reports; fix rounds as `tasks/fable/B*-fix-N.md`
- [ ] Hand-over notes: how to run everything, what to test where (`README.md` "Testing guide for the client")
- **Exit check:** every surface opens from `npm run dev:all`; hand-over notes written. **All testing (browsers, devices, flows, performance, accessibility) is done by the user.**

### P6 — Presentation · Track A · **last, after P5**
The 2026-10-18 draft (`presentation/index.html`) was rejected on design. Keep its content as a source only. Rebuild after everything else ships, with real screenshots and renders from the finished product, and a fresh design direction agreed with the user before building.
- [x] Fold research (§8) into page 2
- [~] `presentation/index.html` (draft written, awaiting user review) — six pages (§9), keyboard + scroll navigation, print-to-PDF friendly
- [x] All ten brand themes on page 1; funnel, lead tracking, affiliate, retention and roadmap on page 6 (verified 2026-10-18 in browser)

---

## 5. Parallel checklist (Opus ↔ Fable)

| # | Opus (Track A) | Fable 5.1 (Track B) |
|---|---|---|
| 1 | [ ] Scaffold + proxy | [ ] Read docs, review, pptx media |
| 2 | [ ] Tokens + components | [ ] Photoreal lighting, sky, mist, materials |
| 3 | [ ] Data layer + event engine | [ ] Trees, people, traffic, detail geometry |
| 4 | [ ] Registration + KYC | [ ] Exact design pass + interiors animated |
| 5 | [ ] Dashboard + listing pages | [ ] Cinematic shot list + live scroll scenes |
| 6 | [ ] Trade desk + cart + payments | [ ] Cross-browser performance |
| 7 | [ ] Holdings, maturity, permanent purchase, paperwork | [ ] Unit 3D routes + VR button |
| 8 | [ ] Reports, notifications, affiliate | [ ] Construction-progress animation |
| 9 | [ ] Community, notices, elections, leaderboard | [ ] Landing sections 1–7 |
| 10 | [ ] Admin portal (all modules) | [ ] Landing sections 8–14 |
| 11 | [ ] AI chat + voice orb | [ ] Landing polish from MOTION-SPEC |
| 12 | [ ] Integration, review Fable, hand-over notes | [ ] Fix rounds |

Fable task-file contract (`tasks/fable/B*.md`): goal; files it may change (`src/`, `site/`, `public/`, `scripts/`); files it must not touch (`app/`, `server/`, `PLAN.md`); acceptance checks; must write `tasks/fable/B*-report.md` (changes, screenshots, remaining issues). Run: `scripts/fable-run.sh tasks/fable/B1.md`.

---

## 6. Image generation prompts (neoimg, GPT Image 2)

Command: `neoimg "<prompt>" -k 4k -r 16:9 -q high -o assets/generated/<name>.png` (portrait `-r 9:16`, cards `-k 2k -r 4:3`). People are **Bangladeshi** adults/families in Dhaka settings; no Indian context, bindi/sindoor styling, Indian signage or currency. All faces fictional.

Style suffix appended to every prompt:
> Photorealistic architectural photography, full-frame camera, natural colour grading, true-to-life materials, crisp detail, no text, no watermark, no logos, no lens distortion.

| # | File | Size | Prompt |
|---|---|---|---|
| 1 | hero-night | 4k 16:9 | Twin sculpted 16-storey hotel towers with softly curved façades and continuous layered balcony bands, joined by a planted sky bridge, rising from a five-level white-framed retail podium with warm glowing shopfronts, beside a calm lake in Purbachal, Dhaka, Bangladesh; blue-hour sky; interior lights reflecting in still water; landscaped crescent-shaped lakeside plaza with curved pale stone paths; rain trees, palms and krishnachura trees; eye-level wide shot from across the lake. |
| 2 | hero-dawn-mist | 4k 16:9 | The same twin-tower lakeside complex at sunrise, low mist drifting across the lake, soft gold light on the curved towers, a single wooden rowing boat in the foreground, quiet and cinematic. |
| 3 | aerial-site | 4k 16:9 | 60° aerial view of the complex: two central swimming pools separated by a walkway between the towers, planted rooftop beds at the curved tower ends, a 60 ft road along the top, curved drop-off drive, crescent lake plaza, surrounding Purbachal plots and lake channels, midday light. |
| 4 | lobby | 4k 16:9 | Double-height hotel lobby, limestone floors, bronze reception desk, warm indirect lighting, floor-to-ceiling glass facing the lake, indoor tropical plants, a Bangladeshi couple checking in with a uniformed staff member. |
| 5 | restaurant | 4k 16:9 | All-day dining hall at dusk, lake view through full-height glazing, timber and brass details, Bangladeshi families dining, a waiter serving, soft pendant lights. |
| 6 | coffee-shop | 2k 4:3 | Lobby-facing café with lakeside seating, young Bangladeshi professionals with laptops and cups of cha, morning light. |
| 7 | gym | 4k 16:9 | Top-podium fitness club, cardio row facing the lake, strength area, rubber flooring, glare-controlled glazing, two Bangladeshi members training, early evening. |
| 8 | podium-pool | 4k 16:9 | Resort pool deck between the twin towers, shaded loungers, lake beyond, golden hour, a Bangladeshi family relaxing poolside in modest swimwear and casual clothes. |
| 9 | guest-room | 4k 16:9 | 20 × 20 ft hotel guest room, king bed, work desk, lounge chair, lake-facing window, neutral palette with a jamdani-pattern cushion accent. |
| 10 | retail-podium | 4k 16:9 | Ground-level retail promenade with white frames and planted ledges, evening, Bangladeshi shoppers in salwar kameez, panjabi and smart casual. |
| 11 | investor-family | 2k 4:3 | Bangladeshi parents and their young daughter in a modern Dhaka apartment looking at a phone together, warm natural light, hopeful mood. |
| 12 | young-investor | 2k 9:16 | Young Bangladeshi woman in a bright Gulshan café checking an investment app on her phone, candid. |
| 13 | construction-site | 4k 16:9 | Active construction of a twin-tower podium in Dhaka, tower cranes, concrete cores rising, workers in hard hats and hi-vis, safety netting, clear day. |
| 14 | management-team | 2k 4:3 | Bangladeshi property-management team, men and women in business attire, in a bright meeting room reviewing plans on a large screen, candid. |
| 15 | topo-map | 4k 16:9 | Minimal dark topographic contour map of a lakeside urban district, thin gold contour lines on deep forest-green background, no labels. |
| 16 | ai-orb-backdrop | 4k 16:9 | Abstract deep-teal and gold soft light field, subtle volumetric glow, empty centre for an animated orb. |
| 17 | brochure-cover | 2k 9:16 | Night elevation of the twin towers centred, generous dark sky at top for a title. |
| 18 | avatar-01…12 | 1k 1:1 | Studio-lit head-and-shoulders portrait of a fictional Bangladeshi adult on a plain background (vary age, gender, attire) for leaderboard/community profiles. |

---

## 7. Content and compliance notes

- **"Govt approved"** only next to approvals the client actually holds (RAJUK plan approval no., BSEC registration, etc.). Until supplied, the badge reads "Approvals" and links to a documents page with placeholders.
- **"Invest small, get big return"** is shown as *projected appreciation* with a short risk note; no guaranteed-return wording.
- Live feed, leaderboard and community use generated names/faces until real data is connected; no real person's name or photo without consent.
- Renderpeople scans stay out of any publicly hosted build (licence).
- Public fractional real-estate offers in Bangladesh likely fall under BSEC rules; legal sign-off before launch.
- Rotate the Anthropic key after the project (it was pasted into chat).

---

## 7b. Landing page marketing plan (digital funnel)

**This section is presentation material (deck page 6) and admin reporting design. None of it is written on the landing page.** The landing page carries only invisible measurement hooks and its normal CTAs. The landing site is the top of a measurable funnel that ends in a verified first investment. Every stage has an event, an owner in the admin portal and a next-step nudge.

| Stage | What the visitor does | Landing element | Event / data captured | Admin follow-up |
|---|---|---|---|---|
| Awareness | Arrives from social, search, referral link, QR on print, WhatsApp share | Hero, "Create the future with us", towers emerging | `page_view` with UTM source/medium/campaign, referral code, device, language | Source dashboard in Leads CRM |
| Interest | Scrolls the story, uses the calculator, opens 3D / "Come inside" | Calculator, curved wall, day chapters, construction progress | `scroll_depth` 25/50/75/100, `calculator_used` (amount, years), `3d_opened`, `chapter_viewed` | Engagement score per visitor session |
| Consideration | Downloads brochure, reads paperwork steps, asks the AI | Downloads, paperwork stepper, FAQ, AI chat/voice | `brochure_download` (gated by name + phone), `faq_opened`, `ai_chat_started`, `voice_call_started`, transcript summary | Lead created with intent tags from the AI transcript |
| Lead | Submits the lead form, books a callback, taps WhatsApp | Lead form, callback slot picker, WhatsApp click-to-chat, phone | `lead_submitted` (interest: shares / whole unit, budget band, preferred time, language), `whatsapp_click`, `call_click` | Lead inbox, assignment, SLA timer, email + SMS acknowledgement |
| Sign-up | Starts registration from "Start investing" | Persistent CTA, end-of-section CTAs | `signup_started`, `kyc_step_n`, `kyc_submitted` | KYC queue; drop-off report per step |
| Activation | First verified payment | Portal | `first_investment` with property and amount band | Finance verification; affiliate bonus release |
| Advocacy | Shares referral link, joins community | Leaderboard teaser, affiliate CTA in portal | `referral_shared`, `invitee_signed_up` | Affiliate engine ledger |

Landing-page requirements that serve the funnel (added to `tasks/fable/B3.md`):
- UTM and referral-code capture on first visit, persisted (localStorage + cookie, 90 days) and attached to every lead, brochure download and sign-up hand-off.
- A single `track(event, props)` helper that pushes to `dataLayer` (GTM-ready) and mirrors to the local event store so the admin Leads CRM shows funnel numbers without a third-party tool.
- Lead magnets: gated brochure PDF, "Investor guide to Lakeside Pavilion" PDF, paperwork checklist PDF; each gate is name + phone (email optional), creates a lead and sends the file link by email/SMS log.
- Conversion surfaces: fixed "Start investing" CTA, WhatsApp click-to-chat button, callback booking, AI chat and voice, lead form at the end, exit-intent slide-in with the brochure (desktop only, once per session, dismissible, honours reduced motion).
- Trust surfaces: approvals block (real numbers only), builder track record, human-verification badge on payments, risk note on every projection, Bangla toggle.
- SEO and share: semantic headings, Open Graph and Twitter cards from the hero-night render, `Organization`, `RealEstateListing`, `FAQPage` schema, Bangla alternate language tag, sitemap, fast LCP from the hero image.
- Retargeting hooks: pixel placeholders for Meta, Google Ads and TikTok behind a consent banner that declines non-essential by default.
- Nurture (frontend shows the templates and logs): day 0 welcome with brochure, day 2 "how fractional investing works" video link, day 5 calculator reminder, day 10 callback offer, SMS only for significant updates. Templates live in Admin → Notifications.
- Channel plan the admin dashboard reports on: Facebook/Instagram (BD retail), YouTube explainer, LinkedIn (NRB and international), Google search (brand + "property investment Dhaka"), WhatsApp broadcast lists, print QR at the site hoarding and events, affiliate referrals.

---

## 8. Research findings

Research completed 2026-10-18. Items marked *unverified* must be confirmed before they appear on screen as fact. BD fee rates change with each budget, so every rate is an admin-editable setting, never hard-coded.

### 8.1 International benchmarks → what we adopt
| Platform | Pattern adopted |
|---|---|
| Fundrise (US) | Projected vs actual returns dashboard; investor letters → our news ticker + quarterly report. Older funds: 1 % early-exit fee within 5 yrs. |
| Arrived (US) | Property cards with "funded %" bar, ৳ share price, low minimum; 6-month minimum hold. |
| Stake (UAE) | Closest match: 12-month lock-in, then **twice-yearly exit windows** (~2 weeks), ~2.5 % exit fee → our buy-back windows. |
| PRYPCO Mint (UAE) | Title deeds tokenised with Dubai Land Dept; transparent fee breakdown (2 % entry, 1 % exit) → our order-preview fee table. |
| SmartCrowd (UAE) | Regulated, strong KYC flow, capital-growth breakdown per property. |
| RealT (US) | Very detailed property page with cost breakdown and inspection documents → our listing page. |
| Lofty (US) | Investor governance votes → our community polls/elections. |
| Bricks.co (FR) | Gamified small units, referral bonuses paid both ways → our affiliate engine. |
| BrickX (AU) | Prices tied to monthly independent valuations → our management price history with valuation notes. |
| Yieldstreet (US) | One summary card per offering (target, term, schedule). |

### 8.2 Plan changes from research
- **Two KYC levels** (BFIU e-KYC): *Simplified* (NID + selfie + EC database match) unlocks small purchases; *Regular* (TIN, source of funds, address, nominee, risk grade, PEP screening) required above a configurable threshold and for any permanent purchase.
- **Buy-back windows**: in addition to the §3.6 rules, management buys back in scheduled windows (default May and November, 14 days), plus hardship requests. Admin sets windows in Rule management.
- **Sell-back status timeline** and **fee breakdown before confirm**, both copied from Stake/PRYPCO.
- **Payment limits by method**: MFS for share purchases only (low per-transaction limits); RTGS/pay order for permanent purchases; cash above ৳10 lakh flagged for reporting.
- **Referral credit both ways** (inviter and invitee), paid only after the invitee's KYC approval and first verified payment.

### 8.3 Construction-progress milestones (weights are typical cost shares, *unverified*)
| # | Phase | Weight |
|---|---|---|
| 1 | Approvals, site setup, soil test | 3 % |
| 2 | Piling + pile caps | 10 % |
| 3 | Excavation, retaining walls, dewatering | 10 % |
| 4 | Basement structure B2, B1 | 10 % |
| 5 | Podium structure + transfer slab | 10 % |
| 6 | Tower A + B structure, floor by floor | 25 % |
| 7 | Building services rough-in, lifts | 10 % |
| 8 | Façade + envelope | 8 % |
| 9 | Interior finishes, hotel/retail fit-out | 9 % |
| 10 | External works, testing, occupancy certificate, handover | 5 % |

UI patterns: overall % ring, vertical milestone timeline, planned-vs-actual bars, monthly drone photo before/after slider, floor-by-floor tower fill, monthly engineer's PDF report, built-vs-planned colouring on the 3D model (B2).

### 8.4 Bangladesh purchase steps (refines §3.4)
Title check ≥ 25 years incl. *bia dalil* → khatian match CS/SA/RS/BS/City Jarip (name, dag, area) → seller's namjari + DCR → khajna receipts → non-encumbrance from Sub-Registry, no mortgage/court case/acquisition → RAJUK allotment/lease + approved plan; **Purbachal leased plots need RAJUK transfer permission** → registered *baina* → *saf-kabala* registration at Sub-Registry (NID, TIN, photos, biometrics) → fees via bank challan/pay order → collect deed, buyer's namjari. Buyer needs NID (passport for NRB), TIN, return-filing proof above a threshold (*unverified*: ৳10 lakh).

Default fee settings (editable): stamp duty 1.5 %, registration fee 1 %, local govt tax 2–3 % (TRW, 2022); seller's gain tax 6/4/3 % by area (FY2025-26 budget, Dhaka Tribune 2 Jun 2025); RAJUK-area flat registration tax 4 % (FY2023-24); apartment VAT *unverified*. Typical total ~10–12 % of the higher of deed value or mouza rate.

### 8.5 Regulation (for the client's lawyer, not UI claims)
- BSEC (Alternative Investment) Rules 2015 allow private placement funds via a registered fund manager, one possible structure.
- No BSEC crowdfunding rule could be confirmed; public fractional offers may count as securities offers under the Securities and Exchange Ordinance 1969 / BSEC Act 1993. Buy-back-only does not remove that risk.
- NRB investors: property flows use NRTA accounts (Bangladesh Bank FX guidelines ch. 14, *secondary source*); sending sale proceeds abroad needs a bank/legal opinion.
- BFIU: revised e-KYC guideline March 2026, deadline 31 Dec 2026; live NID check against the EC database; PEP screening; suspicious-transaction reports; cash > ৳10 lakh report; 5-year record keeping.

### 8.6 Payment methods
| Method | User provides | Use |
|---|---|---|
| bKash, Nagad, Rocket, Upay, tap | Wallet number, OTP, PIN | Share purchases (low limits) |
| SSLCommerz, aamarPay, ShurjoPay, PortWallet | Card / MFS / net banking | Share purchases, instalments |
| BEFTN | Bank, account, routing no.; upload proof with reference code | Next-day |
| NPSB | Internet/app banking | Instant |
| RTGS | Bank instruction, ৳1 lakh+ | Permanent purchases |
| Offline | Deposit slip photo, pay order/cheque no., office cash receipt | All, verified by staff |

### 8.7 Design references
- Voice orb: AmazingUI "Spheres AI Assistant" (dribbble.com/AmazingUI/collections/7632650), aslamcga "AI Animation" (dribbble.com/aslamcga/collections/7224303), 21st.dev "Voice Dictator" (MIT code), ElevenLabs UI Orb (*unverified URL*).
- Fintech dashboards: dribbble.com/darbygray, /abadul21, /YevheniiD, /extej/tags/trading, /Zenproptech.
- Cinematic real estate: dribbble.com/aziev, /sara-arhune; Framer templates "The Address Club", "Verrin", "Halden Homes"; Arvane (superdesign.dev).

Sources: fundrise.com/help/articles/360029627752 · help.arrived.com/en/articles/4537829 · khaleejtimes.com (Dubai tokenised properties guide) · fundingsouq.com/ae/en/reviews/get-stake-app · dhakatribune.com/bangladesh/382928 · dhakatribune.com/amp/bangladesh/312617 · tahmidurrahman.com/property-registration-fees-in-bangladesh · thedailystar.net (BSEC alternative investment rules) · bfiu.org.bd/pdf/circular/aml/mar302026bfiu29e.pdf · bfiu.org.bd/pdf/circular/aml/jan082020bfiu25.pdf · unb.com.bd (payment gateways) · thedailystar.net (aamarPay)

---

## 9. Six-page presentation (`presentation/index.html`)

1. Vision: Lakeside Pavilion, Purbachal; "Create the future with us"; promises (invest small, we manage the rest, invest for your child, withdrawal flexibility, AI guide, tracking, approvals, paperwork).
2. UI/UX research: international benchmarks and what we adopted; design references.
3. Platform features: investor, owner, admin modules.
4. Users and scale: personas (BD retail investor, NRB, international, permanent owner, management roles), capacity targets.
5. Technical advantage: AI analyst, realtime voice agent, 3D/VR, live data, security, human payment verification.
6. Growth engine: lead tracking, affiliate engine, digital marketing funnel, rollout roadmap.

---

## 10. Change log

| Date | Change |
|---|---|
| 2026-10-18 | Plan created; P0 access verified (Fable API + headless CLI, Azure deployments); launcher added. |
| 2026-10-18 | Research folded into §8 (benchmarks, two-level KYC, buy-back windows, milestones, BD steps/fees, payments, design refs). Presentation draft written. |
| 2026-10-18 | Fable hand-off written: `tasks/fable/README.md`, `COMMON.md`, `B1.md`, `B2.md`, `B3.md`. Video copied to `reference/video/` with 34 frames and a frame-by-frame design guide (`reference/video/README.md`). Root `.env` created (git-ignored). |
| 2026-10-18 | User: plan only, no code until the user gives the go-ahead. Implementation (P0 scaffold onward, all Fable runs) on hold. |
| 2026-10-19 | User decisions: AI removed from investor/owner portal (chat stays in admin console; voice guide on the landing only); landing voice calls capped at 2 minutes with countdown + wrap-up notice, basic information only (server policy); expected volume 50 callers/day; Voice Live off, realtime voice marin restored; transcript Bangla lock + prompt bias; portal images = approved photographs; demo entry `?as=`; centred footer CTA; compact AI launcher. Gemini 3.8 Live cost reference: ≈$0.016/call-minute → ≈$50/month at 3,000 min. |
| 2026-10-19 | Integration (P5) done. **Azure Voice Live live** (`/api/voice/ws` proxy, bn-BD-Nabanita / Ava HD voices, auto voice switch, barge-in, ~1 s latency; `/api/tts`). Task-completion flow (confirm/link cards, closing question, 3 s auto-end) in app chat + voice. Server policy: personalised next-step suggestions instead of generic 'anything else'. Portal images replaced with approved photographs (schema v4). Demo entry `?as=investor|owner|admin`. Landing fix-2 done with the four Omni clips. |
| 2026-10-19 | Admin B done → P3 complete. Reconciliation pass done. Main session generated the full approved building photograph set (33 images in `assets/generated/landing/`), four Omni 1.1 Flash clips made in Google Flow from GPT first-frames and saved to `site/public/video/` (hero-night, mist, pool-dusk, lobby; 48 of 50 credits). Server gained a goal-driven conversation policy (short replies, lead capture, CTA every turn) for chat and voice; auto language detection. Landing fix-2 launched. User findings logged: footer wordmark overlap, sci-fi-looking images (replaced by approved set), robotic Bangla voice (options given). |
| 2026-10-19 | B2 done (`tasks/fable/B2-report.md`: unit routes, embed bar, postMessage API with origin allow-list, VR button disabled by design, construction-progress mode with play-build). Admin A done. Reconciliation pass closed 15 gaps (schema v2). Video: four GPT Image 2 first-frames generated and uploaded to Google Flow by the user; Omni 1.1 Flash image-to-video clips in progress (12 credits each, 50 available → 4 clips). |
| 2026-10-19 | User: landing voice/chat must work in any language (Bangla/English auto-detected); AI agent resumed to remove the pinned transcription language and instruct same-language replies. Landing voice overlay was a non-connecting placeholder → fix round 1 now includes a working vanilla-JS realtime client (ported from `app/src/ai/useRealtime.ts`). Main session reviewed all 21 landing sections and wrote a section-by-section guide in `tasks/fable/B3-fix-1.md`. Optional: hero/mist loop videos via Google Flow in the user's Chrome profile (Claude in Chrome) in a later fix-2 round. |
| 2026-10-19 | User rejected the landing page: **no 3D renders, screenshots or embeds on the landing; all building imagery generated with GPT Image 2** in the video's style with a fixed architecture block; cookie banner removed; design pass against frames. B3 stopped and relaunched as `tasks/fable/B3-fix-1.md`. |
| 2026-10-19 | P2 investor/owner portal complete (portal A, B, C). P4 AI complete. Admin A + B running. Reconciliation agent started on `tasks/track-a/GAPS.md`. Landing dev server opened in Edge (5174). |
| 2026-10-19 | B1 finished: `tasks/fable/B1-report.md`, `renders/cinematic/` (41 shots + manifest), `docs/viewer-api.md`, rebuilt viewer served on 127.0.0.1:4180 for user review in Edge. B2 launched on API. |
| 2026-10-19 | P0 and P1 complete (server verified; design system + gallery; data layer 5.5 MB seeded state, 18 action modules, engine). Demo ids aligned (u-rahim, u-nasrin, a-super); `initData()` boots in `main.tsx`. Running: portal A, B, C, AI subagents; B1 and B3 on the API (B3 placeholder-first). |
| 2026-10-19 | User: API Fable must use `frames-all/` (1494 frames) for exact easing and sequencing. B3 brief gained a frame-diff + contact-strip motion study method and a required transition list for `site/MOTION-SPEC.md`. |
| 2026-10-19 | User: landing photographs must match the video's cinematic style. B3 brief gained a landing image style suffix and a 14-shot landing list (`assets/generated/landing/`); the bright candid set stays portal-only; B1 renders to be graded to the same look on the page. |
| 2026-10-19 | IMG done (25 approved). Server proxy done and verified (realtime GA endpoint, transcribe, image, chat on Sonnet 5.5). B3 brief: image plan added, Fable may run `neoimg` itself for extra landing images (20-generation budget, no minors in photoreal prompts). |
| 2026-10-19 | **Build started.** Permissions approved (55 allow rules, runner on skip-permissions, up to 4 parallel subagents). B1 launched on API. Azure keys copied to `server/.env`. App scaffolded with shared contracts. Subagents: server proxy, design system + shells, data layer + engine, imagery (people/lifestyle only). Sonnet 4.5 unavailable on key → Sonnet 5.5. |
| 2026-10-19 | User: skip all testing, agents only build; P5 reduced to integration + hand-over notes; test requirements removed from B1–B3 briefs and COMMON.md. |
| 2026-10-19 | User: landing must match the video exactly (font, text treatment, colour, buttons, scroll, imagery). Added a Design lock section to `tasks/fable/B3.md` (Jost typeface, outlined pill buttons, gold rules, dark surfaces with bright imagery, motion spec); video README type notes corrected (no serif). User chose a **light version** of the video's system (off-white page, ink text, darker gold, dark interludes kept); Design lock updated. Dense frame sets extracted (`frames-10fps/`, `frames-all/`) so every animation can be timed and copied exactly; B3 must write `site/MOTION-SPEC.md` first. |
| 2026-10-18 | User rejected the presentation design; P6 moved to the end of the schedule, to be redone with real product screenshots. |
| 2026-10-18 | Added §7b landing page marketing plan (funnel stages, events, lead magnets, conversion and trust surfaces, SEO, retargeting hooks, nurture, channel plan); B3 brief gained a measurement-only section (no funnel wording on the page); presentation verified complete in browser. |
| 2026-10-18 | User: B1 is a **full photoreal rebuild of the whole 3D model**, not viewer fixes; its output (cinematic render set + scroll-driven live scenes) is the imagery source for the video-style landing. B1 brief rewritten, B3 made dependent on B1, status board and checklist updated. |
| 2026-10-18 | User: **no Azure deployment/hosting**; Azure is used only as an API provider through the existing resource keys. Replaced the Entra ID token flow with API-key auth in `server/`, added `/api/transcribe`, added the key-copy step to P0. Track A owner label corrected: this session runs Fable 5.1, so both tracks use the same model. |
