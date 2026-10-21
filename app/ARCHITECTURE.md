# app/ — platform architecture and ownership map

Vite + React 19 + TypeScript + Tailwind v4 (`@tailwindcss/vite`). Router: react-router-dom v7. State: Zustand stores over a single persisted `PlatformState` (see `src/data/types.ts`, the shared contract). Persistence: IndexedDB (`idb`) + `BroadcastChannel` so a change in one tab (admin) shows in another (portal). Charts: recharts. Icons: lucide-react. Dates: dayjs.

Frontend only. The data layer behaves like a backend. Product copy never says "demo", "mock" or "sample".

## Folders and owners

| Path | Owner agent | Contents |
|---|---|---|
| `src/data/types.ts` | contract (edit only by agreement) | domain types |
| `src/data/` | data agent | `seed.ts` (deterministic generator), `store.ts` (Zustand root + slices), `persist.ts` (IndexedDB + BroadcastChannel), `engine.ts` (live event engine), `rules.ts` (maturity, penalty, affiliate maths), `selectors.ts`, `format.ts` (BDT/USD, dates, Bangla digits), `actions/*.ts` (all mutations: kyc, orders, payments, trading, paperwork, affiliate, community, admin) |
| `src/styles/` | design agent | `tokens.css` (CSS variables, light + dark), `fonts.css`, `base.css` |
| `src/components/ui/` | design agent | primitives: Button, Input, Select, Textarea, Checkbox, Switch, Tabs, Table (sortable, paginated), KpiTile, Sparkline, AreaChart, CandleChart, Stepper, FileUpload, DocumentViewer, Toast, Modal, Drawer, Badge, Avatar, Skeleton, EmptyState, ErrorState, Ticker, Countdown, ProgressRing, Tooltip |
| `src/components/layout/` | design agent | `PortalShell`, `AdminShell`, `AuthShell`, `SideNav`, `TopBar`, `PageHeader`, `CartDrawer` slot, `NotificationBell` slot |
| `src/i18n/` | design agent | `en.ts`, `bn.ts`, `useT()` hook, `<LangToggle/>`; all UI strings keyed |
| `src/router.tsx` | design agent (skeleton), feature agents (fill pages) | route table below with placeholder pages |
| `src/portal/` | portal agent(s) | investor + owner pages |
| `src/admin/` | admin agent(s) | admin pages |
| `src/ai/` | AI agent | `ChatWidget`, `VoiceOrb`, `useChat`, `useRealtime`, context packs |
| `src/lib/` | shared | `api.ts` (fetch helpers to `/api/*`), `id.ts`, `events.ts`, `session.ts` (router session = the single identity source; ids are seed ids `u-rahim` / `u-nasrin` / `a-super`), `config.ts` (`VIEWER_URL` from `VITE_VIEWER_URL`, default `http://127.0.0.1:4173`; `SITE_URL` from `VITE_SITE_URL`, default 5174; `viewerUrl(unit, { embed })`) |

Public assets: `app/public/` (logos, placeholder avatars, `renders/*.jpg` copied from `../renders/cinematic` and referenced by the seed as `/renders/<name>.jpg`; `src/portal/lib/images.ts` resolves them). Generated imagery: `../assets/generated/` served via Vite alias `@assets`.

## Data contract additions (reconciliation pass, 2026-10-19)

All additive; nothing renamed or removed. `SCHEMA_VERSION` is 2 (older IndexedDB snapshots reseed on boot).

Types (`src/data/types.ts`):
- `PlatformSettings.paymentChannels?: PaymentChannelSettings` (bKash / Nagad / Rocket / Upay payee `{ accountLabel, number, ussd, maxPerTxn }`, `bank` `{ accountName, accountNumber, bankName, branch, routingNumber, swift }` for BEFTN / NPSB / RTGS, `bankRails` notes, `payOrderPayee`, `etaHours` per `PaymentMethod`) and `PlatformSettings.office?: OfficeSettings` (`name, address, hours { days, open, close }, phone, whatsapp, email, mapsUrl`). Defaults in `DEFAULT_SETTINGS` (`rules.ts`); `admin.updateSettings` deep-merges both groups.
- `Unit` (`units?: Record<ID, Unit>` on `PlatformState`): `{ id, propertyId, label, tower?, level?, areaSqft, price, status: 'available' | 'booked' | 'sold', purchaseId?, view? }`. Seeded per property from `src/data/units.ts` (`UNIT_PLAN`, `deriveUnitsForProperty`, `deriveAllUnits`); booked / sold follow purchases; `syncUnitForPurchase(tx, purchase)` keeps them in step.
- `KycDocument.signedBy? / signedName? / documentId?` for e-signature records (kind `'other'`, note `'e-signature'`).
- `KycProfile.nominees?: Nominee[]` (preferred; `nominee` kept and mirrors `nominees[0]`) and `KycProfile.riskAnswers?: number[]`.
- `User.readNoticeIds?: ID[]`, `Lead.lang?: Lang`, `NotificationLog.reportId?: ID`.

Actions:
- `orders.holdingsCap(state, userId, property): CapInfo` (exported; UI no longer copies the cap maths).
- `purchases.bookUnit(userId, { propertyId, unitId?, unitLabel?, price?, ... })`: with `unitId` the label / price come from the unit and it is marked booked; `setPurchaseStatus` and paperwork step completion mark it sold / release it on cancel.
- `paperwork.signDocument({ purchaseId, stepId, typedName, documentId?, title?, userId? })`: typed e-signature (name must match the account); writes the signature record into `step.uploads`, a step note and an audit entry (`paperwork.sign`); a step `awaiting_buyer` moves to `awaiting_admin`.
- `kyc.saveKycStep` accepts `nominees` (shares must total 100) and `riskAnswers`; `validateKyc` reads `nominees[0] ?? nominee`.
- `leads.createLead({ lang })` stores the language; `community.markNoticeRead(userId, noticeId | noticeId[])`; `reports.generateReport` sets `reportId` on the `report_ready` notification logs (`notify(..., { reportId })`).

Selectors (`src/data/selectors.ts`, hooks alongside):
- `selectSettings(state)` / `useSettings()`: settings with `paymentChannels` and `office` defaults filled for older snapshots.
- `selectUnits(state, propertyId?)`, `selectUnit(state, id)` / `useUnits()`: inventory, derived from the plan when a snapshot has no `units`.
- `selectDocuments(state, userId): UserDocument[]` / `useDocuments()`: purchase step uploads (with e-sign state), required documents, allotment confirmations, owner deed / handover records, public property documents. `selectPendingActions(state, userId): PendingAction[]` / `usePendingActions()`: uploads, rejected re-uploads, instalments due within 14 days, signatures.
- `selectUnreadNotices(state, userId)`, `selectPortalCounts(state, userId)` / `usePortalCounts()` (cart, orders, payments, paperwork, notifications, notices) and `selectAdminCounts(state)` / `useAdminCounts()` (registrations, kyc, payments, trades, paperwork, leads, moderation). `src/router.tsx` feeds these into `PortalShell` / `AdminShell` `counts`.

Portal adapters: `src/portal/lib/dataAdapterB.ts` now delegates to the above (`paymentChannels(state)`, `office(state)`, `deriveUnits` -> `selectUnits`, `collectDocuments` / `pendingActions` -> selectors, `reportDeliveryLogs` by `reportId`); `PAYMENT_CHANNELS` / `OFFICE_HOURS` remain as `DEFAULT_SETTINGS`-derived fallbacks. The e-sign localStorage shim and the session id remapping are gone; `usePortalUser()` everywhere reads the router session id.

## Integration pass additions (P5, 2026-10-19)

- `User.acquisition?: { ref?, utm?, landedAt? }` and `UtmTags` (`source | medium | campaign | content | term | ref`). `/register` captures `?ref=&utm_*` into sessionStorage (`src/lib/acquisition.ts`) for the whole wizard; `auth.register({ acquisition })` links `referredBy` by the referral code (an unknown landing `ref` is kept but does not block registration, unlike a typed `referralCode`), stores the UTM on the user and on a lead with the same phone, and moves that lead to `registered`.
- `Notice.bodyBn?` (composer, editor and the portal notice board show it in Bangla). `Referral.clawedBackAt / clawbackReason / clawbackAmount` + `affiliate.clawbackReferral(actorId, referralId, reason)` (audit `affiliate.clawback`, inviter notified); `ReferralTree.clawedBack` is the reversed total.
- `PlatformState.importedLeads?: Record<'phone|createdAt', true>` + `leads.importLeads(items)`: landing leads fetched from the API server (`GET /api/leads`, see `server/README.md`) are imported once on boot (`main.tsx`) and every 60 s on `/admin/leads` (`src/lib/leadImport.ts`). `SCHEMA_VERSION` is 3.
- Session: `src/lib/session.ts` mirrors every router sign-in into the data session (`auth.signIn` / `auth.logout`), so `currentUser()`, `currentStaff()`, `useCurrentUser()` and the AI tools see the same actor. `STAFF_ACCOUNTS`, `signInAsStaff()` and `switchRole('admin', role)` pick the real seeded staff record for a role; the login page has a staff picker and the user menu a staff switcher.
- Seed: KYC documents and deposit-slip / pay-order payments point at placeholder images in `public/uploads/{kyc,slips}/*.svg` (admin viewers accept `data:` and `/uploads/` sources); `pricing.set` audit entries carry `before.sell`.
- Layout: `--fab-offset` (tokens.css, default 0) raises the AI launcher above a page's sticky bottom bar (`useFabOffset()` in `src/lib/fab.ts`; used by the listing page's mobile buy bar). On `/admin` below 900 px the launcher hides while a Drawer / Modal is open (`useOverlayOpen()` from `components/ui/overlay.ts`).
- Brand links: the portal top bar / side-nav brand and the AuthShell logo link to the landing (`SITE_URL`); `/login` shows "Back to site". Admin CMS preview and listing ViewerTab both use `viewerUrl()` from `src/lib/config.ts`.

## Routes

Portal (`/`):
- `/login`, `/register` (wizard: account → OTP → KYC steps → nominee → payout → risk → terms → submitted)
- `/` dashboard
- `/market`, `/market/:slug` (listing detail: gallery, 3D iframe, VR button disabled, progress, price history, docs, lead form, calculator)
- `/trade` (desk), `/cart`, `/orders`, `/orders/:id`
- `/payments`, `/payments/:id`
- `/holdings`
- `/buy-unit`, `/buy-unit/:id` (permanent purchase + paperwork tracker)
- `/paperwork`
- `/reports`
- `/affiliate`
- `/community`, `/community/notices`, `/community/elections`
- `/leaderboard`
- `/notifications`, `/settings`, `/settings/security`
- `/support`, `/support/guide`, `/contact`
- Owner role adds: `/owner`, `/owner/units/:id`, `/owner/service-charges`, `/owner/maintenance`, `/owner/documents`

Admin (`/admin`):
- `/admin` overview
- `/admin/registrations`, `/admin/kyc`, `/admin/kyc/:userId`
- `/admin/payments`, `/admin/payments/:id`
- `/admin/pricing`, `/admin/inventory`
- `/admin/trades`
- `/admin/rules` (share rules, versions), `/admin/rules/affiliate`
- `/admin/properties`, `/admin/properties/:id` (CMS, milestones, documents)
- `/admin/paperwork`, `/admin/paperwork/:purchaseId`
- `/admin/affiliate` (engine: rules, referrals, fraud flags, payouts)
- `/admin/news`, `/admin/notices`
- `/admin/community`, `/admin/elections`
- `/admin/leaderboard`
- `/admin/notifications` (templates, broadcast, log)
- `/admin/leads`, `/admin/leads/:id`
- `/admin/reports`
- `/admin/ai` (console)
- `/admin/staff`, `/admin/audit`, `/admin/settings`

## Conventions
- Pages are `export default function XPage()`; each handles loading, empty and error states with the shared components.
- All money through `format.money(amount, currency)`; all dates through `format.date()`; Bangla digits when `lang === 'bn'`.
- Every admin mutation calls `audit.log()` from `src/data/actions/admin.ts`.
- Mobile first: every page works at 390 px wide.
- Light and dark via `data-theme` on `<html>`; tokens in `src/styles/tokens.css`.
- Server calls only through `src/lib/api.ts`; endpoints `/api/chat`, `/api/realtime/token`, `/api/transcribe`, `/api/health` (proxied by Vite to `http://127.0.0.1:8787`).
