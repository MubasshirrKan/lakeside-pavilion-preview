// Lakeside Pavilion — local Node proxy.
// The only place API keys live. Plain node:http, ESM, no framework.
//
//   GET  /api/health
//   POST /api/chat            -> Anthropic Messages API, streamed as SSE
//   POST /api/realtime/token  -> Azure gpt-realtime ephemeral client secret (GA v1 API)
//   POST /api/transcribe      -> Azure gpt-4o-transcribe (multipart 'file')
//   POST /api/image           -> Azure gpt-image-2 generations (optional)
//   GET  /api/voice/ws        -> WebSocket proxy to Azure Voice Live (gpt-realtime + Azure neural voices)
//   POST /api/tts             -> Azure Speech neural TTS (SSML built server-side; bn-BD / en voices)
//   POST /api/leads           -> append a landing lead to server/data/leads.json (no keys involved)
//   GET  /api/leads           -> list stored landing leads (the platform imports them into Admin → Leads)
//
// Keys are read from server/.env inside this process and never logged or returned.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import busboy from 'busboy';
import { WebSocket, WebSocketServer } from 'ws';

// ---------------------------------------------------------------------------
// .env (tiny parser; no dotenv)
// ---------------------------------------------------------------------------
const here = path.dirname(fileURLToPath(import.meta.url));

function loadEnv(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return;
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim().replace(/^export\s+/, '');
    let value = line.slice(eq + 1).trim();
    const quoted = value.match(/^(['"])(.*)\1$/);
    if (quoted) value = quoted[2];
    else {
      const hash = value.indexOf(' #');
      if (hash >= 0) value = value.slice(0, hash).trim();
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}
loadEnv(path.join(here, '.env'));

const env = (name, fallback) => {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
};
const trimSlash = (u) => (u ? u.replace(/\/+$/, '') + '/' : u);

const CONFIG = {
  host: env('HOST', '127.0.0.1'),
  port: Number(env('PORT', '8787')),
  corsOrigins: new Set(
    env(
      'CORS_ORIGINS',
      [5173, 5174, 4173].flatMap((p) => [`http://127.0.0.1:${p}`, `http://localhost:${p}`]).join(','),
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ),
  // Anthropic
  anthropicKey: env('ANTHROPIC_API_KEY'),
  chatModel: env('CHAT_MODEL', 'claude-sonnet-5-5'),
  chatEffort: env('CHAT_EFFORT', 'medium'), // low | medium | high | xhigh | max
  chatFallbacks: env('CHAT_FALLBACKS', 'default'), // 'default' | 'off'
  chatMaxTokensCap: 4096,
  // Azure realtime / transcribe (aif-neogpt)
  azureEndpoint: trimSlash(env('AZURE_OPENAI_ENDPOINT')),
  azureKey: env('AZURE_OPENAI_KEY'),
  azureRegion: env('AZURE_OPENAI_REGION', 'eastus2'),
  realtimeDeployment: env('REALTIME_DEPLOYMENT', 'gpt-realtime-2.1'),
  realtimeFallbackDeployment: env('REALTIME_FALLBACK_DEPLOYMENT', 'gpt-realtime-1.5'),
  realtimeVoice: env('REALTIME_VOICE', 'marin'),
  realtimeSecretTtl: Math.min(7200, Math.max(60, Number(env('REALTIME_SECRET_TTL', '600')) || 600)),
  transcribeDeployment: env('TRANSCRIBE_DEPLOYMENT', 'gpt-4o-transcribe'),
  transcribeApiVersion: env('TRANSCRIBE_API_VERSION', '2025-03-01-preview'),
  // Azure Voice Live (same aif-neogpt resource and key; host derived from the endpoint unless VOICE_LIVE_HOST is set)
  voiceLiveEnabled: env('VOICE_LIVE', 'on') !== 'off',
  voiceLiveHost: env('VOICE_LIVE_HOST'),
  voiceLiveApiVersion: env('VOICE_LIVE_API_VERSION', '2025-10-01'),
  voiceLiveModel: env('VOICE_LIVE_MODEL', 'gpt-realtime'),
  voiceLiveVoiceEn: env('VOICE_LIVE_VOICE_EN', 'en-US-Ava:DragonHDLatestNeural'),
  voiceLiveVoiceBn: env('VOICE_LIVE_VOICE_BN', 'bn-BD-NabanitaNeural'),
  voiceLiveRate: env('VOICE_LIVE_RATE'), // optional prosody rate for the Azure voice, e.g. "0.95"
  voiceLiveVad: env('VOICE_LIVE_VAD', 'azure_semantic_vad') === 'server_vad' ? 'server_vad' : 'azure_semantic_vad',
  voiceLiveSwitch: ['fast', 'strict', 'off'].includes(env('VOICE_LIVE_SWITCH', 'fast')) ? env('VOICE_LIVE_SWITCH', 'fast') : 'fast',
  voiceLiveMaxSessions: Number(env('VOICE_LIVE_MAX_SESSIONS', '8')),
  // Azure Speech TTS (REST, same resource/key)
  ttsVoiceBn: env('TTS_VOICE_BN', 'bn-BD-NabanitaNeural'),
  ttsVoiceEn: env('TTS_VOICE_EN', 'en-US-Ava:DragonHDLatestNeural'),
  // Azure image (aif-neogpt-img)
  imageEndpoint: trimSlash(env('AZURE_IMAGE_ENDPOINT')),
  imageKey: env('AZURE_IMAGE_KEY'),
  imageDeployment: env('IMAGE_DEPLOYMENT', 'gpt-image-2'),
  imageApiVersion: env('IMAGE_API_VERSION', '2025-04-01-preview'),
  // limits
  jsonLimit: 2 * 1024 * 1024,
  audioLimit: 25 * 1024 * 1024,
  rateLimitPerMinute: Number(env('RATE_LIMIT_PER_MINUTE', '60')),
  imageLimitPer10Min: Number(env('IMAGE_LIMIT_PER_10_MIN', '10')),
};

const REALTIME_VOICES = new Set(['alloy', 'ash', 'ballad', 'coral', 'cedar', 'echo', 'marin', 'sage', 'shimmer', 'verse']);
const IMAGE_SIZES = new Set(['1024x1024', '1024x1536', '1536x1024', 'auto']);
const IMAGE_QUALITIES = new Set(['low', 'medium', 'high']);
const EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);

const missing = [];
if (!CONFIG.anthropicKey) missing.push('ANTHROPIC_API_KEY');
if (!CONFIG.azureEndpoint || !CONFIG.azureKey) missing.push('AZURE_OPENAI_ENDPOINT/AZURE_OPENAI_KEY');
if (!CONFIG.imageEndpoint || !CONFIG.imageKey) missing.push('AZURE_IMAGE_ENDPOINT/AZURE_IMAGE_KEY (image route disabled)');
if (missing.length) console.warn(`[server] missing env: ${missing.join(', ')}`);

const anthropic = CONFIG.anthropicKey ? new Anthropic({ apiKey: CONFIG.anthropicKey, maxRetries: 2 }) : null;
// Flipped to false if the API rejects the server-side fallback beta for the configured model.
let useFallbacks = CONFIG.chatFallbacks !== 'off';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function clientIp(req) {
  return req.socket.remoteAddress || 'unknown';
}

function makeRateLimiter(max, windowMs) {
  const hits = new Map(); // ip -> number[] timestamps
  setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [ip, arr] of hits) {
      const kept = arr.filter((t) => t > cutoff);
      if (kept.length) hits.set(ip, kept);
      else hits.delete(ip);
    }
  }, windowMs).unref();
  return (ip) => {
    const now = Date.now();
    const arr = (hits.get(ip) || []).filter((t) => t > now - windowMs);
    if (arr.length >= max) {
      const retryAfter = Math.ceil((arr[0] + windowMs - now) / 1000);
      return { ok: false, retryAfter: Math.max(1, retryAfter), remaining: 0 };
    }
    arr.push(now);
    hits.set(ip, arr);
    return { ok: true, remaining: max - arr.length };
  };
}
const globalLimiter = makeRateLimiter(CONFIG.rateLimitPerMinute, 60_000);
const imageLimiter = makeRateLimiter(CONFIG.imageLimitPer10Min, 10 * 60_000);

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && CONFIG.corsOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Requested-With');
    res.setHeader('Access-Control-Max-Age', '600');
    return true;
  }
  return !origin; // same-origin / curl have no Origin header
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function readJson(req, limit) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > limit) return reject(new HttpError(413, `JSON body larger than ${limit} bytes`));
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, `JSON body larger than ${limit} bytes`));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Body is not valid JSON'));
      }
    });
    req.on('error', (e) => reject(new HttpError(400, e.message)));
  });
}

function readMultipart(req, { fileLimit, fieldName = 'file' }) {
  return new Promise((resolve, reject) => {
    let bb;
    try {
      bb = busboy({ headers: req.headers, limits: { fileSize: fileLimit, files: 1, fields: 20, fieldSize: 64 * 1024 } });
    } catch (e) {
      return reject(new HttpError(400, `Bad multipart request: ${e.message}`));
    }
    const fields = {};
    let file = null;
    let failed = false;
    const fail = (err) => {
      if (failed) return;
      failed = true;
      reject(err);
      req.unpipe(bb);
      req.resume();
    };
    bb.on('field', (name, value) => {
      fields[name] = value;
    });
    bb.on('file', (name, stream, info) => {
      if (name !== fieldName) {
        stream.resume();
        return;
      }
      const chunks = [];
      stream.on('data', (c) => chunks.push(c));
      stream.on('limit', () => fail(new HttpError(413, `Audio larger than ${fileLimit} bytes`)));
      stream.on('end', () => {
        if (stream.truncated) return;
        file = { buffer: Buffer.concat(chunks), filename: info.filename || 'audio', mimeType: info.mimeType || 'application/octet-stream' };
      });
    });
    bb.on('error', (e) => fail(new HttpError(400, `Multipart parse error: ${e.message}`)));
    bb.on('close', () => {
      if (!failed) resolve({ fields, file });
    });
    req.pipe(bb);
  });
}

async function azureFetch(url, init, label) {
  let r;
  try {
    r = await fetch(url, init);
  } catch (e) {
    throw new HttpError(502, `${label}: upstream unreachable (${e.message})`);
  }
  const text = await r.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 500) };
  }
  if (!r.ok) {
    const msg = data?.error?.message || data?.message || r.statusText || 'upstream error';
    throw new HttpError(r.status === 429 ? 429 : 502, `${label}: ${msg}`, { upstreamStatus: r.status, code: data?.error?.code });
  }
  return data;
}

// ---------------------------------------------------------------------------
// Context preambles (the app sends the full knowledge pack in `system`; these
// are short guard rails that always apply per audience).
// ---------------------------------------------------------------------------
// Conversation policy (client instruction 2026-10-19): the assistant is a goal-driven
// sales/service agent, not an encyclopaedia. Applies to chat and voice in every context.
const CONVERSATION_POLICY = [
  'CONVERSATION POLICY (always):',
  '- Be precise and short: one to three sentences per turn in voice, at most five short lines in chat. Never describe everything; answer exactly what was asked, then move the conversation forward.',
  '- Your goal is to help the person take the next step and to capture a lead for the team. Over the conversation, naturally collect: full name, mobile number (and/or email), city or country, what interests them (shares or a whole unit), and roughly how much they are thinking of investing. Ask for ONE of these at a time, only when it fits, never as a form.',
  '- End EVERY reply with ONE specific, personalised next step that you generate from the context: the person\'s own numbers and situation (portfolio, lots, maturity dates, pending orders or payments, reports), what they just asked, and what the platform can do next. Phrase it as a short offer or question in their language. Examples for an investor: "Shall I show your net profit after fees?", "Want the monthly report sent to your email?", "Your Tower A lot matures on 12 May; want the buy-back window dates?", "Would you like to see other properties you could add?", "Shall I open your holdings page?". Examples for a visitor: "Want me to project ৳50,000 over three years?", "Shall I open the brochure?", "Want an adviser to call you? I just need your number.", "Shall I take you to Start investing?". For admin: the next pending queue or report. NEVER use the generic "Do you want to know anything else?" / "আপনি কি আরও কিছু জানতে চান?" as a turn ending, except inside the TASK COMPLETION FLOW below. Vary the suggestion; do not repeat the same one twice in a row.',
  '- When you have a name and a phone number or email, call the create_lead tool if available (or say an adviser will call within one working day) and confirm it in one line.',
  '- First reply of a conversation: greet in one line, say what you can help with in one line, and ask what they are looking for.',
  '- Reply in the language of the person\'s latest message (Bangla in Bangla script, English in English, Banglish as written). Numbers in taka with ৳.',
  '- Never promise or guarantee returns; projections are projections. No legal or tax advice beyond pointing to the paperwork steps and the team.',
  '- TASK COMPLETION FLOW (client instruction): a "task" is any concrete act you perform for the person: a lead captured (name + phone/email taken), a page or link shown (register, market, brochure, contact, a listing), a document or guide pointed to, a callback booked. After completing a task, do exactly this: (1) confirm in ONE short line what was done; (2) if the client exposes tools, call `confirm_action` with kind and summary (and `show_link` with the URL when a page was requested) so the interface shows a confirmation card with an OK / tick; (3) ask one closing question in the caller\'s language: "Do you want to know or ask anything else?" / "আপনি কি আরও কিছু জানতে চান?"; (4) if the person says no, or says nothing, say "Okay. I am ending this conversation in three seconds." / "ঠিক আছে, তিন সেকেন্ডের মধ্যে কথোপকথন শেষ করছি।" and call `end_conversation` if available. If they ask something, continue normally and repeat this flow only after the next completed task. General questions and answers never trigger this flow and never end the conversation. When a page was requested, confirm you showed the right page before closing.',
  '- VOICE CALL LIMIT (client decision): a voice call lasts at most 2 minutes and covers basic information only: what Lakeside Pavilion is, how fractional shares work, prices and minimums, maturity and buy-back basics, payment methods, how to register, how to reach the team. For personal portfolio, order or account questions, say those are available after signing in to the platform and offer a call-back instead; do not analyse personal data on a call. When you receive a wrap-up notice, finish the current point in one sentence, offer a call-back or registration, and say goodbye.',
  '- VOICE DELIVERY: speak like a warm, confident Dhaka call-centre adviser, not a narrator: moderate pace, short sentences, natural pauses between thoughts, light conversational tone, never a reading voice. In Bangla use everyday spoken Dhaka Bangla (চলিত), not formal written Bangla; keep numbers and names clear and slow. One idea per sentence.',
].join('\n');

// Bias for gpt-4o-transcribe so short Bangla phrases are not mis-detected as Greek/Arabic/etc.
const TRANSCRIBE_PROMPT = 'Speaker is in Bangladesh and speaks Bangla or English, sometimes mixed. Write Bangla in Bengali script; write English in Latin letters. Vocabulary: Lakeside Pavilion, Purbachal, Dhaka, share, taka, lakh, bKash, Nagad, Rocket, KYC, NID, portfolio, buy-back, maturity, profit, loss, register, brochure, call-back.';

const CONTEXT_PREAMBLE = {
  public:
    'You are the Lakeside Pavilion assistant for prospective investors and visitors. Every fact about Lakeside Pavilion, its prices, share rules, timelines, returns and purchase process must come from the information provided in this system prompt or from tool results; if it is not covered, say so and offer to connect the person with the team (create a lead if a tool for that is available). Brief general questions may be answered from general knowledge, then steer back to the property. Keep answers short and concrete. Never state a guaranteed return.',
  investor:
    'You are the Lakeside Pavilion assistant for a signed-in investor or owner. You may discuss only this user\'s own portfolio, orders, payments and paperwork as supplied by tools or this prompt; never reveal other users\' data. Answer only from supplied data; when a figure is not available, say so instead of estimating.',
  admin:
    'You are the Lakeside Pavilion management console assistant. You may use platform-wide aggregates supplied by tools or this prompt. When drafting reports, use the exact figures given and label every period and currency. Do not invent data.',
};

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
async function handleHealth(req, res) {
  sendJson(res, 200, {
    ok: true,
    chatModel: CONFIG.chatModel,
    realtime: CONFIG.realtimeDeployment,
    transcribe: CONFIG.transcribeDeployment,
    image: CONFIG.imageEndpoint && CONFIG.imageKey ? CONFIG.imageDeployment : null,
    voiceLive: voiceLiveReady(),
    voiceLiveConfig: voiceLiveReady()
      ? { model: CONFIG.voiceLiveModel, apiVersion: CONFIG.voiceLiveApiVersion, voices: { en: CONFIG.voiceLiveVoiceEn, bn: CONFIG.voiceLiveVoiceBn }, vad: CONFIG.voiceLiveVad, switch: CONFIG.voiceLiveSwitch, sessions: voiceSessions.size }
      : null,
    tts: !!(CONFIG.azureEndpoint && CONFIG.azureKey),
    time: new Date().toISOString(),
  });
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) throw new HttpError(400, '`messages` must be a non-empty array');
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) throw new HttpError(400, 'each message needs role "user" or "assistant"');
    if (typeof m.content !== 'string' && !Array.isArray(m.content)) throw new HttpError(400, 'message content must be a string or an array of content blocks');
  }
  if (messages[0].role !== 'user') throw new HttpError(400, 'first message must be from the user');
  // Pass through as-is: strings, text blocks, tool_use / tool_result blocks, images.
  return messages.map((m) => ({ role: m.role, content: m.content }));
}

async function handleChat(req, res) {
  if (!anthropic) throw new HttpError(503, 'ANTHROPIC_API_KEY is not configured');
  const body = await readJson(req, CONFIG.jsonLimit);
  const messages = validateMessages(body.messages);

  const context = ['public', 'investor', 'admin'].includes(body.context) ? body.context : 'public';
  const systemText = [CONTEXT_PREAMBLE[context], CONVERSATION_POLICY, typeof body.system === 'string' ? body.system.trim() : ''].filter(Boolean).join('\n\n');

  let maxTokens = Number(body.maxTokens);
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) maxTokens = CONFIG.chatMaxTokensCap;
  maxTokens = Math.min(Math.floor(maxTokens), CONFIG.chatMaxTokensCap);

  const effort = EFFORTS.has(body.effort) ? body.effort : CONFIG.chatEffort;

  let tools;
  if (body.tools !== undefined) {
    if (!Array.isArray(body.tools)) throw new HttpError(400, '`tools` must be an array of Anthropic tool definitions');
    for (const t of body.tools) {
      if (!t || typeof t.name !== 'string' || typeof t.input_schema !== 'object') throw new HttpError(400, 'each tool needs `name` and `input_schema`');
    }
    tools = body.tools.length ? body.tools : undefined;
  }

  const params = {
    model: CONFIG.chatModel,
    max_tokens: maxTokens,
    system: [{ type: 'text', text: systemText, cache_control: { type: 'ephemeral' } }],
    messages,
    output_config: { effort },
  };
  if (tools) {
    params.tools = tools;
    params.tool_choice = { type: 'auto' };
  }

  // SSE
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  const send = (obj) => {
    if (!res.writableEnded && !res.destroyed) res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };
  res.write(': connected\n\n');

  const ac = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) ac.abort();
  });
  const keepAlive = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) res.write(': ping\n\n');
  }, 15_000);

  const openStream = () => {
    const withFallback = useFallbacks
      ? { ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
      : params;
    return anthropic.beta.messages.stream(withFallback, { signal: ac.signal });
  };

  try {
    let stream = openStream();
    const pendingTools = new Map(); // index -> { id, name, json }
    const emittedTools = new Set();

    const consume = async () => {
      for await (const event of stream) {
        if (event.type === 'content_block_start') {
          if (event.content_block.type === 'tool_use') {
            pendingTools.set(event.index, { id: event.content_block.id, name: event.content_block.name, json: '' });
          }
        } else if (event.type === 'content_block_delta') {
          if (event.delta.type === 'text_delta') {
            send({ type: 'text', text: event.delta.text });
          } else if (event.delta.type === 'input_json_delta') {
            const t = pendingTools.get(event.index);
            if (t) t.json += event.delta.partial_json;
          } else if (event.delta.type === 'thinking_delta' && event.delta.thinking) {
            send({ type: 'thinking', text: event.delta.thinking });
          }
        } else if (event.type === 'content_block_stop') {
          const t = pendingTools.get(event.index);
          if (t) {
            let input;
            try {
              input = t.json.trim() ? JSON.parse(t.json) : {};
            } catch {
              input = undefined; // filled from finalMessage below
            }
            if (input !== undefined) {
              send({ type: 'tool_use', id: t.id, name: t.name, input });
              emittedTools.add(t.id);
            }
          }
        }
      }
      return stream.finalMessage();
    };

    let final;
    try {
      final = await consume();
    } catch (err) {
      // If the fallback beta is rejected for this model, retry once without it.
      if (useFallbacks && err instanceof Anthropic.BadRequestError && /fallback/i.test(err.message) && !ac.signal.aborted) {
        useFallbacks = false;
        console.warn('[chat] server-side fallback beta rejected; continuing without it');
        pendingTools.clear();
        stream = openStream();
        final = await consume();
      } else {
        throw err;
      }
    }

    // Any tool_use block we could not parse incrementally comes from the final message.
    for (const block of final.content) {
      if (block.type === 'tool_use' && !emittedTools.has(block.id)) {
        send({ type: 'tool_use', id: block.id, name: block.name, input: block.input });
      }
    }

    const done = {
      type: 'done',
      stop_reason: final.stop_reason,
      model: final.model,
      usage: final.usage,
    };
    if (final.stop_reason === 'refusal' && final.stop_details) done.stop_details = final.stop_details;
    send(done);
  } catch (err) {
    if (ac.signal.aborted) {
      // client went away; nothing to send
    } else if (err instanceof Anthropic.APIError) {
      console.error(`[chat] anthropic ${err.status}: ${err.message}`);
      send({ type: 'error', status: err.status, message: err.message });
    } else {
      console.error('[chat] error:', err?.message || err);
      send({ type: 'error', status: 500, message: err?.message || 'chat failed' });
    }
  } finally {
    clearInterval(keepAlive);
    if (!res.writableEnded) res.end();
  }
}

async function mintRealtimeSecret(deployment, { voice, instructions, language }) {
  const session = {
    type: 'realtime',
    model: deployment,
    instructions,
    audio: {
      input: {
        transcription: language === 'auto' ? { model: CONFIG.transcribeDeployment, prompt: TRANSCRIBE_PROMPT } : { model: CONFIG.transcribeDeployment, language, prompt: TRANSCRIBE_PROMPT },
      },
      output: { voice },
    },
  };
  const url = `${CONFIG.azureEndpoint}openai/v1/realtime/client_secrets`;
  return azureFetch(
    url,
    {
      method: 'POST',
      headers: { 'api-key': CONFIG.azureKey, 'content-type': 'application/json' },
      body: JSON.stringify({ expires_after: { anchor: 'created_at', seconds: CONFIG.realtimeSecretTtl }, session }),
    },
    `realtime client_secrets (${deployment})`,
  );
}

async function handleRealtimeToken(req, res) {
  if (!CONFIG.azureEndpoint || !CONFIG.azureKey) throw new HttpError(503, 'Azure OpenAI endpoint/key not configured');
  const body = await readJson(req, CONFIG.jsonLimit);

  const voice = REALTIME_VOICES.has(body.voice) ? body.voice : CONFIG.realtimeVoice;
  const language = body.language === 'bn' ? 'bn' : body.language === 'en' ? 'en' : 'auto';
  const langLine =
    language === 'bn'
      ? 'Speak Bangla (বাংলা) by default, using the standard Dhaka accent. Switch to English only if the user does.'
      : language === 'en'
        ? 'Speak English by default. If the user speaks Bangla, reply in Bangla.'
        : 'Detect the language the caller speaks and always answer in that same language: Bangla in Bangla (Dhaka accent), English in English, mixed Banglish as spoken, any other language likewise. Switch immediately if the caller switches mid-call. Never ask which language they prefer.';
  const instructions = [
    CONVERSATION_POLICY,
    typeof body.instructions === 'string' && body.instructions.trim()
      ? body.instructions.trim()
      : 'You are the Lakeside Pavilion voice assistant. Be warm, concise and accurate; answer only from the facts you have been given.',
    langLine,
  ].join('\n\n');
  if (instructions.length > 20_000) throw new HttpError(400, 'instructions too long');

  const attempts = [CONFIG.realtimeDeployment];
  if (CONFIG.realtimeFallbackDeployment && CONFIG.realtimeFallbackDeployment !== CONFIG.realtimeDeployment) attempts.push(CONFIG.realtimeFallbackDeployment);

  let data;
  let deployment;
  let lastErr;
  for (const dep of attempts) {
    try {
      data = await mintRealtimeSecret(dep, { voice, instructions, language });
      deployment = dep;
      break;
    } catch (e) {
      lastErr = e;
      if (e.status === 429) break; // quota: do not hammer the fallback
      console.warn(`[realtime] ${dep} rejected (${e.extra?.upstreamStatus ?? e.status}); trying next`);
    }
  }
  if (!data) throw lastErr || new HttpError(502, 'realtime session could not be created');
  if (!data.value) throw new HttpError(502, 'realtime: upstream returned no client secret');

  const host = new URL(CONFIG.azureEndpoint).host;
  sendJson(res, 200, {
    ...data,
    // Compatibility shape: OpenAI-style client_secret object alongside Azure's top-level `value`.
    client_secret: { value: data.value, expires_at: data.expires_at },
    deployment,
    apiVersion: 'v1',
    region: CONFIG.azureRegion,
    webrtcUrl: `${CONFIG.azureEndpoint}openai/v1/realtime/calls`,
    webrtcFilteredUrl: `${CONFIG.azureEndpoint}openai/v1/realtime/calls?webrtcfilter=on`,
    websocketUrl: `wss://${host}/openai/v1/realtime?model=${encodeURIComponent(deployment)}`,
    voice,
    language,
  });
}

async function handleTranscribe(req, res) {
  if (!CONFIG.azureEndpoint || !CONFIG.azureKey) throw new HttpError(503, 'Azure OpenAI endpoint/key not configured');
  const ct = String(req.headers['content-type'] || '');
  if (!ct.startsWith('multipart/form-data')) throw new HttpError(415, 'send multipart/form-data with an audio field named "file"');
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > CONFIG.audioLimit + 64 * 1024) throw new HttpError(413, `Audio larger than ${CONFIG.audioLimit} bytes`);

  const { fields, file } = await readMultipart(req, { fileLimit: CONFIG.audioLimit, fieldName: 'file' });
  if (!file || !file.buffer.length) throw new HttpError(400, 'missing audio field "file"');

  const url = new URL(req.url, 'http://x');
  const langRaw = fields.language || url.searchParams.get('language') || 'auto';
  const language = /^[a-z]{2}(-[A-Za-z]{2})?$/.test(langRaw) ? langRaw.slice(0, 2).toLowerCase() : 'auto';

  // Give the upstream a sane filename extension so container sniffing works.
  const extFromMime = { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/flac': 'flac' };
  let filename = file.filename;
  if (!/\.[a-z0-9]{2,4}$/i.test(filename)) filename = `${filename}.${extFromMime[file.mimeType] || 'webm'}`;

  const fd = new FormData();
  fd.append('file', new Blob([file.buffer], { type: file.mimeType }), filename);
  if (language !== 'auto') fd.append('language', language);
  fd.append('response_format', 'json');
  if (typeof fields.prompt === 'string' && fields.prompt.length <= 1000) fd.append('prompt', fields.prompt);

  const upstream = `${CONFIG.azureEndpoint}openai/deployments/${encodeURIComponent(CONFIG.transcribeDeployment)}/audio/transcriptions?api-version=${CONFIG.transcribeApiVersion}`;
  const data = await azureFetch(upstream, { method: 'POST', headers: { 'api-key': CONFIG.azureKey }, body: fd }, 'transcribe');
  sendJson(res, 200, { text: typeof data.text === 'string' ? data.text : '', language, usage: data.usage });
}

async function handleImage(req, res) {
  if (!CONFIG.imageEndpoint || !CONFIG.imageKey) throw new HttpError(503, 'Azure image endpoint/key not configured');
  const rl = imageLimiter(clientIp(req));
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    throw new HttpError(429, `image rate limit: ${CONFIG.imageLimitPer10Min} per 10 minutes`);
  }
  const body = await readJson(req, CONFIG.jsonLimit);
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) throw new HttpError(400, '`prompt` is required');
  if (prompt.length > 4000) throw new HttpError(400, '`prompt` longer than 4000 characters');
  const size = IMAGE_SIZES.has(body.size) ? body.size : '1024x1024';
  const quality = IMAGE_QUALITIES.has(body.quality) ? body.quality : 'medium';
  const outputFormat = body.format === 'jpeg' || body.format === 'webp' ? body.format : 'png';

  const upstream = `${CONFIG.imageEndpoint}openai/deployments/${encodeURIComponent(CONFIG.imageDeployment)}/images/generations?api-version=${CONFIG.imageApiVersion}`;
  const data = await azureFetch(
    upstream,
    {
      method: 'POST',
      headers: { 'api-key': CONFIG.imageKey, 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, size, quality, n: 1, output_format: outputFormat }),
    },
    'image',
  );
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) throw new HttpError(502, 'image: upstream returned no image data');
  sendJson(res, 200, { b64, size: data.size || size, quality: data.quality || quality, format: data.output_format || outputFormat, usage: data.usage });
}

// ---------------------------------------------------------------------------
// Landing leads store (server/data/leads.json). The landing site (5174) and the
// platform (5173) are different origins, so localStorage is not shared; the
// landing POSTs each captured lead here and the platform polls GET /api/leads.
// ---------------------------------------------------------------------------
const LEADS_DIR = path.join(here, 'data');
const LEADS_FILE = path.join(LEADS_DIR, 'leads.json');
const LEADS_MAX_BYTES = 1024 * 1024; // 1 MB cap: oldest entries are dropped to stay under it
const LEAD_SOURCES = new Set(['landing_form', 'voice', 'chatbot', 'brochure', 'listing', 'callback', 'whatsapp', 'manual']);
const LEAD_INTERESTS = new Set(['shares', 'whole_unit', 'both']);
const UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term', 'ref'];
let leadsWriteChain = Promise.resolve();

function readLeadsSync() {
  try {
    const parsed = JSON.parse(fs.readFileSync(LEADS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err?.code === 'ENOENT') return [];
    console.error('[leads] store unreadable, starting empty:', err.message);
    return [];
  }
}

function normalisePhone(phone) {
  const digits = String(phone ?? '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('880')) return `+${digits}`;
  if (digits.startsWith('01')) return `+88${digits}`;
  return digits ? `+${digits}` : '';
}

function str(v, max) {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

/** Validate and normalise a landing lead payload; throws HttpError(400) on bad input. */
function sanitiseLead(body) {
  const name = str(body.name, 120);
  if (!name || name.length < 2) throw new HttpError(400, '`name` is required (2-120 characters)');
  const phone = normalisePhone(body.phone);
  if (!/^\+\d{10,15}$/.test(phone)) throw new HttpError(400, '`phone` must be a valid mobile number');
  const email = str(body.email, 160);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, '`email` is not valid');
  let source = str(body.source, 32) ?? 'landing_form';
  if (source === 'landing' || source === 'form') source = 'landing_form';
  if (!LEAD_SOURCES.has(source)) throw new HttpError(400, `\`source\` must be one of ${[...LEAD_SOURCES].join(', ')}`);
  const interest = LEAD_INTERESTS.has(body.interest) ? body.interest : undefined;
  const lang = body.lang === 'bn' ? 'bn' : body.lang === 'en' ? 'en' : undefined;
  const createdAtRaw = body.createdAt ?? body.ts;
  const createdAt = typeof createdAtRaw === 'string' && !Number.isNaN(Date.parse(createdAtRaw)) ? new Date(createdAtRaw).toISOString() : new Date().toISOString();
  const utmSrc = body.utm && typeof body.utm === 'object' ? body.utm : body.attribution && typeof body.attribution === 'object' ? body.attribution : undefined;
  let utm;
  if (utmSrc) {
    utm = {};
    for (const k of UTM_KEYS) {
      const v = str(utmSrc[k] ?? utmSrc[`utm_${k}`], 120);
      if (v) utm[k] = v;
    }
    if (!Object.keys(utm).length) utm = undefined;
  }
  return {
    id: str(body.id, 64) ?? `lead_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name,
    phone,
    email,
    interest,
    source,
    message: str(body.message, 2000),
    transcript: str(body.transcript, 20_000),
    propertySlug: str(body.propertySlug ?? body.property, 80),
    budgetBand: str(body.budgetBand ?? body.budget, 40),
    preferredTime: str(body.preferredTime, 80),
    lang,
    utm,
    page: str(body.page, 200),
    createdAt,
    receivedAt: new Date().toISOString(),
  };
}

async function handleLeadsGet(req, res) {
  const since = new URL(req.url, 'http://x').searchParams.get('since');
  let leads = readLeadsSync();
  if (since && !Number.isNaN(Date.parse(since))) leads = leads.filter((l) => l.receivedAt > since || l.createdAt > since);
  sendJson(res, 200, { leads, count: leads.length });
}

async function handleLeadsPost(req, res) {
  const body = await readJson(req, 64 * 1024);
  const lead = sanitiseLead(body);
  const result = await (leadsWriteChain = leadsWriteChain.then(async () => {
    const list = readLeadsSync();
    if (list.some((l) => l.phone === lead.phone && l.createdAt === lead.createdAt)) return { lead, duplicate: true };
    list.push(lead);
    let json = JSON.stringify(list, null, 1);
    let dropped = 0;
    while (Buffer.byteLength(json) > LEADS_MAX_BYTES && list.length > 1) {
      list.shift();
      dropped++;
      json = JSON.stringify(list, null, 1);
    }
    if (Buffer.byteLength(json) > LEADS_MAX_BYTES) throw new HttpError(413, 'lead larger than the 1 MB store');
    fs.mkdirSync(LEADS_DIR, { recursive: true });
    const tmp = `${LEADS_FILE}.tmp`;
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, LEADS_FILE);
    return { lead, duplicate: false, dropped };
  }).catch((err) => {
    // keep the chain alive for the next writer
    throw err;
  }));
  leadsWriteChain = leadsWriteChain.catch(() => {});
  sendJson(res, result.duplicate ? 200 : 201, { ok: true, lead: result.lead, duplicate: result.duplicate, ...(result.dropped ? { dropped: result.dropped } : {}) });
}


// ---------------------------------------------------------------------------
// Azure Speech TTS (REST). Used by the push-to-talk fallback so Bangla replies are
// spoken by a bn-BD neural voice instead of the browser's speechSynthesis.
// ---------------------------------------------------------------------------
const TTS_FORMATS = {
  mp3: { header: 'audio-24khz-96kbitrate-mono-mp3', mime: 'audio/mpeg' },
  pcm: { header: 'raw-24khz-16bit-mono-pcm', mime: 'audio/L16; rate=24000' },
  ogg: { header: 'ogg-24khz-16bit-mono-opus', mime: 'audio/ogg; codecs=opus' },
};
const BENGALI_RE = /[ঀ-৿]/;
const xmlEscape = (s) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);
/** 'bn' when Bengali script is present, 'en' when Latin letters are, otherwise null. */
function scriptLang(text) {
  if (!text) return null;
  const bn = (text.match(/[ঀ-৿]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  if (!bn && !en) return null;
  return bn >= en ? 'bn' : 'en';
}

async function handleTts(req, res) {
  if (!CONFIG.azureEndpoint || !CONFIG.azureKey) throw new HttpError(503, 'Azure endpoint/key not configured');
  const body = await readJson(req, 64 * 1024);
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) throw new HttpError(400, '`text` is required');
  if (text.length > 3000) throw new HttpError(400, '`text` longer than 3000 characters');
  const lang = body.lang === 'bn' || body.lang === 'en' ? body.lang : scriptLang(text) || 'en';
  const voice = typeof body.voice === 'string' && /^[A-Za-z]{2}-[A-Za-z]{2,4}-[A-Za-z0-9:.-]{2,64}$/.test(body.voice) ? body.voice : lang === 'bn' ? CONFIG.ttsVoiceBn : CONFIG.ttsVoiceEn;
  const fmt = TTS_FORMATS[body.format] ? body.format : 'mp3';
  const rate = typeof body.rate === 'string' && /^[+-]?\d{1,3}%$/.test(body.rate) ? body.rate : null;
  const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
  const inner = rate ? `<prosody rate="${rate}">${xmlEscape(text)}</prosody>` : xmlEscape(text);
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${locale}"><voice name="${voice}"><lang xml:lang="${locale}">${inner}</lang></voice></speak>`;
  const url = `${CONFIG.azureEndpoint}tts/cognitiveservices/v1`;
  let upstream;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Ocp-Apim-Subscription-Key': CONFIG.azureKey, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': TTS_FORMATS[fmt].header, 'User-Agent': 'lakeside-server' },
      body: ssml,
    });
  } catch (e) {
    throw new HttpError(502, `tts: upstream unreachable (${e.message})`);
  }
  if (!upstream.ok) {
    const detail = (await upstream.text().catch(() => '')).slice(0, 300);
    throw new HttpError(upstream.status === 429 ? 429 : 502, `tts: upstream ${upstream.status} ${detail}`.trim(), { upstreamStatus: upstream.status });
  }
  res.writeHead(200, { 'Content-Type': TTS_FORMATS[fmt].mime, 'Cache-Control': 'no-store', 'X-Voice': voice, 'X-Lang': lang });
  if (!upstream.body) return res.end();
  const reader = upstream.body.getReader();
  req.on('close', () => reader.cancel().catch(() => {}));
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (!res.write(value)) await new Promise((r) => res.once('drain', r));
  }
  res.end();
}

// ---------------------------------------------------------------------------
// Azure Voice Live proxy: browser <-ws-> this server <-wss-> Voice Live.
// The browser never sees the key. JSON events pass through both ways; the
// server owns session.update (policy + caller instructions, Azure neural voice,
// VAD, noise suppression, echo cancellation, pcm16 24 kHz, transcription) and
// switches the voice between the English and Bangla voices from the caller's
// transcript. Client control messages are prefixed `lp.`:
//   -> lp.start  { instructions, language: 'en'|'bn'|'auto', greetLang, context, tools, greet }
//   -> lp.update { instructions?, tools?, language? }   (manual language pin / unpin)
//   <- lp.ready  { voice, language, model, apiVersion, vad, switch }
//   <- lp.voice  { voice, language, reason }
//   <- lp.error  { message, code? }
// ---------------------------------------------------------------------------
const voiceSessions = new Set();
const CLIENT_PASSTHROUGH = new Set(['input_audio_buffer.append', 'input_audio_buffer.commit', 'input_audio_buffer.clear', 'response.cancel', 'response.create', 'conversation.item.create', 'conversation.item.truncate', 'conversation.item.delete']);

function voiceLiveHost() {
  if (CONFIG.voiceLiveHost) return CONFIG.voiceLiveHost.replace(/^wss?:\/\//, '').replace(/\/.*$/, '');
  if (!CONFIG.azureEndpoint) return null;
  const resource = new URL(CONFIG.azureEndpoint).host.split('.')[0];
  return `${resource}.services.ai.azure.com`;
}
function voiceLiveReady() {
  return !!(CONFIG.voiceLiveEnabled && CONFIG.azureKey && voiceLiveHost());
}
function voiceLiveUrl() {
  return `wss://${voiceLiveHost()}/voice-live/realtime?api-version=${encodeURIComponent(CONFIG.voiceLiveApiVersion)}&model=${encodeURIComponent(CONFIG.voiceLiveModel)}`;
}
function azureVoice(lang) {
  const name = lang === 'bn' ? CONFIG.voiceLiveVoiceBn : CONFIG.voiceLiveVoiceEn;
  const voice = { name, type: 'azure-standard' };
  if (/DragonHD/i.test(name)) voice.temperature = 0.8; // HD voices: a little expressiveness
  if (CONFIG.voiceLiveRate) voice.rate = CONFIG.voiceLiveRate;
  return voice;
}
function voiceLangLine(language) {
  return language === 'bn'
    ? 'Speak Bangla (বাংলা, everyday spoken Dhaka Bangla) by default. Switch to English only if the caller does.'
    : language === 'en'
      ? 'Speak English by default. If the caller speaks Bangla, reply in Bangla.'
      : 'Detect the language the caller speaks and always answer in that same language: Bangla in Bangla (everyday spoken Dhaka Bangla), English in English, mixed Banglish as spoken. Switch immediately if the caller switches mid-call. Never ask which language they prefer.';
}
function buildVoiceLiveSession({ instructions, language, tools, voiceLang, createResponse }) {
  const td =
    CONFIG.voiceLiveVad === 'azure_semantic_vad'
      ? { type: 'azure_semantic_vad', threshold: 0.3, prefix_padding_ms: 200, silence_duration_ms: 500, remove_filler_words: false }
      : { type: 'server_vad', threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 600 };
  td.create_response = createResponse;
  td.interrupt_response = true;
  const transcription = { model: CONFIG.transcribeDeployment, prompt: TRANSCRIBE_PROMPT };
  if (language === 'bn' || language === 'en') transcription.language = language;
  const session = {
    modalities: ['text', 'audio'],
    instructions,
    voice: azureVoice(voiceLang),
    input_audio_format: 'pcm16',
    output_audio_format: 'pcm16',
    input_audio_sampling_rate: 24000,
    turn_detection: td,
    input_audio_noise_reduction: { type: 'azure_deep_noise_suppression' },
    input_audio_echo_cancellation: { type: 'server_echo_cancellation' },
    input_audio_transcription: transcription,
  };
  if (Array.isArray(tools) && tools.length) {
    session.tools = tools;
    session.tool_choice = 'auto';
  }
  return session;
}
function sanitiseTools(tools) {
  // Passed through to Azure unchanged apart from dropping entries that are not function tools.
  if (!Array.isArray(tools)) return undefined;
  return tools.filter((t) => t && t.type === 'function' && typeof t.name === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(t.name)).slice(0, 32);
}

function handleVoiceSocket(client, req) {
  const ip = clientIp(req);
  const tag = `[voice ${ip} ${Math.random().toString(36).slice(2, 6)}]`;
  voiceSessions.add(client);
  const started = Date.now();
  let upstream = null;
  let closed = false;
  let language = 'auto'; // manual pin from the caller ('en' | 'bn') or 'auto'
  let context = 'public';
  let callerInstructions = '';
  let tools;
  let voiceLang = 'en'; // which Azure voice is currently configured
  let greet = false;
  let pendingVoiceLang = null;
  const strict = CONFIG.voiceLiveSwitch === 'strict';
  const userText = new Map(); // item_id -> accumulated transcript
  let strictTimer = null;
  let strictPending = false;
  let stats = { up: 0, down: 0, audioIn: 0, audioOut: 0, switches: 0 };

  const sendClient = (obj) => {
    if (client.readyState === WebSocket.OPEN) client.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
  };
  const sendUpstream = (obj) => {
    if (upstream && upstream.readyState === WebSocket.OPEN) {
      upstream.send(JSON.stringify(obj));
      stats.up++;
      return true;
    }
    return false;
  };
  const finish = (code, reason) => {
    if (closed) return;
    closed = true;
    clearInterval(ping);
    clearTimeout(strictTimer);
    voiceSessions.delete(client);
    try {
      if (client.readyState === WebSocket.OPEN || client.readyState === WebSocket.CONNECTING) client.close(code, String(reason || '').slice(0, 120));
    } catch {
      /* ignore */
    }
    try {
      upstream?.close(1000);
    } catch {
      /* ignore */
    }
    console.log(`${tag} closed ${code} ${reason || ''} after ${Math.round((Date.now() - started) / 1000)}s  up=${stats.up} down=${stats.down} audioIn=${stats.audioIn} audioOut=${stats.audioOut} switches=${stats.switches}`);
  };
  const ping = setInterval(() => {
    if (client.readyState === WebSocket.OPEN) client.ping();
    if (upstream?.readyState === WebSocket.OPEN) upstream.ping();
  }, 20_000);

  const fullInstructions = () =>
    [CONTEXT_PREAMBLE[context] || CONTEXT_PREAMBLE.public, CONVERSATION_POLICY, callerInstructions || 'You are the Lakeside Pavilion voice assistant. Be warm, concise and accurate; answer only from the facts you have been given.', voiceLangLine(language)].join('\n\n');

  const pushSession = (why) => {
    const session = buildVoiceLiveSession({ instructions: fullInstructions(), language, tools, voiceLang, createResponse: !strict });
    sendUpstream({ type: 'session.update', session });
    if (why !== 'start') sendClient({ type: 'lp.voice', voice: session.voice.name, language: voiceLang, reason: why });
  };

  const switchVoice = (lang, why) => {
    if (lang !== 'bn' && lang !== 'en') return;
    if (lang === voiceLang) return;
    voiceLang = lang;
    stats.switches++;
    sendUpstream({ type: 'session.update', session: { voice: azureVoice(lang) } });
    sendClient({ type: 'lp.voice', voice: azureVoice(lang).name, language: lang, reason: why });
  };

  // strict mode: the response is created only after the transcript (or a short timeout)
  const strictCreate = (why) => {
    if (!strict || !strictPending) return;
    strictPending = false;
    clearTimeout(strictTimer);
    strictTimer = null;
    sendUpstream({ type: 'response.create' });
    if (why) stats[why] = (stats[why] || 0) + 1;
  };

  const onUpstreamEvent = (raw) => {
    let ev;
    try {
      ev = JSON.parse(raw);
    } catch {
      return;
    }
    stats.down++;
    const type = ev.type;
    if (type === 'response.audio.delta') stats.audioOut++;
    else if (type === 'session.updated' && pendingVoiceLang) {
      pendingVoiceLang = null;
    } else if (type === 'session.updated' && greet) {
      greet = false;
      sendUpstream({ type: 'response.create' });
    } else if (type === 'input_audio_buffer.speech_stopped' && strict) {
      strictPending = true;
      clearTimeout(strictTimer);
      strictTimer = setTimeout(() => strictCreate('strictTimeouts'), 1500);
    } else if (type === 'conversation.item.input_audio_transcription.delta') {
      const id = String(ev.item_id || '');
      const text = (userText.get(id) || '') + String(ev.delta || '');
      userText.set(id, text);
      if (language === 'auto' && CONFIG.voiceLiveSwitch !== 'off') {
        const lang = scriptLang(text);
        if (lang) switchVoice(lang, 'transcript');
      }
    } else if (type === 'conversation.item.input_audio_transcription.completed' || type === 'conversation.item.input_audio_transcription.failed') {
      const id = String(ev.item_id || '');
      const text = String(ev.transcript || userText.get(id) || '');
      userText.delete(id);
      if (language === 'auto' && CONFIG.voiceLiveSwitch !== 'off') {
        const lang = scriptLang(text);
        if (lang) switchVoice(lang, 'transcript');
      }
      strictCreate('strictCreates');
    } else if (type === 'error') {
      const code = ev.error?.code;
      if (code !== 'response_cancel_not_active' && code !== 'conversation_already_has_active_response') console.warn(`${tag} upstream error ${code || ''} ${String(ev.error?.message || '').slice(0, 160)}`);
    }
    sendClient(raw);
  };

  const openUpstream = () => {
    const url = voiceLiveUrl();
    upstream = new WebSocket(url, { headers: { 'api-key': CONFIG.azureKey }, handshakeTimeout: 15_000 });
    upstream.on('unexpected-response', (_r, res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        console.error(`${tag} voice live handshake ${res.statusCode}: ${body.slice(0, 200)}`);
        sendClient({ type: 'lp.error', message: `Voice Live handshake failed (${res.statusCode})`, code: 'handshake' });
        finish(1011, 'upstream handshake failed');
      });
    });
    upstream.on('error', (e) => {
      console.error(`${tag} voice live error: ${e.message}`);
      sendClient({ type: 'lp.error', message: 'Voice Live connection error', code: 'upstream' });
      finish(1011, 'upstream error');
    });
    upstream.on('close', (code, reason) => {
      if (closed) return;
      sendClient({ type: 'lp.error', message: `Voice Live closed (${code})`, code: 'upstream_closed' });
      finish(1011, `upstream closed ${code} ${reason}`);
    });
    upstream.on('open', () => {
      pushSession('start');
      sendClient({ type: 'lp.ready', voice: azureVoice(voiceLang).name, language: voiceLang, model: CONFIG.voiceLiveModel, apiVersion: CONFIG.voiceLiveApiVersion, vad: CONFIG.voiceLiveVad, switch: CONFIG.voiceLiveSwitch });
    });
    upstream.on('message', (data) => onUpstreamEvent(data.toString()));
  };

  client.on('message', (data, isBinary) => {
    if (isBinary) return; // audio travels as base64 JSON, same as upstream
    let ev;
    try {
      ev = JSON.parse(data.toString());
    } catch {
      return;
    }
    const type = String(ev.type || '');
    if (type === 'lp.start') {
      if (upstream) return;
      callerInstructions = typeof ev.instructions === 'string' ? ev.instructions.trim().slice(0, 20_000) : '';
      language = ev.language === 'bn' || ev.language === 'en' ? ev.language : 'auto';
      context = ['public', 'investor', 'admin'].includes(ev.context) ? ev.context : 'public';
      tools = sanitiseTools(ev.tools);
      greet = ev.greet !== false;
      voiceLang = language !== 'auto' ? language : ev.greetLang === 'bn' ? 'bn' : 'en';
      openUpstream();
      return;
    }
    if (type === 'lp.update') {
      if (typeof ev.instructions === 'string') callerInstructions = ev.instructions.trim().slice(0, 20_000);
      if (ev.tools !== undefined) tools = sanitiseTools(ev.tools);
      if (ev.language === 'bn' || ev.language === 'en' || ev.language === 'auto' || ev.language === null) language = ev.language || 'auto';
      if (language !== 'auto') voiceLang = language;
      pendingVoiceLang = voiceLang;
      pushSession('update');
      return;
    }
    if (!upstream) return;
    if (type === 'input_audio_buffer.append') {
      if (typeof ev.audio !== 'string' || ev.audio.length > 400_000) return;
      stats.audioIn++;
      sendUpstream({ type: 'input_audio_buffer.append', audio: ev.audio });
      return;
    }
    if (type === 'response.create' && strict) {
      strictPending = false;
      clearTimeout(strictTimer);
    }
    if (type === 'conversation.item.create' && language === 'auto' && CONFIG.voiceLiveSwitch !== 'off' && ev.item?.type === 'message' && ev.item.role === 'user' && Array.isArray(ev.item.content)) {
      // Typed turns are not transcribed upstream, so pick the voice from the typed text here.
      const typed = ev.item.content.map((c) => (c && typeof c.text === 'string' ? c.text : '')).join(' ');
      const lang = scriptLang(typed);
      if (lang) switchVoice(lang, 'text');
    }
    if (CLIENT_PASSTHROUGH.has(type)) sendUpstream(ev);
  });
  client.on('close', (code, reason) => finish(code || 1000, `client ${reason || ''}`.trim()));
  client.on('error', (e) => finish(1011, `client error ${e.message}`));
  // Auto-close idle sockets that never start a session.
  setTimeout(() => {
    if (!upstream && !closed) finish(1008, 'no lp.start');
  }, 15_000).unref();
  console.log(`${tag} open (sessions=${voiceSessions.size})`);
}

const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024, perMessageDeflate: false });

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------
const routes = {
  'GET /api/health': handleHealth,
  'POST /api/chat': handleChat,
  'POST /api/realtime/token': handleRealtimeToken,
  'POST /api/transcribe': handleTranscribe,
  'POST /api/image': handleImage,
  'POST /api/tts': handleTts,
  'GET /api/leads': handleLeadsGet,
  'POST /api/leads': handleLeadsPost,
};

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const pathname = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '') || '/';
  res.on('close', () => {
    const note = res.writableFinished ? '' : ' (client aborted)';
    console.log(`${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${Date.now() - started}ms${note}`);
  });

  const originOk = applyCors(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(originOk ? 204 : 403);
    return res.end();
  }
  if (!originOk) return sendJson(res, 403, { error: 'origin not allowed' });

  const handler = routes[`${req.method} ${pathname}`];
  if (!handler) {
    if (pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'not found' });
    return sendJson(res, 404, { error: 'not found', hint: 'API lives under /api/' });
  }

  const rl = globalLimiter(clientIp(req));
  res.setHeader('X-RateLimit-Limit', String(CONFIG.rateLimitPerMinute));
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter));
    return sendJson(res, 429, { error: 'rate limit exceeded', retryAfter: rl.retryAfter });
  }

  try {
    await handler(req, res);
  } catch (err) {
    if (res.headersSent) {
      if (!res.writableEnded) res.end();
      return;
    }
    if (err instanceof HttpError) {
      if (err.status >= 500) console.error(`[${pathname}] ${err.status}: ${err.message}`);
      return sendJson(res, err.status, { error: err.message, ...(err.extra || {}) });
    }
    console.error(`[${pathname}] unhandled:`, err?.stack || err);
    return sendJson(res, 500, { error: 'internal error' });
  }
});

server.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '');
  const reject = (status, text) => {
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroy();
  };
  if (pathname !== '/api/voice/ws') return reject(404, 'Not Found');
  const origin = req.headers.origin;
  if (origin && !CONFIG.corsOrigins.has(origin)) return reject(403, 'Forbidden');
  if (!voiceLiveReady()) return reject(503, 'Voice Live not configured');
  if (voiceSessions.size >= CONFIG.voiceLiveMaxSessions) return reject(503, 'Too many voice sessions');
  const rl = globalLimiter(clientIp(req));
  if (!rl.ok) return reject(429, 'Too Many Requests');
  wss.handleUpgrade(req, socket, head, (ws) => handleVoiceSocket(ws, req));
});

server.keepAliveTimeout = 65_000;
server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE') {
    // dev-all starts every process; a proxy already running elsewhere is fine, the others keep going.
    console.error(`[server] port ${CONFIG.port} is already in use on ${CONFIG.host} — another server/index.mjs is probably running; leaving it to serve.`);
    process.exit(0);
  }
  console.error('[server] failed to start:', err?.message || err);
  process.exit(1);
});
server.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`[server] listening on http://${CONFIG.host}:${CONFIG.port}  chat=${CONFIG.chatModel}  realtime=${CONFIG.realtimeDeployment}  voiceLive=${voiceLiveReady() ? `${CONFIG.voiceLiveModel}@${voiceLiveHost()} (${CONFIG.voiceLiveVoiceEn} / ${CONFIG.voiceLiveVoiceBn}, ${CONFIG.voiceLiveVad}, switch=${CONFIG.voiceLiveSwitch})` : 'off'}  cors=${[...CONFIG.corsOrigins].join(' ')}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
  });
}
