# Lakeside Pavilion viewer — embed, unit and scene API

The 3D viewer (`index.html`, built with `npm run build`) can be embedded by the landing site and by the investment platform. Everything below is driven by URL parameters and `window.postMessage`; no JavaScript from the viewer has to be imported.

Two embedding styles exist:

- **Unit views** (platform, B2): `/?unit=suite&embed=1`. Orbit/zoom stay enabled, a minimal control bar is shown (unit chip, Built/Progress toggle, VR View, fullscreen) plus the zoom/orbit buttons; branding, captions and the settings panel are hidden.
- **Live scenes** (landing site, B1): `/?scene=mist&embed=1`. Canvas only; the page scrubs the camera with `progress` messages.

## URL parameters

| Parameter | Values | Effect |
|---|---|---|
| `unit=` | `overview` · `suite` · `apartment` · `retail` · `restaurant` · `gym` · `pool` · `lobby` · `conference` | Starting view and focus for a property type (table below). Unknown values fall back to `overview`; aliases such as `guestroom`, `pools`, `shop`, `boardroom`, `flat` are accepted. |
| `embed=1` | | Embedded mode. With `unit=` (or no scene) the viewer keeps orbit/zoom and a minimal control bar; with `scene=` only the canvas remains. |
| `mode=` | `built` · `progress` (also, for older links, a lighting name) | Model state: finished building or the animated construction sequence. Default `built`. Lighting names are still accepted here for backwards compatibility; prefer `lighting=`. |
| `progress=` | `0`–`100` in `mode=progress`; `0`–`1` with `scene=` | Starting construction percentage, or the scroll progress of a live scene. |
| `lighting=` | `day` · `golden` · `blue` · `night` · `morning` · `afternoon` | Starting lighting. `blue` is the blue-hour / evening look; `night` is full night. Default `golden` (`day` when `mode=progress`). |
| `scene=` | `hero` · `approach` · `mist` · `daycycle` | Starts one of the scroll-ready live scenes (below). Orbit/zoom are disabled so page scrolling is never hijacked. Takes precedence over `unit=`. |
| `view=` | `hero` · `front` · `pool` · `bridge` · `plan` · `rear` · `plaza` · `shops` · `aerial` · `arrival` · `retail` · `poolDeck` · `skyGarden` · `rooftop` · `nightFinale` · `plazaDay` · `pano` · `mist` | Starting camera preset (interactive mode). |
| `time=` | `0`–`1` | Set the continuous day time directly (0 early morning, 0.28 hazy noon, 0.72 golden hour, 0.9 blue hour, 1 night). Preloads all skies. |
| `mist=` | `0`–`1` | Starting lake-mist density. |
| `quality=` | `ultra` | Start at the top quality tier (default starts one tier down and adapts). |
| `private=1` | | Use the Renderpeople scans for people (local, licensed builds only). Public builds use the procedural, licence-clean animated people. |
| `parentOrigin=` | comma-separated origins | Allow-list for inbound `postMessage` events and the target of outbound ones. **When omitted only a same-origin parent is accepted**; messages from other origins are ignored (one console warning). Pass the embedding page's `location.origin`. |

Examples: `/?unit=apartment&embed=1&parentOrigin=http://127.0.0.1:5173` · `/?mode=progress&progress=55` · `/?scene=mist&embed=1&parentOrigin=https://lakesidepavilion.example`

## Unit views (`?unit=`)

| Unit | What opens | Notes |
|---|---|---|
| `overview` | Lakefront hero view of the whole complex | Default. |
| `suite` | Hotel guest room in Tower B (fly-in, guided tour, hotspots) | The B1 guest-room study. |
| `apartment` | Serviced apartment in Tower A | New concept interior: the guest-room module extended by an open living bay with kitchenette and dining for two. Not a measured plan. |
| `retail` | Ground-floor podium shopfront | White-framed retail front on the lake plaza. |
| `restaurant` | First-floor lake-view restaurant | |
| `gym` | Top-podium-floor gym | |
| `pool` | Podium-roof pool deck tour (two pools, middle walkway) | Exterior tour, not a room. |
| `lobby` | Ground-floor hotel lobby | |
| `conference` | First-floor conference suite | Flexible event suite per presentation slide 7 (divisible boardroom, AV wall, pre-function). |

Each interior flies to its floor along a spline, swaps to the furnished room behind a short fade, then runs a pausable guided tour. Camera-side walls cut away automatically. Choosing an exterior preset or `setUnit('overview')` flies back out. Reduced-motion users jump straight to the view.

## Construction progress (`?mode=progress`)

The finished model is revealed in the order of PLAN §8.3 (weights are typical cost shares, not a programme):

| # | Phase | Weight | Range | What you see |
|---|---|---|---|---|
| 1 | Approvals & site setup | 3 % | 0–3 | Hoarding with branded panels, gate and sign, site cabins, welfare units, stock, cleared earth platform |
| 2 | Piling & pile caps | 10 % | 3–13 | Piling rig moving across an 8 m grid; piles then caps |
| 3 | Excavation & retaining walls | 10 % | 13–23 | Pit deepens to the B2 level, diaphragm walls grow, excavators |
| 4 | Basements B2 & B1 | 10 % | 23–33 | B2 slab, columns, B1 slab, columns, perimeter walls |
| 5 | Podium slabs & transfer slab | 10 % | 33–43 | Transfer slab closes the pit, podium rises floor by floor, two tower cranes erected |
| 6 | Tower A & B structure | 25 % | 43–68 | Towers rise floor by floor under the cranes, workers on the top slab |
| 7 | Services rough-in & lifts | 10 % | 68–78 | Lift and service cores pulse gold, builder's hoists travel on both towers |
| 8 | Façade & balcony bands | 8 % | 78–86 | Glazing, mullions, bronze and balcony glass rise floor by floor; cranes dismantled after |
| 9 | Interiors & fit-out | 9 % | 86–95 | Lights come on floor by floor, pool finishes, signage |
| 10 | External works, landscape, pools, handover | 5 % | 95–100 | Hoarding and platform removed, landscape, pools, people |

Unbuilt parts are a faint ghost wireframe of the envelope; built parts are solid; the leading edge of the active phase carries a subtle gold band. A scrubber with phase labels and a **Play build** button (about 30 s for 0 → 100 %) sits above the footer (bottom-centre in embed mode). Under `prefers-reduced-motion` the build jumps to the target state and plant does not animate. Ambient occlusion is suspended while this mode is active (its pre-pass ignores clipping). Opening an interior unit returns the model to the built state.

## VR View button

Visible in every unit view (top-right, next to fullscreen). The viewer detects WebXR with `navigator.xr?.isSessionSupported('immersive-vr')` and exposes the result as `data-xr="checking|supported|unsupported"` on the button and in the `ready` / `state` messages. For now the button is always disabled (`aria-disabled="true"`, tooltip "VR view coming soon"); clicking it posts `vrRequested` to the parent and shows a toast. Enabling a real session later is a small change in `src/vr.js`: set `VR_ENABLED = true`; `enter()` already requests the session, hands it to `renderer.xr`, and the render loop (`renderer.setAnimationLoop`) switches to a plain render while a session is active. The iframe must carry `allow="xr-spatial-tracking; fullscreen"`.

## Live scenes (`?scene=`)

| Scene | What it does | Parent sends |
|---|---|---|
| `hero` | Blue-hour hero framing with a slow idle drift (gentle orbit, breathing dolly). `progress` adds a scroll-linked push-in of up to 16 %. | `progress` optional |
| `approach` | Golden-hour approach from far out on the lake to the plaza, scrubbed by `progress` along an eased spline. Four stills along this path are `push-in-01..04` in `renders/cinematic/`. | `progress` 0→1 |
| `mist` | Day light, lake-level framing. `progress` 0 = towers hidden in mist, 1 = clear, with a slow push-in. Matches `mist-01..03` stills. | `progress` 0→1 |
| `daycycle` | Plaza framing. `progress` scrubs the sun, sky, exposure, fog, interior glow and street lighting from early morning (0) through noon, golden hour and blue hour to night (1). Matches `day-morning / day-afternoon / day-evening`. | `progress` 0→1 |

Incoming progress is smoothed inside the viewer (critically damped, ~6 Hz) so fast scroll wheels do not jitter the camera.

## postMessage contract

All messages are plain objects with a string `type`. The viewer ignores anything it does not recognise. Inbound messages are accepted only from origins in `?parentOrigin=` (or the viewer's own origin when the parameter is omitted); outbound messages are posted to those same origins.

**Parent → viewer** (`iframe.contentWindow.postMessage(msg, viewerOrigin)`):

```js
// Unit views (B2)
{ type: 'setUnit', unit: 'apartment' }          // overview | suite | apartment | retail | restaurant | gym | pool | lobby | conference
{ type: 'setLighting', mode: 'blue' }           // day | golden | blue | night | morning | afternoon
{ type: 'setMode', mode: 'progress' }           // built | progress
{ type: 'setProgress', percent: 55 }            // 0–100; switches to progress mode if needed
{ type: 'playBuild' }                           // animate to 100 % (~30 s); { type: 'playBuild', value: false } pauses
{ type: 'setMist', value: 0.8 }                 // lake mist density 0–1
{ type: 'getState' }                            // viewer answers with { type: 'state', ... }
{ type: 'ping' }                                // viewer answers with { type: 'pong' }

// Live scenes (B1, with ?scene=). The scene itself is chosen by the URL; there is no
// setScene message — reload the iframe with a different ?scene= (or ?unit=) to switch.
{ type: 'progress', value: 0.42 }               // scrub the active scene (0–1)
{ type: 'lighting', mode: 'blue' }              // alias of setLighting
{ type: 'mist', value: 0.8 }
{ type: 'pause', value: true }                  // freeze/resume the scene update
```

**Viewer → parent**, every message carries `source: 'lakeside-viewer'`:

```js
{ source: 'lakeside-viewer', type: 'ready', unit: 'suite', mode: 'built', progress: 0, lighting: 'golden', view: 'guestroom', vr: { supported: false, enabled: false } }
{ source: 'lakeside-viewer', type: 'unitChanged', unit: 'gym' }          // after setUnit or when the user picks a space in the viewer
{ source: 'lakeside-viewer', type: 'modeChanged', mode: 'progress' }
{ source: 'lakeside-viewer', type: 'progress', percent: 55, phase: 'towers', phaseIndex: 5, playing: false }  // while the build animates or is scrubbed
{ source: 'lakeside-viewer', type: 'vrRequested', unit: 'suite', supported: false, enabled: false }           // VR View clicked
{ source: 'lakeside-viewer', type: 'state', unit, mode, progress, lighting, view, vr }                         // answer to getState
{ source: 'lakeside-viewer', type: 'pong' }

// Live scenes
{ source: 'lakeside-viewer', type: 'ready', scene: 'mist', progress: 0 }
{ source: 'lakeside-viewer', type: 'quality', tier: 2, fps: 48 }     // whenever the adaptive tier changes
{ source: 'lakeside-viewer', type: 'fallback', scene: 'mist', still: '/cinematic/mist.jpg', reason: 'frame-time' }
```

### Platform example (unit view)

```html
<iframe id="unit" src="http://127.0.0.1:4173/?unit=suite&embed=1&parentOrigin=http://127.0.0.1:5173"
        title="Hotel suite 3D" allow="xr-spatial-tracking; fullscreen; accelerometer; gyroscope"></iframe>
<script>
  const frame = document.getElementById('unit'), viewerOrigin = 'http://127.0.0.1:4173';
  addEventListener('message', e => {
    if (e.origin !== viewerOrigin || e.data?.source !== 'lakeside-viewer') return;
    if (e.data.type === 'ready') frame.contentWindow.postMessage({ type: 'setProgress', percent: 62 }, viewerOrigin);
    if (e.data.type === 'vrRequested') console.log('VR requested; headset supported:', e.data.supported);
  });
</script>
```

A complete interactive test page is in `renders/B2/embed-test.html` (serve it with `node scripts/serve.mjs --root renders/B2 --port 4190 --no-open` while the viewer runs on 4173, then open `http://127.0.0.1:4190/embed-test.html`).

### Fallback to stills

The adaptive-quality monitor steps rendering down (pixel ratio, ambient occlusion, bloom, shadow resolution, lake reflection resolution, far detail) when the frame time stays above 20 ms. If the lowest tier still cannot hold the frame time for about four seconds, the viewer:

1. shows the matching pre-rendered still from `/cinematic/<scene>.jpg` on top of the canvas (the build copies downsized copies of the cinematic renders into `public/cinematic/`), and
2. posts `{ type: 'fallback', … }` so the landing page can swap the iframe for its own `<img>`/`<picture>` from `renders/cinematic/`.

The parent should treat `fallback` as final for that page view.

### Minimal parent example

```html
<iframe id="mist" src="/viewer/?scene=mist&embed=1" title="Towers emerging from mist" loading="lazy" allow="fullscreen"></iframe>
<script>
  const frame = document.getElementById('mist');
  let ready = false;
  addEventListener('message', e => {
    if (e.data?.source !== 'lakeside-viewer') return;
    if (e.data.type === 'ready') ready = true;
    if (e.data.type === 'fallback') frame.replaceWith(Object.assign(new Image(), { src: '/renders/cinematic/mist-02.jpg', alt: frame.title }));
  });
  // Drive from scroll (0–1 across the section):
  addEventListener('scroll', () => {
    if (!ready) return;
    const r = frame.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    frame.contentWindow.postMessage({ type: 'progress', value: p }, '*');
  }, { passive: true });
</script>
```

Honour `prefers-reduced-motion`: the viewer itself disables wind, boats, water motion and auto-tours under that setting, and the parent should prefer the stills.

## In-page JavaScript API (same-origin only)

`window.__pavilion` is set once the scene is ready (`__pavilion.ready === true`). Useful members:

| Member | Purpose |
|---|---|
| `flyTo(view, immediate)` | Fly to a preset (names above). |
| `showInterior(name, immediate)` | `gym`, `restaurant`, `coffee`, `lobby`, `guestroom`, `apartment`, `conference`, `retail`, `pools` (pool-deck tour). |
| `setUnit(unit)`, `UNITS` | Open a property unit view (names above). |
| `setModelMode('built' \| 'progress')`, `setProgress(percent)`, `progress` | Construction progress mode; `progress.play()`, `progress.pause()`, `progress.set(pct)`, `progress.info()`, `PHASES`. |
| `vr` | VR button state (`vr.state.supported`), `vr.enter()` / `vr.exit()` once enabled. |
| `lightMode(mode)` | Change lighting (returns a Promise). |
| `setTime(t)`, `setMist(m)`, `preloadSkies()` | Continuous day time, mist, preload all HDR skies. |
| `setCamera([x,y,z], [tx,ty,tz], fov?)` | Place the camera exactly. |
| `scrubApproach(t)` | Place the camera on the approach spline. |
| `renderStill({ width, height, dof, lens })` | Render an off-screen still of any size (PNG `Blob`). `dof = { focus, aperture, maxblur }` enables depth of field; `lens` adds vignette / chromatic aberration / grain. Used by `scripts/render-cinematic.mjs`. |
| `capture4K()` | The "Save 4K image" button (3840 × 2160 PNG). |
| `getState()` | Current view, unit, model mode, progress, lighting, time, mist, quality tier and fps. |
| `quality.setManual(tier \| null)` | Pin a quality tier (0 ultra … 4 minimal) or return to automatic. |

## Quality tiers

| Tier | Pixel ratio (max) | AO | Bloom | Shadow map | Lake reflection | Lamps |
|---|---|---|---|---|---|---|
| 0 ultra | 2 | on | on | 4096 | 1024 | on |
| 1 high | 1.5 | on | on | 2048 | 768 | on |
| 2 medium | 1.25 | off | on | 2048 | 512 | on |
| 3 low | 1 | off | off | 1024 | 384 (every other frame) | off |
| 4 minimal | 0.75 | off | off | off | 256 | off → still fallback |

Tiers step down after ~1.2 s above 20 ms/frame and back up after ~6 s below 11.5 ms/frame.

## Browser notes

The viewer requires WebGL 2 (three.js r180 no longer supports WebGL 1). Without it the page shows a clear message with a still image instead of the model. Fullscreen uses the standard and WebKit-prefixed APIs; all pointer handling uses pointer events; custom shaders carry explicit precision qualifiers; textures use explicit colour spaces.
