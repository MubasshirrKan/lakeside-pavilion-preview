# server/ — local proxy

The only process that holds API keys. Plain `node:http`, ESM, no framework. Listens on `http://127.0.0.1:8787`; the Vite dev servers (`app` 5173, `site` 5174, viewer 4173) proxy `/api/*` here, and CORS allows those six origins (`127.0.0.1` and `localhost`) directly.

Dependencies: `@anthropic-ai/sdk` (chat), `busboy` (multipart audio), `ws` (Voice Live proxy). Node 22+. Besides the AI proxies it keeps one small file store, `server/data/leads.json`, for leads captured on the landing (see `/api/leads`).

## Run

```sh
# once
cp server/.env.example server/.env && chmod 600 server/.env   # then fill in the five keys
npm --prefix server install

# from the repo root
npm run dev:server          # just the proxy
npm run dev:all             # proxy + app + site (if present) + 3D viewer, via scripts/dev-all.mjs
node scripts/dev-all.mjs server app   # any subset by name
```

Keys are read from `server/.env` by a built-in parser (real environment variables win over the file). Nothing from `.env` is logged or returned; request bodies are not logged either — only `METHOD path status ms`.

### Environment

| Variable | Default | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | required | |
| `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_KEY` | required | `aif-neogpt` (eastus2): realtime + transcribe |
| `AZURE_IMAGE_ENDPOINT`, `AZURE_IMAGE_KEY` | required for `/api/image` | `aif-neogpt-img`: gpt-image-2 |
| `CHAT_MODEL` | `claude-sonnet-5-5` | `claude-sonnet-4-5` returns 404 on this key; `claude-fable-5-1` also works |
| `CHAT_EFFORT` | `medium` | `low`..`max`; a request may pass `effort` to override |
| `CHAT_FALLBACKS` | `default` | server-side refusal fallback beta (`server-side-fallback-2026-07-01`); `off` disables. If the API ever rejects it the server retries once without it and stays off |
| `REALTIME_DEPLOYMENT` / `REALTIME_FALLBACK_DEPLOYMENT` | `gpt-realtime-2.1` / `gpt-realtime-1.5` | fallback is tried when the primary returns a non-429 error |
| `REALTIME_VOICE` | `marin` | alloy ash ballad coral cedar echo marin sage shimmer verse |
| `REALTIME_SECRET_TTL` | `600` | seconds (60–7200) the ephemeral secret is valid |
| `AZURE_OPENAI_REGION` | `eastus2` | informational only (GA WebRTC is not region-addressed) |
| `TRANSCRIBE_DEPLOYMENT`, `TRANSCRIBE_API_VERSION` | `gpt-4o-transcribe`, `2025-03-01-preview` | also the input-transcription model inside Voice Live |
| `VOICE_LIVE` | `on` | `off` disables `/api/voice/ws` (health then reports `voiceLive: false` and the app uses WebRTC) |
| `VOICE_LIVE_HOST` | derived: `<resource>.services.ai.azure.com` | the `.cognitiveservices.azure.com` host works too |
| `VOICE_LIVE_API_VERSION`, `VOICE_LIVE_MODEL` | `2025-10-01`, `gpt-realtime` | `gpt-realtime-mini` and cascaded `gpt-4.1` also verified |
| `VOICE_LIVE_VOICE_EN`, `VOICE_LIVE_VOICE_BN` | `en-US-Ava:DragonHDLatestNeural`, `bn-BD-NabanitaNeural` | any Azure neural voice name; `bn-BD-PradeepNeural`, `en-US-Andrew2:DragonHDLatestNeural` verified. The HD voice also speaks intelligible Bangla, so `VOICE_LIVE_VOICE_BN=en-US-Ava:DragonHDLatestNeural` gives one consistent voice |
| `VOICE_LIVE_RATE` | unset | optional prosody rate for the Azure voice, e.g. `0.95` |
| `VOICE_LIVE_VAD` | `azure_semantic_vad` | or `server_vad` |
| `VOICE_LIVE_SWITCH` | `fast` | voice switching from the caller's transcript: `fast` (response starts immediately, voice switch applies as soon as the transcript arrives), `strict` (response is created only after the transcript, +~0.7 s, guarantees the native voice on the first turn in a new language), `off` |
| `VOICE_LIVE_MAX_SESSIONS` | `8` | concurrent proxied calls |
| `TTS_VOICE_BN`, `TTS_VOICE_EN` | `bn-BD-NabanitaNeural`, `en-US-Ava:DragonHDLatestNeural` | `/api/tts` defaults |
| `IMAGE_DEPLOYMENT`, `IMAGE_API_VERSION` | `gpt-image-2`, `2025-04-01-preview` | |
| `HOST`, `PORT`, `CORS_ORIGINS` | `127.0.0.1`, `8787`, the six dev origins | |
| `RATE_LIMIT_PER_MINUTE`, `IMAGE_LIMIT_PER_10_MIN` | `60`, `10` | per client IP |

## Limits

- 60 requests/min per IP across all routes (`429` + `Retry-After`, `X-RateLimit-*` headers); images additionally 10 per 10 min.
- JSON bodies up to 2 MB (`413`), audio uploads up to 25 MB (`413`).
- Requests with an `Origin` header that is not in the allow-list get `403`; requests without `Origin` (curl, same-origin) are accepted.
- `maxTokens` is capped at 4096.
- `/api/voice/ws`: at most `VOICE_LIVE_MAX_SESSIONS` (8) concurrent calls; a socket that sends no `lp.start` within 15 s is closed.

## Endpoints

### `GET /api/health`

```sh
curl -s http://127.0.0.1:8787/api/health
# {"ok":true,"chatModel":"claude-sonnet-5-5","realtime":"gpt-realtime-2.1","transcribe":"gpt-4o-transcribe","image":"gpt-image-2","time":"…"}
```

### `POST /api/chat` → Server-Sent Events

Body:

```jsonc
{
  "messages": [{ "role": "user", "content": "…" }],   // string or Anthropic content blocks; tool_use / tool_result blocks pass through
  "system": "knowledge pack text",                     // optional, cached with cache_control
  "tools": [ /* Anthropic tool definitions */ ],       // optional
  "context": "public" | "investor" | "admin",          // picks a short guard-rail preamble; default public
  "maxTokens": 1024,                                   // optional, capped at 4096 (default 4096)
  "effort": "low" | "medium" | "high" | "xhigh" | "max" // optional
}
```

Events (`data:` lines, JSON):

| `type` | Fields | When |
|---|---|---|
| `text` | `text` | each text delta |
| `thinking` | `text` | only if the model returns a visible thinking summary (normally not) |
| `tool_use` | `id`, `name`, `input` | once a tool_use block is complete |
| `done` | `stop_reason`, `model`, `usage`, `stop_details?` | end of turn (`stop_reason` is `tool_use` when tools were requested, `refusal` on a safety decline) |
| `error` | `status`, `message` | upstream or server error after the stream opened |

`: ping` comments are sent every 15 s. If the client disconnects, the upstream Anthropic request is aborted.

```sh
curl -N -X POST http://127.0.0.1:8787/api/chat -H 'Content-Type: application/json' \
  -d '{"messages":[{"role":"user","content":"What is the minimum investment?"}],"system":"Minimum investment is BDT 10,000.","context":"public","maxTokens":300}'
```

Tool round-trip: when `done.stop_reason` is `tool_use`, run the tool(s) in the browser, append the assistant message (its `tool_use` blocks) and a user message of `tool_result` blocks to `messages`, and POST again:

```sh
curl -N -X POST http://127.0.0.1:8787/api/chat -H 'Content-Type: application/json' -d '{
  "context":"investor",
  "tools":[{"name":"get_portfolio","description":"Signed-in investor portfolio","input_schema":{"type":"object","properties":{"userId":{"type":"string"}},"required":["userId"]}}],
  "messages":[
    {"role":"user","content":"How much is my portfolio worth?"},
    {"role":"assistant","content":[{"type":"tool_use","id":"toolu_01…","name":"get_portfolio","input":{"userId":"inv_42"}}]},
    {"role":"user","content":[{"type":"tool_result","tool_use_id":"toolu_01…","content":"{\"total_value_bdt\":1440000}"}]}
  ]}'
```

### `POST /api/realtime/token`

Mints an ephemeral client secret for `gpt-realtime-2.1` with the Azure API key (server-side only) and returns what the browser needs to open WebRTC.

Body: `{ "voice"?: "marin", "instructions"?: "…", "language"?: "en" | "bn" }`. The language adds a speaking-language instruction and sets the input-transcription language hint (`gpt-4o-transcribe`), so the session delivers user transcripts for the dual-transcript UI.

Response: Azure's JSON (`value`, `expires_at`, `session`) plus:

```jsonc
{
  "client_secret": { "value": "ek_…", "expires_at": 1792355107 },   // same secret, OpenAI-style shape
  "deployment": "gpt-realtime-2.1",
  "apiVersion": "v1",
  "region": "eastus2",
  "webrtcUrl": "https://aif-neogpt.cognitiveservices.azure.com/openai/v1/realtime/calls",
  "webrtcFilteredUrl": "…/openai/v1/realtime/calls?webrtcfilter=on",   // Azure's optional audio filter
  "websocketUrl": "wss://aif-neogpt.cognitiveservices.azure.com/openai/v1/realtime?model=gpt-realtime-2.1",
  "voice": "marin", "language": "bn"
}
```

Browser flow: `POST webrtcUrl` with `Content-Type: application/sdp`, `Authorization: Bearer <client_secret.value>` and the local SDP offer; the response body is the SDP answer. Then send `session.update` over the data channel as usual. The Azure key is never in the response.

```sh
curl -s -X POST http://127.0.0.1:8787/api/realtime/token -H 'Content-Type: application/json' \
  -d '{"language":"en","voice":"marin"}' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log({hasSecret:!!j.client_secret?.value,expires_at:j.expires_at,deployment:j.deployment,webrtcUrl:j.webrtcUrl})})'
```

### `GET /api/voice/ws` (WebSocket) — Azure Voice Live proxy

The browser opens `ws://127.0.0.1:8787/api/voice/ws` (through the Vite proxy, `ws: true`); the server opens `wss://aif-neogpt.services.ai.azure.com/voice-live/realtime?api-version=2025-10-01&model=gpt-realtime` with the `api-key` header and relays JSON events both ways. The key never leaves the server. Origins outside the CORS allow-list are refused at upgrade (403); `VOICE_LIVE_MAX_SESSIONS` caps concurrent calls (503).

Client control events (prefixed `lp.`), everything else is a normal realtime client event:

| Direction | Event | Fields |
|---|---|---|
| → | `lp.start` | `instructions` (knowledge pack), `language` `"en" \| "bn" \| "auto"`, `greetLang`, `context`, `tools` (realtime function tools, passed to Azure unchanged), `greet` (default true: the model speaks first) |
| → | `lp.update` | any of `instructions`, `tools`, `language` (manual pin / `"auto"`) — re-sends `session.update` |
| → | `input_audio_buffer.append` (pcm16 24 kHz mono, base64), `input_audio_buffer.commit/clear`, `response.create`, `response.cancel`, `conversation.item.create` (incl. `function_call_output`), `conversation.item.truncate/delete` | forwarded |
| ← | every upstream event verbatim: `session.*`, `input_audio_buffer.speech_started/stopped`, `conversation.item.input_audio_transcription.delta/completed`, `response.audio.delta` (pcm16 24 kHz base64), `response.audio_transcript.delta/done`, `response.function_call_arguments.done`, `response.done`, `error` | |
| ← | `lp.ready` | `voice`, `language`, `model`, `apiVersion`, `vad`, `switch` — session configured |
| ← | `lp.voice` | `voice`, `language`, `reason` (`transcript` \| `text` \| `update`) — the Azure voice was switched |
| ← | `lp.error` | `message`, `code` — upstream handshake/connection problem (socket then closes 1011) |

The server builds `session.update` itself: `CONTEXT_PREAMBLE` + `CONVERSATION_POLICY` + the caller's instructions + a language line; `voice: { name, type: "azure-standard" }` (plus `temperature: 0.8` for HD voices, `rate` if `VOICE_LIVE_RATE`); `turn_detection` `azure_semantic_vad` (threshold 0.3, prefix 200 ms, silence 500 ms, `interrupt_response: true`); `input_audio_noise_reduction: azure_deep_noise_suppression`; `input_audio_echo_cancellation: server_echo_cancellation`; `input_audio_transcription: { model: gpt-4o-transcribe }` (no fixed language unless pinned); `input_audio_format`/`output_audio_format` `pcm16`, `input_audio_sampling_rate` 24000.

Voice switching: the English voice is active at the start (or the Bangla one when the greeting language / pin is `bn`). Each user transcript (and each typed turn) is script-detected: Bengali → `VOICE_LIVE_VOICE_BN`, Latin → `VOICE_LIVE_VOICE_EN`; a change sends `session.update { voice }` and `lp.voice`. Measured on 2026-10-19: transcript arrives ~0.7–0.8 s after `speech_stopped`, first reply audio ~0.9–1.1 s after, so in `fast` mode the switch usually lands before the first audio frame of that same reply. A manual pin (`lp.update { language }`) disables auto switching until `"auto"`.

```sh
node server/scripts/voice-ws-check.mjs --port 8787 --audio bangla-24k.pcm   # greeting, a Bangla audio turn (expects lp.voice -> bn-BD), an English text turn
node server/scripts/voicelive-probe.mjs --voice bn-BD-PradeepNeural --save out.pcm   # direct Azure probe (text turn -> audio deltas), uses server/.env
node server/scripts/voicelive-audio-probe.mjs --audio bangla-24k.pcm             # direct Azure probe with audio input + VAD + transcript timings
```

### `POST /api/tts`

Azure Speech neural TTS (REST on the same resource: `{endpoint}tts/cognitiveservices/v1`, `Ocp-Apim-Subscription-Key`). Body `{ "text": "…", "lang"?: "bn" | "en", "voice"?: "bn-BD-NabanitaNeural", "format"?: "mp3" | "pcm" | "ogg", "rate"?: "-5%" }`; `lang` defaults to the script of the text. Streams the audio back (`audio/mpeg` at 24 kHz 96 kbit/s, `audio/L16; rate=24000`, or Opus in Ogg) with `X-Voice` / `X-Lang` headers. Used by the push-to-talk fallback so Bangla is not left to the browser's speechSynthesis. ≤ 3000 characters.

```sh
curl -s -X POST http://127.0.0.1:8787/api/tts -H 'Content-Type: application/json' -d '{"text":"সর্বনিম্ন বিনিয়োগ দশ হাজার টাকা।"}' -o bn.mp3
```

### `POST /api/transcribe`

`multipart/form-data` with field `file` (webm/opus, wav, m4a, mp3, ogg, flac; ≤ 25 MB) and optional `language` (`en`, `bn`, …; also accepted as `?language=`) and `prompt`. Returns `{ text, language, usage }`.

```sh
curl -s -X POST http://127.0.0.1:8787/api/transcribe -F 'file=@clip.webm;type=audio/webm' -F language=bn
# {"text":"…","language":"bn","usage":{…}}
```

### `POST /api/image` (optional)

Body `{ "prompt": "…", "size"?: "1024x1024" | "1024x1536" | "1536x1024" | "auto", "quality"?: "low" | "medium" | "high", "format"?: "png" | "jpeg" | "webp" }`. Returns `{ b64, size, quality, format, usage }`. Defaults 1024x1024 / medium / png. 10 generations per 10 minutes per IP.

```sh
curl -s -X POST http://127.0.0.1:8787/api/image -H 'Content-Type: application/json' \
  -d '{"prompt":"Lakeside pavilion at dusk, Bangladesh, photoreal","size":"1536x1024","quality":"low"}' \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>require("fs").writeFileSync("out.png",Buffer.from(JSON.parse(s).b64,"base64")))'
```

### `POST /api/leads` and `GET /api/leads` — landing leads

The landing site (`site/`, port 5174) and the platform (`app/`, port 5173) are different origins, so `localStorage['lp:leads']` written by the landing is invisible to the platform. The landing therefore POSTs every captured lead (its `lp:lead` event payload) here; the platform imports them with `GET /api/leads` once on boot and every 60 s while Admin → Leads is open (de-duplicated by `phone + createdAt`, see `app/src/lib/leadImport.ts`). No keys are involved; this is a plain file store.

- Storage: `server/data/leads.json` (JSON array, created on first write, atomic rename). Capped at **1 MB** — when a write would exceed it the oldest entries are dropped (`dropped: n` in the response).
- Body limit 64 KB. `source` defaults to `landing_form`; `landing` / `form` are mapped to it; `chat` → `chatbot`. Allowed: `landing_form | voice | chatbot | brochure | listing | callback | whatsapp | manual`.
- Same `phone + createdAt` posted twice returns `200 {duplicate: true}` instead of a second entry.
- `GET /api/leads?since=<ISO>` returns only entries received or created after that time.

The exact payload the landing must send is in `tasks/fable/B3-fix-2-notes.md` → "Lead POST contract".

```sh
curl -s -X POST http://127.0.0.1:8787/api/leads -H 'Content-Type: application/json' \
  -d '{"name":"Test Visitor","phone":"01712345678","source":"landing_form","interest":"shares","lang":"en","createdAt":"2026-10-19T09:00:00.000Z","utm":{"source":"facebook","campaign":"launch"}}'
# {"ok":true,"lead":{"id":"lead_…","name":"Test Visitor","phone":"+8801712345678",…},"duplicate":false}
curl -s http://127.0.0.1:8787/api/leads | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).count))'
```

## Which Azure endpoint shapes worked (verified 2026-10-18, `api-key` header)

Resource `aif-neogpt` (`https://aif-neogpt.cognitiveservices.azure.com/`, eastus2):

| Purpose | Shape | Result |
|---|---|---|
| Realtime ephemeral secret | `POST {endpoint}openai/v1/realtime/client_secrets` body `{ "expires_after": {"anchor":"created_at","seconds":600}, "session": { "type":"realtime", "model":"<deployment>", "instructions":"…", "audio": { "input": {"transcription": {"model":"gpt-4o-transcribe","language":"en"}}, "output": {"voice":"marin"} } } }` | **200** for `gpt-realtime-2.1` and `gpt-realtime-1.5`; returns top-level `value` (the secret), `expires_at`, `session`. Used. |
| Realtime (v1 sessions) | `POST {endpoint}openai/v1/realtime/sessions` | 404 `Resource not found` |
| Realtime (preview) | `POST {endpoint}openai/realtimeapi/sessions?api-version=2025-04-01-preview` | 400 `realtime_beta_access_required` — "The Realtime preview API is no longer available… migrate to the v1 API". The regional `https://eastus2.realtimeapi-preview.ai.azure.com/v1/realtimertc` WebRTC URL belongs to this retired API and is not used. |
| Realtime WebRTC SDP exchange | `POST {endpoint}openai/v1/realtime/calls` with `Authorization: Bearer <secret>` and `Content-Type: application/sdp` (per the GA docs; the browser does this, not the server) | returned as `webrtcUrl` |
| Transcription | `POST {endpoint}openai/deployments/gpt-4o-transcribe/audio/transcriptions?api-version=2025-03-01-preview` multipart `file`, `language`, `response_format=json` | **200**. Used. |
| Transcription (v1) | `POST {endpoint}openai/v1/audio/transcriptions` with `model=gpt-4o-transcribe` | 404 `DeploymentNotFound` |
| Deployment listing | `GET {endpoint}openai/deployments?api-version=2024-10-21` | 404 (control-plane listing is not exposed with `api-key`; deployment names are used directly) |

Voice Live and Speech on the same `aif-neogpt` resource and key (verified 2026-10-19):

| Purpose | Shape | Result |
|---|---|---|
| Voice Live session | `wss://aif-neogpt.services.ai.azure.com/voice-live/realtime?api-version=2025-10-01&model=gpt-realtime` header `api-key` | **101**; `session.created` reports `gpt-realtime-global-standard`. `aif-neogpt.cognitiveservices.azure.com` works identically. `model=gpt-realtime-mini` and `model=gpt-4.1` (cascaded: Azure STT → LLM → TTS) also 101 + audio. |
| Azure voices in Voice Live | `session.update { voice: { name, type: "azure-standard" } }` | `bn-BD-NabanitaNeural`, `bn-BD-PradeepNeural`, `en-US-Ava:DragonHDLatestNeural`, `en-US-Andrew2:DragonHDLatestNeural` all produced `response.audio.delta` pcm16 24 kHz. Bangla output from Nabanita/Pradeep and from the Ava HD voice round-trips through gpt-4o-transcribe as correct Bangla. Switching `voice` mid-call (even while a response is in flight) is accepted (`session.updated`), no error. |
| Voice Live options | `turn_detection: azure_semantic_vad` (without `end_of_utterance_detection`), `input_audio_noise_reduction: azure_deep_noise_suppression`, `input_audio_echo_cancellation: server_echo_cancellation`, `input_audio_transcription: gpt-4o-transcribe` or `azure-speech` | accepted. `end_of_utterance_detection` is rejected for `gpt-realtime` ("only supported on cascaded pipelines"). |
| Latency (text turn) | `response.create` → first audio | 0.6–2.4 s (median ≈ 1.2 s) |
| Latency (audio turn, 7 s Bangla clip) | `speech_stopped` → transcript ≈ 0.7–0.8 s; → first audio ≈ 0.9–1.1 s | |
| Speech TTS REST | `POST {endpoint}tts/cognitiveservices/v1` SSML, `Ocp-Apim-Subscription-Key`, `X-Microsoft-OutputFormat: audio-24khz-96kbitrate-mono-mp3` | **200** `audio/mpeg` (`https://eastus2.tts.speech.microsoft.com/cognitiveservices/v1` also 200 with the same key) |

Resource `aif-neogpt-img` (`https://aif-neogpt-img.cognitiveservices.azure.com/`):

| Purpose | Shape | Result |
|---|---|---|
| Image generation | `POST {endpoint}openai/deployments/gpt-image-2/images/generations?api-version=2025-04-01-preview` body `{ prompt, size, quality, n:1, output_format }` | **200**, `data[0].b64_json`. Used. |

Anthropic: `claude-sonnet-5-5` streams with the `server-side-fallback-2026-07-01` beta + `fallbacks: "default"` accepted; `claude-sonnet-4-5` is 404 on this key.
