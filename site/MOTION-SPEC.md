# Lakeside Pavilion landing — motion spec (measured from `reference/video/`)

Source: `reference/video/Video-23506.mp4`, 30 fps, 1494 frames (`frames-all/f0001`–`f1494`, frame n at (n−1)/30 s).
Method: `site/motion/diff.py` wrote the mean absolute luma difference between consecutive frames and the mean luma per frame to `site/motion/diff.csv`; peaks mark cuts and transition edges, plateaus mark holds. `site/motion/strips.py` built one contact strip per transition in `site/motion/strips/<id>.jpg` (frame numbers, times, diff and luma burned in; luma/diff curves in `site/motion/strips-log.txt`). Each strip was inspected frame by frame. The clip is a hand-held phone recording of a laptop, so the diff floor is ≈ 2–3 (camera shake); anything above ≈ 4 is on-screen motion.

Conventions used below:
- `s` = seconds = frames ÷ 30. Scroll-linked motion is expressed as the scroll distance of the pinned section (in viewport heights, `vh`) that the video covers in that time at the recorded scroll speed; time-based entrances keep their measured duration.
- Easing was read by sampling the motion at quarter points: **small first and last steps** → ease-in-out (`cubic-bezier(.45,0,.55,1)` ≈ `power2.inOut`); **large first step, tapering** → ease-out (`cubic-bezier(.2,.7,.2,1)`, the site's standard "out" curve; GSAP `expo.out` is close); **slow start, abrupt stop** → ease-in (`cubic-bezier(.6,0,1,1)`, `power2.in`).
- Reduced motion: every row degrades to a plain opacity fade of the same duration (no scale, translate, warp or WebGL).

## A. Global constants

| Token | Value | Source |
|---|---|---|
| `--ease-out` | `cubic-bezier(.2,.7,.2,1)` | card and caption entrances (T12, T15, T22) |
| `--ease-inout` | `cubic-bezier(.45,0,.55,1)` | pushes, splits, line draws |
| `--ease-in` | `cubic-bezier(.6,0,1,1)` | collapses (T17), fades to black (T10) |
| `--d-card` | 900 ms | card fade-up (24 px) — T12 bento and T22 stats |
| `--d-caption` | 600 ms | caption / statement fades (T3, T8, T19) |
| `--d-push` | 500 ms | horizontal chapter pushes (T7, T13) |
| `--d-split` | 1000 ms | strip splits (T16) |
| smooth scroll | Lenis `lerp 0.08`, `duration 1.4`, `wheelMultiplier 0.9` | matches the lag between scroll and image seen in T1/T5 |
| scrub smoothing | ScrollTrigger `scrub: 0.8` | hero zoom / wall / strips never snap |
| hover | 300 ms `--ease-out`, fill only, no lift | README "nothing bouncy" |

## B. Transition table

| id | Transition | Source frames (s) | Element | Property | From → To | Easing | Stagger | Driver |
|---|---|---|---|---|---|---|---|---|
| T1a | Hero idle | f0001–f0080 (0–2.67 s) | hero image | scale | 1.00 → 1.03 | linear | — | time, 20 s loop, also continues under scroll |
| T1b | Hero zoom | f0080–f0128 (2.67–4.27 s, 1.6 s) | hero image | scale | 1.03 → ≈1.9 (waterfall fills frame at f0124) | ease-in (slow first ⅓, fast last ⅓: diff 2.2 → 4.8 → 9.6 → 14) | — | scroll-linked, 150 vh pinned |
| T1c | Wordmark exit | f0080–f0104 (0.8 s) | wordmark + tagline block | opacity, translateY | 1 → 0, 0 → −8 % | ease-in | — | scroll-linked (first 40 % of hero scroll) |
| T1d | Tagline slide | f0084–f0112 (0.93 s) | tagline (large) | scale, translateX, opacity | 1 → 1.6, 0 → −12 vw, 0 → 1 → 0 | ease-in-out | — | scroll-linked, overlaps T1b |
| T2a | Mist in | f0112–f0133 (3.7–4.4 s, 0.7 s) | mist layer (white-grey, grain) | opacity | 0 → 1 (luma 39 → 55; steps 41,43,36*,41,46,49,52,54,55 — ease-out) | ease-out | — | scroll-linked, last 35 % of hero scroll |
| T2b | Spaced caption | f0128–f0142 (0.47 s) | eyebrow "FOLLOW THE WATER" (tracked 0.4 em, 11 px) | opacity | 0 → 0.7 | ease-out | — | time, on enter |
| T3 | Italic caption in | f0142–f0150 (0.27 s) | italic line "Step behind the falls." (Jost 300 italic, 44 px) | opacity, translateY | 0 → 1, +12 px → 0 | ease-out | — | time, 0.4 s after T2b |
| T3b | Caption hold / drift | f0150–f0190 (1.33 s) | caption | translateY | 0 → −6 px | linear | — | time |
| T4a | Mist out | f0190–f0199 (6.3–6.6 s, 0.3 s) | mist layer | opacity | 1 → 0 (luma 51,50,50,49,48,46,41,35,32: ease-in, abrupt stop) | ease-in | — | scroll-linked, 30 vh |
| T4b | Caption out | f0190–f0199 | italic caption | opacity | 1 → 0 | ease-in | with T4a | scroll-linked |
| T5 | Building emerges / push-in | f0199–f0229 (6.6–7.6 s, 1.0 s) | exterior (wide valley → building fills frame) | scale | 1.0 → ≈2.4 (building 10 % → 100 % of width) | ease-in (diff 1.6,2.0,2.4,2.8,3.6,5.8,5.6,6.2) | — | scroll-linked, 200 vh pinned; live `?scene=approach` scrubbed by the same progress |
| T6a | Push-in → interior wash | f0229–f0238 (0.3 s) | exterior → interior 1 | opacity cross-fade through a +25 % brightness wash | 0 → 1 | ease-in-out | — | scroll-linked, 25 vh |
| T6b | Interior caption | f0238–f0246 (0.27 s) | caption "Stone. Fire. Glass to the sky." bottom-left | opacity, translateY | 0 → 1, +10 px → 0 | ease-out | — | time, on enter |
| T6c | Interior drift | f0238–f0286 (1.6 s) | interior image | scale | 1.0 → 1.06 | linear | — | scroll-linked |
| T6d | Chapter cut | f0287 (1 frame) | interior 1 → interior 2 | hard cut (no fade) | — | — | — | scroll (snap) — reproduced as a 1-frame swap at 50 % of chapter scroll |
| T6e | Interior 2 caption | f0293–f0300 (0.23 s) | italic "Wake to the sound of water." | opacity | 0 → 1 | ease-out | — | time |
| T7 | Interior → night push | f0318–f0332 (10.57–11.03 s, 0.47 s) | interior 2 out / night exterior in | translateX | out: 0 → −100 vw; in: +100 vw → 0 (both move together, no gap) | ease-in-out (diff 4.3,5.1,4.4,4.7,3.6,3.4,4.4,3.6) | — | scroll-linked, 50 vh |
| T7b | Night mood settle | f0326–f0346 (0.67 s) | night exterior | brightness / scale | 1.15 → 1.0, 1.04 → 1.0 (luma 31 → 15) | ease-out | — | scroll-linked |
| T8a | Wall rises | f0386–f0394 (12.83–13.1 s, 0.27 s) + settle to f0400 (0.2 s) | curved image wall | translateY, scale, opacity | +18 vh → 0, 0.92 → 1, 0 → 1 | ease-out (big first step: luma 17,18,19,21,23,25,26,27) | — | scroll-linked, 40 vh |
| T8b | "Come inside" title | f0394–f0406 | centred title (Jost 300, 56 px) | opacity | 0 → 1 | ease-out | — | with T8a |
| T8c | Title zoom-out | f0406–f0414 (0.27 s) | title | scale, opacity | 1 → 1.5, 1 → 0 | ease-in | — | scroll-linked, 20 vh |
| T8d | First caption card | f0414–f0420 (0.2 s) | glass card (eyebrow, title, body, index) | opacity, translateY | 0 → 1, +16 px → 0 | ease-out | eyebrow → title → body → index, 60 ms | time, when T8c ends |
| T9a | Curved wall scroll | f0420–f0515 (13.97–17.13 s, 3.2 s) | WebGL cylinder of 3 rows × n tiles | rotation / UV offset | tiles move 1 tile-width per ≈ 0.75 s; curvature: tile at ±45 % x is scaled ≈ 0.82 and sheared toward centre (radius ≈ 1.6 × viewport width) | linear with scroll | rows offset: top row +0, middle −20 %, bottom +10 % of travel (parallax) | scroll-linked, 400 vh pinned, `scrub 0.8` |
| T9b | Caption card swap | f0450–f0460, f0485–f0490 (0.33 s / 0.17 s) | glass card | opacity, translateY | out: 1 → 0, 0 → −10 px; in: 0 → 1, +10 px → 0 | ease-in-out | out and in overlap 50 % | scroll-linked, one card per 130 vh |
| T10a | Wall flattens | f0515–f0525 (0.33 s) | wall | scale, curvature | 1 → 0.55, curved → flat; tiles shrink into a small centred grid | ease-in-out | — | scroll-linked, 30 vh |
| T10b | Tiles → lights ("Sleep") | f0525–f0537 (0.4 s) | tiles | blur, opacity, brightness | 0 → 24 px, 1 → 0.6, luma 28 → 14 | ease-in | — | scroll-linked, 30 vh |
| T10c | "Sleep." title | f0522–f0530 | centred italic title + eyebrow | opacity | 0 → 1 | ease-out | — | time |
| T10d | Lights drift | f0537–f0552 (0.5 s, loops) | 18 soft lights (blurred ellipses, 4 % opacity gold) | translate | ±12 px wander, 6 s period | sine | each light phase-offset | time |
| T10e | Sleep out | f0549–f0558 (0.3 s) | title + lights | opacity | 1 → 0 | ease-in | — | scroll-linked |
| T11a | Gold line appears | f0558–f0561 (0.1 s) | horizontal 1 px gold line, centred | opacity, scaleX | 0 → 1, 0.15 → 0.15 | linear | — | scroll-linked |
| T11b | Line widens | f0561–f0576 (0.5 s) | gold line | scaleX | 0.15 → 1.0 (luma 15,16,16,17,17,18: ease-in-out) | ease-in-out | — | scroll-linked, 30 vh |
| T11c | Pano reveal | f0576–f0586 (0.33 s) | panoramic strip (5760 × 1620) | clip-path inset top/bottom | 50 %/50 % → 0/0 (f0578 ≈ 10 %, f0580 ≈ 40 %, f0582 ≈ 90 %: ease-out) | ease-out | eyebrow "02 A DAY AT LAKESIDE" fades in 0.2 s after | scroll-linked, 30 vh |
| T11d | Pano pan | f0586–f0600 (0.47 s +) | pano image | translateX | 0 → −6 % | linear | — | scroll-linked |
| T11e | Pano → bento morph | f0598–f0608 (0.33 s) | pano strip | scale, translateX, border-radius | 1 → 0.42, 0 → −28 vw, 0 → 12 px (strip becomes the large bento tile) | ease-in-out | — | scroll-linked, 30 vh |
| T12a | Bento tiles enter | f0608–f0650 (1.4 s) | large tile → small tile 1 → small tile 2 → dark text card → caption pill | opacity, translateY | 0 → 1, +24 px → 0; small tiles also translateX +16 px → 0 | `--ease-out`, 900 ms each | 150 ms | time, on enter |
| T12b | Text card text | f0640–f0650 | eyebrow "I — MORNING", statement, pills | opacity, translateY | 0 → 1, +12 px → 0 | ease-out, 600 ms | 80 ms | time |
| T13 | Bento chapter push | f0690–f0700 and f0726–f0738 (0.33–0.4 s) | whole bento grid | translateX | out: 0 → −100 vw, in: +100 vw → 0; incoming tiles then re-run T12a (shortened to 500 ms, stagger 100 ms) | ease-in-out | — | scroll-linked, 60 vh per chapter |
| T14a | Bento → card row | f0778–f0798 (0.67 s) | bento out, "Six rooms" row in | out: scale 1 → 0.9, opacity → 0, blur 0 → 8 px; in: row scale 0.6 → 1, blur 10 → 0 px, opacity 0 → 1 (cards radiate from centre) | ease-out | cards from centre outward, 40 ms | scroll-linked, 60 vh |
| T14b | Row title | f0798–f0807 (0.3 s) | "Six rooms, one ridge." (Jost 300, 48 px) | opacity, translateY | 0 → 1, +10 px → 0 | ease-out | — | time |
| T15a | Row → stacked card | f0816–f0825 (0.3 s) | first card scales to hero card; row fades | card: scale 1 → 2.6 (to 44 vw × 60 vh), others opacity → 0 + blur 6 px | ease-in-out | — | scroll-linked, 40 vh |
| T15b | Chapter menu + CTA | f0822–f0831 (0.3 s) | right-side menu (6 items, eyebrow "THE SPACES"), "ARRANGE A VIEWING" pill | opacity, translateX | 0 → 1, +12 px → 0 | ease-out | items 40 ms | time; menu stays fixed from here to the footer |
| T15c | Stacked card advance | f0843, f0860, f0876, f0888, f0900 (every ≈ 0.5 s) | next image card enters over the previous; dark text card content swaps | image: translateX +40 px → 0, opacity 0 → 1 (0.3 s); previous: scale 1 → 0.97, brightness 1 → 0.7; text: opacity 1 → 0 → 1 with translateY −8/+8 px (0.25 s) | ease-out | menu active item changes with the image (0.2 s colour fade) | scroll-linked, snapped: one card per 50 vh, `snap: 1/(n−1)` |
| T16a | Stack → statement | f0923–f0935 (0.4 s) | stacked card zooms/fades; one-line statement "Rooms are where you stay. Moments are what you keep." | card: scale 1 → 1.1, opacity → 0; statement opacity 0 → 1 → (held 6 frames) → 0 | ease-in-out | — | scroll-linked, 30 vh |
| T16b | Horizontal strip split (Arrive) | f0935–f0951 (0.53 s) | 6 horizontal strips (each 16.7 vh) of one image | translateX | odd strips −28 vw → 0, even strips +28 vw → 0; opacity 0 → 1 | ease-out (diff 5.7,3.8,3.8,3.0,1.8 — biggest step first) | 40 ms top → bottom | scroll-linked, 50 vh |
| T16c | Arrive title + side menu | f0943–f0955 | "Arrive" bottom-left (Jost 300, 64 px), body line, menu "01 Arrive 02 Gather 03 Rest" top-right | opacity, translateY | 0 → 1, +12 px → 0 | ease-out, 500 ms | — | time |
| T16d | Strip drift | f0951–f0983 (1.07 s) | strips | translateX | odd 0 → −4 vw, even 0 → +4 vw | linear | — | scroll-linked (parallax) |
| T16e | Arrive → Gather | f0983–f1031 (1.6 s; main move f1001–f1031 = 1.0 s) | strips + title | strips: alternate translateX by ±24 vw (odd left, even right), image swaps by cross-fade mid-move; title "Arrive" out (opacity → 0, y −10 px, 0.3 s) then "Gather" in (0.3 s) | ease-in-out (diff 3.7,4.3,5.0,6.7,7.2,8.4,9.0,7.1,5.4,4.4 — symmetric) | strips 40 ms | scroll-linked, 100 vh |
| T16f | Gather → Rest | f1040–f1064 (0.8 s) | as T16e, smaller amplitude ±14 vw | | ease-in-out | | scroll-linked, 60 vh |
| T17a | Strips collapse to line | f1066–f1072 (35.5–35.7 s, 0.2 s) | all strips | scaleX, blur, opacity | 1 → 0 (toward x = 62 vw), 0 → 10 px, 1 → 0; luma 33 → 9 | ease-in (abrupt) | — | scroll-linked, 20 vh |
| T17b | Vertical gold line | f1072–f1080 (0.27 s) | 1 px gold vertical line at x ≈ 62 vw | scaleY (origin top) | 1 → 0.05 (line draws upward to a point) | ease-in-out | — | scroll-linked, 20 vh |
| T17c | Pin dot + label | f1080–f1096 (0.53 s) | gold dot (6 px, 0 → 1 scale) with soft halo; small label under it (eyebrow 10 px) | scale, opacity | dot 0 → 1 (0.2 s), halo pulse 1 → 1.8 (1.2 s loop), label opacity 0 → 1 (0.3 s) | ease-out | label 150 ms after dot | time |
| T18a | Vertical slit reveal (map) | f1112–f1124 (0.4 s) | topographic image | clip-path inset left/right | 50 %/50 % → 0/0 (f1115 slit, f1118 ≈ 15 %, f1121 ≈ 45 %, f1124 100 %: ease-in-out) | ease-in-out | — | scroll-linked, 40 vh |
| T18b | Gold ridge line draw | f1118–f1142 (0.8 s) | SVG path along the ridge (contour), 1 px gold | stroke-dashoffset | 1 → 0 (left → right) | ease-in-out | starts 0.2 s into T18a | scroll-linked, 60 vh |
| T18c | Statement lines | f1124–f1136 (0.4 s) | "Some places / are earned / by the climb." centred, 3 lines | opacity, translateY | 0 → 1, +10 px → 0 | ease-out, 300 ms each | 100 ms per line | time, after T18a |
| T18d | Map drift | f1136–f1157 (0.7 s) | map image | scale | 1.0 → 1.06 | linear | — | scroll-linked |
| T19a | Map → vertical strips | f1157–f1169 (0.4 s) | map out; 3 vertical columns (33.3 vw) in | map: opacity 1 → 0; columns: translateY (col 1 +10 vh, col 2 −10 vh, col 3 +10 vh) → 0, opacity 0 → 1 | ease-out | columns 60 ms | scroll-linked, 40 vh |
| T19b | Letter reveal | f1174–f1188 (0.47 s) | italic caption "Built into the mountain." | per-letter opacity | 0 → 1 in shuffled order (≈ 23 letters, each 120 ms) | linear per letter | random order, 20 ms | time, on enter |
| T19c | Column parallax | f1169–f1210 (1.4 s) | columns | translateY | col 1 0 → −6 vh, col 2 0 → +4 vh, col 3 0 → −6 vh | linear | — | scroll-linked |
| T20a | Columns → statement | f1206–f1216 (0.33 s) | columns darken; 4 thin vertical gold lines (at the column edges) remain | columns: brightness 1 → 0.15, opacity → 0; gold lines opacity 0 → 1 | ease-in | — | scroll-linked, 30 vh |
| T20b | Statement | f1212–f1218 (0.2 s) hold f1218–f1226 (0.27 s) | "Drawn around a single view." centred (Jost 300, 40 px) | opacity | 0 → 1 (hold) → 0 (0.2 s) | ease-out / ease-in | — | scroll-linked, 40 vh |
| T20c | Lines → bento frames | f1226–f1230 (0.13 s) | the gold vertical lines gain horizontal bars = empty 1 px gold frames in the bento layout | opacity | 0 → 1 | linear | — | scroll-linked |
| T20d | Frames fill | f1228–f1236 (0.27 s) | images inside the frames | opacity, scale | 0 → 1, 1.04 → 1 | ease-out | 60 ms per tile, left → right | time |
| T21 | Stats bento horizontal scroll | f1236–f1340 (3.5 s) | pinned bento (3 chapters "House / The Land / Water", ≈ 300 vw wide) | translateX | 0 → −(width − 100 vw) | linear with scroll | stat cards run T22 as they enter (numeral counts up 0 → value over 900 ms) | scroll-linked, 300 vh pinned |
| T22 | Card fade-up (standard) | f1250–f1265, f1280–f1300 (0.5–0.7 s each) | any card / tile / stat | opacity, translateY | 0 → 1, +24 px → 0 | `--ease-out`, 900 ms | 120 ms siblings | time, IntersectionObserver at 20 % visible |
| T23a | Bento → night finale | f1340–f1348 (0.27 s) | bento opacity 1 → 0; night exterior opacity 0 → 1 | cross-fade | | ease-in-out | — | scroll-linked, 20 vh |
| T23b | Finale text rise | f1345–f1351 (0.2 s) | closing line, 2 lines, bottom-left (Jost 300, 72 px) | opacity, translateY | 0 → 1, +40 px → 0 | ease-out | 2nd line 80 ms | time |
| T23c | Finale zoom + text parallax | f1351–f1396 (1.5 s) | exterior image / text | image scale 1 → 1.35, translateY 0 → −4 %; text translateX 0 → −6 vw, translateY 0 → +10 vh (text moves slower than image, downward) | linear | — | scroll-linked, 150 vh pinned |
| T23d | Zoom into light (wash) | f1396–f1408 (0.4 s) | image + white-gold overlay (#F6EBD8) | image scale 1.35 → 1.8, blur 0 → 6 px; overlay opacity 0 → 0.9 (luma 31,35,45,57,64,76: ease-in) | ease-in | — | scroll-linked, 30 vh |
| T23e | Wash recedes to interior | f1408–f1416 (0.27 s) | overlay opacity 0.9 → 0; new image (interior glow) scale 1.3 → 1.15 | ease-out | — | scroll-linked, 20 vh |
| T23f | Interior pulls back | f1416–f1432 (0.53 s) | interior scale 1.15 → 1.0 | ease-out | — | scroll-linked |
| T23g | Interior → footer hero | f1432–f1440 (0.27 s) | cross-fade to the night hero | opacity | 0 → 1 | ease-in-out | — | scroll-linked, 20 vh |
| T24a | Wordmark letter reveal | f1436–f1456 (0.67 s) | giant wordmark across the image (Jost 300, 18 vw, tracked 0.12 em) | per-letter opacity, scale | 0 → 1, 1.08 → 1 | ease-out, 250 ms per letter | 70 ms left → right | time, on enter |
| T24b | Footer pills + copyright | f1460–f1472 (0.4 s) | nav pills bottom-left, legal bottom-right, address/phone top | opacity, translateY | 0 → 1, +12 px → 0 | ease-out, 500 ms | 60 ms | time |
| T24c | Settle | f1456–f1494 | footer hero | scale | 1.04 → 1.0 | ease-out, 1.2 s | — | time |

## C. Persistent interface (read from the frames)

| Element | Appears | Behaviour |
|---|---|---|
| Wordmark top-left (10 px tracked uppercase) + chapter index "01 INSIDE" | from T8a (f0394) | chapter label cross-fades (200 ms) when a chapter crosses 50 % of viewport |
| Outlined pill CTA top-right | from f0001 (hero), always | fixed; 300 ms fill on hover |
| Right-side vertical chapter menu | from T15b (f0822) to the footer | fixed; items 40 ms stagger in; active item gold with 2 px dash |
| Small centred reticle/cursor (video's custom cursor) | throughout | not reproduced (custom cursors are out of scope) |
| Nav pills bottom-left | footer hero only (f1460+) | T24b |

## D. Scroll budget (how the page is pinned)

| Section | Pinned height | Rows |
|---|---|---|
| Hero | 150 vh | T1, T2a |
| Mist statement | 130 vh | T2b–T4 |
| Towers emerge | 200 vh | T5–T6a |
| Interiors | 200 vh | T6b–T7 |
| Come inside wall | 400 vh | T8–T9 |
| Sleep | 90 vh | T10 |
| Pano + day bento | 60 + 3 × 60 vh | T11–T13 |
| Spaces row + stacked cards | 60 + 6 × 50 vh | T14–T15 |
| Arrive / Gather / Rest strips | 50 + 100 + 60 + 40 vh | T16–T17 |
| Map | 160 vh | T18 |
| Vertical strips + statement | 150 vh | T19–T20 |
| Stats bento | 300 vh | T21–T22 |
| Night finale | 220 vh | T23 |
| Footer hero | 100 vh | T24 |

Interactive and informational chapters that have no counterpart in the video (calculator, management, builder, construction, child, withdrawal, AI, tracking, paperwork, community, FAQ, lead form, contact) use only T22 (card fade-up) and the T12 stagger, on pale-sand or white surfaces, so the video's rhythm (bright chapter → dark interlude) is kept.
