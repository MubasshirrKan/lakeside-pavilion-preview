// Voice guide for the landing page: Azure gpt-realtime over WebRTC with an
// ephemeral token from /api/realtime/token, mic + output levels for the orb,
// dual transcript, interrupt, mute, captions, language pin. Fallback when the
// token / SDP / WebRTC fails but the mic works: push-to-talk -> /api/transcribe
// -> /api/chat -> speechSynthesis (plus a small text input).
// Plain ES module port of app/src/ai/useRealtime.ts (no React).

import './voice.css';
import { OrbRenderer } from './orb.js';
import { chatSystem, voiceInstructions } from './knowledge.js';
import { getAttribution, track } from './track.js';
import { PREVIEW_ONLY } from './config.js';

const PHONE_RE = /(\+?88)?0?1[3-9]\d{2}[\s-]?\d{6}|\+\d{10,15}/;
const NAME_RE = /(?:my name is|this is|i am|i'm|আমার নাম)\s+([A-Za-zঀ-৿][A-Za-zঀ-৿ .'-]{1,40})/i;
const BENGALI = /[ঀ-৿]/;
const STATE_LABEL = { idle: 'Idle', connecting: 'Connecting…', listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking', ended: 'Ended', error: 'Error' };
const SERVER_DOWN = 'Start the local server (node server/index.mjs) and try again.';
const MIC_BLOCKED = 'Microphone access was blocked. Allow the microphone and try again.';

const newId = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const hasBangla = (s) => BENGALI.test(s || '');
/** 'bn' when Bengali script dominates, 'en' when Latin dominates, null otherwise. */
export function detectScriptLang(text) {
  if (!text) return null;
  const bn = (text.match(/[ঀ-৿]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  if (!bn && !en) return null;
  return bn >= en ? 'bn' : 'en';
}

export function initVoice({ onLead } = {}) {
  if (window.__lpVoice) return window.__lpVoice;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const debug = (window.__voiceDebug = window.__voiceDebug || []);
  const log = (t) => { debug.push(t); if (debug.length > 200) debug.splice(0, debug.length - 200); };

  // ---------- state ----------
  let root = null, orb = null, ui = null;
  let state = 'idle';
  let mode = 'realtime';          // 'realtime' | 'fallback'
  let active = false;
  let muted = false;
  let captions = true;
  let override = null;            // 'en' | 'bn' | null
  let lines = [];                 // { id, role, text, final }
  let leadDone = false;
  let pc = null, dc = null, mic = null, audioEl = null, ac = null, raf = 0, abort = null, recorder = null, chunks = [];
  const analysers = {};
  const levels = { mic: 0, out: 0 };
  const pendingUser = new Map();  // item_id -> line id
  const pendingAssistant = new Map();
  let fallbackMessages = [];
  let ptt = 'idle';               // idle | recording | transcribing
  let pttDownAt = 0;

  // ---------- DOM ----------
  function build() {
    if (root) return;
    root = el('div', 'voice voice--agent');
    root.id = 'voice-agent';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'AI guide');
    root.hidden = true;

    const bg = el('img', 'voice__bg'); bg.src = '/img/ai-orb-backdrop-1920.webp'; bg.alt = ''; bg.decoding = 'async';
    const scrim = el('div', 'voice__scrim');
    const top = el('div', 'voice__top');
    const eyebrow = el('p', 'voice__eyebrow', 'AI Guide');
    const x = el('button', 'voice__btn voice__x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    top.append(eyebrow, x);

    const stage = el('div', 'voice__stage');
    const canvas = el('canvas', 'voice__orb'); canvas.setAttribute('aria-hidden', 'true');
    const stateLine = el('p', 'voice__state', 'Idle'); stateLine.setAttribute('aria-live', 'polite');
    const linesEl = el('div', 'voice__lines'); linesEl.setAttribute('aria-live', 'polite');
    const lead = el('p', 'voice__lead'); lead.hidden = true;
    const hint = el('p', 'voice__hint'); hint.hidden = true;
    stage.append(canvas, stateLine, linesEl, lead, hint);

    const bottom = el('div', 'voice__bottom');
    const fallback = el('div', 'voice__fallback'); fallback.hidden = true;
    const pttBtn = el('button', 'voice__btn voice__ptt', 'Hold to talk'); pttBtn.type = 'button';
    const input = el('input', 'voice__input'); input.type = 'text'; input.placeholder = 'Or type a question…'; input.setAttribute('aria-label', 'Type a question');
    const send = el('button', 'voice__btn', 'Send'); send.type = 'button';
    fallback.append(pttBtn, input, send);

    const controls = el('div', 'voice__controls');
    const muteBtn = el('button', 'voice__btn', 'Mute'); muteBtn.type = 'button';
    const endBtn = el('button', 'voice__btn', 'End call'); endBtn.type = 'button';
    const capBtn = el('button', 'voice__btn', 'Captions on'); capBtn.type = 'button'; capBtn.setAttribute('aria-pressed', 'true');
    const seg = el('div', 'voice__seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Language');
    const segBtns = [['auto', 'Auto'], ['en', 'EN'], ['bn', 'বাংলা']].map(([v, label]) => {
      const b = el('button', 'voice__btn' + (v === 'bn' ? ' is-bn' : ''), label); b.type = 'button'; b.dataset.lang = v; b.setAttribute('aria-pressed', String(v === 'auto'));
      return b;
    });
    seg.append(...segBtns);
    const chatBtn = el('button', 'voice__btn', 'Text chat instead'); chatBtn.type = 'button'; chatBtn.hidden = true;
    controls.append(muteBtn, endBtn, capBtn, seg, chatBtn);
    bottom.append(fallback, controls);

    root.append(bg, scrim, top, stage, bottom);
    document.body.appendChild(root);
    ui = { x, canvas, stateLine, linesEl, lead, hint, fallback, pttBtn, input, send, muteBtn, endBtn, capBtn, segBtns, chatBtn };

    x.addEventListener('click', close);
    endBtn.addEventListener('click', () => { if (state === 'ended' || state === 'idle') close(); else stop(); });
    muteBtn.addEventListener('click', () => setMuted(!muted));
    capBtn.addEventListener('click', () => { captions = !captions; capBtn.textContent = captions ? 'Captions on' : 'Captions off'; capBtn.setAttribute('aria-pressed', String(captions)); linesEl.hidden = !captions; });
    segBtns.forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang === 'auto' ? null : b.dataset.lang)));
    chatBtn.addEventListener('click', () => { close(); const fab = document.querySelector('.chatfab'); if (fab) fab.click(); else window.dispatchEvent(new CustomEvent('lp:open-chat')); });
    // Push-to-talk: hold (pointerdown/up) or click to start, click again to stop.
    pttBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); if (ptt === 'recording') { pttStop(); return; } pttDownAt = performance.now(); pttStart(); });
    const up = () => { if (ptt === 'recording' && performance.now() - pttDownAt > 350) pttStop(); };
    pttBtn.addEventListener('pointerup', up); pttBtn.addEventListener('pointercancel', up); pttBtn.addEventListener('pointerleave', up);
    const submit = () => { const t = input.value.trim(); if (!t) return; input.value = ''; sendText(t); };
    send.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  }

  function setState(s, errText) {
    state = s;
    if (!ui) return;
    ui.stateLine.textContent = (s === 'error' ? (errText || 'Error') : STATE_LABEL[s] || s) + (ui.stateLine.dataset.left && s !== 'ended' && s !== 'error' ? ` · ${ui.stateLine.dataset.left}` : '');
    ui.stateLine.classList.toggle('is-error', s === 'error');
    orb?.setState(s);
    ui.muteBtn.disabled = !mic;
  }
  function setError(msg) { if (!ui) return; ui.hint.textContent = msg || ''; ui.hint.hidden = !msg; }

  function renderLines() {
    if (!ui) return;
    const list = ui.linesEl;
    for (const l of lines) {
      let node = list.querySelector(`[data-id="${l.id}"]`);
      if (!node) { node = el('div', `voice__line voice__line--${l.role}`); node.dataset.id = l.id; list.appendChild(node); }
      if (node.textContent !== l.text) node.textContent = l.text;
      node.classList.toggle('is-pending', !l.final);
      node.classList.toggle('is-bn', hasBangla(l.text));
    }
    list.scrollTop = list.scrollHeight;
  }
  function upsertLine(id, role, patch) {
    const idx = lines.findIndex((l) => l.id === id);
    if (idx < 0) lines = [...lines, { id, role, text: patch.text ?? patch.delta ?? '', final: !!patch.final }].slice(-60);
    else {
      const cur = lines[idx];
      lines[idx] = { ...cur, text: patch.text !== undefined ? patch.text : cur.text + (patch.delta ?? ''), final: patch.final ?? cur.final };
    }
    renderLines();
  }
  const transcriptText = () => lines.filter((l) => l.text.trim() && l.text !== '…').map((l) => `${l.role === 'user' ? 'User' : 'Assistant'}: ${l.text.trim()}`).join('\n');

  // ---------- audio analysis ----------
  function ensureAC() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
    if (ac?.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  function attachAnalyser(stream, which) {
    const ctx = ensureAC(); if (!ctx) return;
    try { const src = ctx.createMediaStreamSource(stream); const an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.6; src.connect(an); analysers[which] = an; }
    catch (e) { console.warn('[voice] analyser failed', e); }
  }
  function startMeter() {
    cancelAnimationFrame(raf);
    const buf = new Uint8Array(256);
    const rms = (an) => { if (!an) return 0; an.getByteTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; } return Math.min(1, Math.sqrt(s / buf.length) * 4); };
    const tick = () => { raf = requestAnimationFrame(tick); levels.mic = muted ? 0 : rms(analysers.mic); levels.out = rms(analysers.out); orb?.setLevels(levels); };
    tick();
  }

  // ---------- teardown ----------
  function teardown() {
    active = false;
    abort?.abort(); abort = null;
    cancelAnimationFrame(raf);
    try { dc?.close(); } catch {} dc = null;
    try { pc?.getSenders().forEach((s) => s.track?.stop()); pc?.close(); } catch {} pc = null;
    mic?.getTracks().forEach((t) => t.stop()); mic = null;
    if (audioEl) { audioEl.pause(); audioEl.srcObject = null; audioEl.remove(); audioEl = null; }
    for (const k of Object.keys(analysers)) delete analysers[k];
    if (ac) { ac.close().catch(() => {}); ac = null; }
    try { if (recorder?.state === 'recording') recorder.stop(); } catch {} recorder = null;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    levels.mic = 0; levels.out = 0; orb?.setLevels(levels);
    ptt = 'idle'; if (ui) { ui.pttBtn.classList.remove('is-recording'); ui.pttBtn.textContent = 'Hold to talk'; }
  }

  // ---------- lead capture ----------
  function heuristicLead() {
    if (leadDone) return null;
    const userText = lines.filter((l) => l.role === 'user').map((l) => l.text).join('\n');
    const phoneM = PHONE_RE.exec(userText); if (!phoneM) return null;
    const nameM = NAME_RE.exec(userText);
    const name = nameM?.[1]?.trim().split(/\s+(?:and|,|phone|number|আমার)/i)[0] || 'Voice caller';
    const lang = override || detectScriptLang(userText) || document.documentElement.lang || 'en';
    const lead = { id: newId('lead'), ts: new Date().toISOString(), name, phone: phoneM[0].replace(/[\s-]/g, ''), source: 'voice', transcript: `[voice ${new Date().toISOString()}]\n${transcriptText()}`, lang, attribution: getAttribution() };
    try { const all = JSON.parse(localStorage.getItem('lp:leads') || '[]'); all.push(lead); localStorage.setItem('lp:leads', JSON.stringify(all)); } catch {}
    leadDone = true;
    window.dispatchEvent(new CustomEvent('lp:lead', { detail: lead }));
    try { onLead?.(lead); } catch (e) { console.warn('[voice] onLead', e); }
    track('lead_submitted', { source: 'voice' });
    if (ui) { ui.lead.textContent = `Saved for a call-back: ${name}, ${lead.phone}.`; ui.lead.hidden = false; }
    return lead;
  }

  // Client decision 2026-10-19: calls are capped at 2 minutes (basic information only). A countdown is shown next to
  // the state label; at 1:40 the model gets a wrap-up notice; at 2:00 the call ends.
  const CALL_LIMIT_MS = 120000, WRAP_UP_AT_MS = 100000;
  let callStartedAt = 0, limitTimer = null, tickTimer = null, wrapUpSent = false;
  function fmtLeft(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  function startLimit() {
    clearLimit(); callStartedAt = Date.now(); wrapUpSent = false;
    tickTimer = setInterval(() => {
      if (!ui) return;
      const left = CALL_LIMIT_MS - (Date.now() - callStartedAt);
      ui.stateLine.dataset.left = fmtLeft(left); setState(state);
      if (!wrapUpSent && left <= CALL_LIMIT_MS - WRAP_UP_AT_MS) {
        wrapUpSent = true;
        sendEvent({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '[Wrap-up notice from the system: about 20 seconds remain in this 2-minute call. Finish in one sentence, offer a call-back or registration, and say goodbye in the caller\'s language.]' }] } });
        sendEvent({ type: 'response.create' });
      }
    }, 500);
    limitTimer = setTimeout(() => { stop('limit'); }, CALL_LIMIT_MS);
  }
  function clearLimit() { if (limitTimer) clearTimeout(limitTimer); if (tickTimer) clearInterval(tickTimer); limitTimer = tickTimer = null; if (ui) delete ui.stateLine.dataset.left; }
  function stop(reason) {
    heuristicLead();
    clearLimit();
    teardown();
    setState('ended');
    if (ui) { ui.endBtn.textContent = 'Close'; if (reason === 'limit') setError('This call reached its 2-minute limit. For more, register on the platform or request a call-back.'); }
  }

  // ---------- realtime ----------
  const sendEvent = (obj) => { if (dc && dc.readyState === 'open') dc.send(JSON.stringify(obj)); };
  const TRANSCRIBE_PROMPT = 'Speaker is in Bangladesh and speaks Bangla or English, sometimes mixed. Write Bangla in Bengali script; write English in Latin letters. Vocabulary: Lakeside Pavilion, Purbachal, Dhaka, share, taka, lakh, bKash, Nagad, Rocket, KYC, NID, portfolio, buy-back, maturity, profit, loss, register, brochure, call-back.';
  const scriptClass = (t) => { const bn = (t.match(/[\u0980-\u09FF]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length, ot = (t.match(/[\u0370-\u03FF\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/g) || []).length; if (!bn && !la && !ot) return 'none'; if (bn >= la && bn >= ot) return 'bn'; return ot > la ? 'other' : 'latin'; };
  let lockedLang = null;
  function maybeLockTranscript(text, from) {
    if (lockedLang || override) return false;
    const c = scriptClass(text);
    if (c === 'bn' || (from === 'user' && c === 'other')) { lockedLang = 'bn'; sessionUpdate(null); return c === 'other'; }
    return false;
  }
  function sessionUpdate(ov) {
    const transcription = { model: 'gpt-4o-transcribe', prompt: TRANSCRIBE_PROMPT };
    if (ov) transcription.language = ov; else if (lockedLang) transcription.language = lockedLang;
    sendEvent({ type: 'session.update', session: { type: 'realtime', instructions: voiceInstructions(ov), audio: { input: { transcription, turn_detection: { type: 'server_vad', threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 600, create_response: true, interrupt_response: true } } } } });
  }
  const lineForUser = (itemId) => { let id = pendingUser.get(itemId) ?? pendingUser.get('current'); if (!id) id = newId('tl'); pendingUser.set(itemId, id); pendingUser.delete('current'); return id; };
  const lineForAssistant = (itemId) => { let id = pendingAssistant.get(itemId); if (!id) { id = newId('tl'); pendingAssistant.set(itemId, id); } return id; };

  function onServerEvent(raw) {
    let ev; try { ev = JSON.parse(raw); } catch { return; }
    const type = String(ev.type || ''); log(type);
    const itemId = String(ev.item_id ?? ev.response_id ?? '');
    switch (type) {
      case 'session.created': case 'session.updated':
        if (state === 'connecting') { setState('listening'); startLimit(); } break;
      case 'input_audio_buffer.speech_started': {
        sendEvent({ type: 'response.cancel' }); sendEvent({ type: 'output_audio_buffer.clear' });
        setState('listening');
        const id = newId('tl'); pendingUser.set(itemId || 'current', id); upsertLine(id, 'user', { text: '…', final: false }); break;
      }
      case 'input_audio_buffer.speech_stopped': setState('thinking'); break;
      case 'conversation.item.input_audio_transcription.delta': {
        const id = lineForUser(itemId); const cur = lines.find((l) => l.id === id);
        upsertLine(id, 'user', { text: `${cur && cur.text !== '…' ? cur.text : ''}${String(ev.delta ?? '')}`, final: false }); break;
      }
      case 'conversation.item.input_audio_transcription.completed': {
        const id = lineForUser(itemId); const raw = String(ev.transcript ?? '').trim(); const misread = maybeLockTranscript(raw, 'user');
        upsertLine(id, 'user', { text: misread ? '(…)' : raw || '…', final: true }); if (!misread) heuristicLead(); break;
      }
      case 'conversation.item.input_audio_transcription.failed': upsertLine(lineForUser(itemId), 'user', { text: '(…)', final: true }); break;
      case 'response.created': setState('thinking'); break;
      case 'output_audio_buffer.started': setState('speaking'); break;
      case 'response.output_audio_transcript.delta': case 'response.audio_transcript.delta': case 'response.output_text.delta': case 'response.text.delta':
        if (state !== 'speaking') setState('speaking');
        upsertLine(lineForAssistant(itemId), 'assistant', { delta: String(ev.delta ?? '') }); break;
      case 'response.output_audio_transcript.done': case 'response.audio_transcript.done': case 'response.output_text.done': case 'response.text.done': {
        const text = String(ev.transcript ?? ev.text ?? ''); upsertLine(lineForAssistant(itemId), 'assistant', text ? { text, final: true } : { final: true }); if (text) maybeLockTranscript(text, 'assistant'); break;
      }
      case 'output_audio_buffer.stopped': case 'output_audio_buffer.cleared':
        if (state === 'speaking') setState('listening'); break;
      case 'response.done': {
        const r = ev.response; if (r?.status === 'failed') setError(r.status_details?.error?.message || 'Response failed');
        if (state === 'thinking') setState('listening'); break;
      }
      case 'error': {
        const e = ev.error; console.warn('[voice] server error', e);
        if (e?.code !== 'response_cancel_not_active' && e?.code !== 'conversation_already_has_active_response') setError(e?.message || 'Realtime error'); break;
      }
      default: break;
    }
  }

  function enterFallback(reason, detail) {
    console.warn('[voice] fallback mode:', reason, detail || '');
    log(`fallback:${reason}`);
    mode = 'fallback';
    startLimit();
    fallbackMessages = [];
    if (ui) { ui.fallback.hidden = false; ui.pttBtn.hidden = !mic; }
    if (reason === 'mic') { setState('error', MIC_BLOCKED); setError('You can still type below, or use the text chat.'); if (ui) ui.chatBtn.hidden = false; }
    else { setState('idle'); setError(detail ? (/failed to fetch|networkerror|load failed/i.test(detail) ? SERVER_DOWN : `Live voice unavailable (${detail}). Using push-to-talk.`) : 'Live voice unavailable. Using push-to-talk.'); }
    if (mic && !analysers.mic) { attachAnalyser(mic, 'mic'); startMeter(); }
  }

  async function start() {
    teardown();
    if (PREVIEW_ONLY) {
      setState('error', 'Frontend preview');
      setError('Live voice is not connected in this frontend preview. No microphone or API access is needed.');
      return;
    }
    mode = 'realtime'; leadDone = false; lines = []; pendingUser.clear(); pendingAssistant.clear(); fallbackMessages = [];
    if (ui) { ui.linesEl.textContent = ''; ui.lead.hidden = true; ui.fallback.hidden = true; ui.chatBtn.hidden = true; ui.endBtn.textContent = 'End call'; }
    setError(null);
    active = true;
    setState('connecting');
    const ctl = new AbortController(); abort = ctl;

    // 1. microphone
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia unavailable');
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { if (!active) return; enterFallback('mic', e?.message || String(e)); return; }
    if (!active) { mic.getTracks().forEach((t) => t.stop()); mic = null; return; }
    mic.getAudioTracks().forEach((t) => (t.enabled = !muted));
    attachAnalyser(mic, 'mic'); startMeter(); setState('connecting');

    // 2. ephemeral token
    let token;
    try {
      const res = await fetch('/api/realtime/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ instructions: voiceInstructions(override), language: override || 'auto' }), signal: ctl.signal });
      log(`token:${res.status}`);
      if (!res.ok) { let msg = `HTTP ${res.status}`; try { const j = await res.json(); msg = j.error || j.message || msg; } catch {} throw new Error(msg); }
      token = await res.json();
      if (!token.client_secret?.value && token.value) token.client_secret = { value: token.value, expires_at: token.expires_at || 0 };
      if (!token.client_secret?.value || !token.webrtcUrl) throw new Error('Realtime token response incomplete');
    } catch (e) { if (!active || ctl.signal.aborted) return; enterFallback('token', e?.message || String(e)); return; }

    // 3. WebRTC
    if (typeof RTCPeerConnection === 'undefined') { enterFallback('webrtc'); return; }
    try {
      pc = new RTCPeerConnection();
      audioEl = document.createElement('audio'); audioEl.autoplay = true; audioEl.setAttribute('playsinline', 'true'); audioEl.style.display = 'none'; document.body.appendChild(audioEl);
      pc.ontrack = (ev) => { const stream = ev.streams[0] || new MediaStream([ev.track]); audioEl.srcObject = stream; audioEl.play().catch(() => {}); attachAnalyser(stream, 'out'); };
      pc.onconnectionstatechange = () => { if (!active) return; log(`pc:${pc.connectionState}`); if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') setState('error', 'Connection lost'); };
      for (const t of mic.getTracks()) pc.addTrack(t, mic);
      dc = pc.createDataChannel('oai-events');
      dc.onopen = () => { log('dc:open'); sessionUpdate(override); if (state === 'connecting') setState('listening'); track('voice_call_started', { mode: 'realtime' }); };
      dc.onmessage = (ev) => onServerEvent(String(ev.data));
      dc.onclose = () => { log('dc:close'); if (active && state !== 'ended') setState('ended'); };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const res = await fetch(token.webrtcUrl, { method: 'POST', headers: { Authorization: `Bearer ${token.client_secret.value}`, 'Content-Type': 'application/sdp' }, body: offer.sdp, signal: ctl.signal });
      log(`sdp:${res.status}`);
      if (!res.ok) { const body = await res.text().catch(() => ''); throw Object.assign(new Error(`SDP exchange failed (${res.status}) ${body.slice(0, 200)}`), { sdp: true }); }
      const answer = await res.text();
      if (!active) return;
      await pc.setRemoteDescription({ type: 'answer', sdp: answer });
    } catch (e) {
      if (!active || ctl.signal.aborted) return;
      const isSdp = !!e?.sdp;
      try { pc?.close(); } catch {} pc = null; dc = null;
      enterFallback(isSdp ? 'sdp' : 'webrtc', e?.message || String(e));
    }
  }

  // ---------- mute / language ----------
  function setMuted(m) {
    muted = m;
    mic?.getAudioTracks().forEach((t) => (t.enabled = !m));
    if (ui) { ui.muteBtn.textContent = m ? 'Unmute' : 'Mute'; ui.muteBtn.setAttribute('aria-pressed', String(m)); }
  }
  function setLang(l) {
    override = l;
    ui?.segBtns.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.lang === 'auto' ? null : b.dataset.lang) === l)));
    if (mode === 'realtime') sessionUpdate(l);
  }

  // ---------- fallback: push-to-talk / text ----------
  function speak(text) {
    return new Promise((resolve) => {
      if (typeof speechSynthesis === 'undefined' || !text.trim()) return resolve();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const want = override || detectScriptLang(text) || (document.documentElement.lang === 'bn' ? 'bn' : 'en');
      const voices = speechSynthesis.getVoices();
      const voice = voices.find((v) => v.lang.toLowerCase().startsWith(want === 'bn' ? 'bn-bd' : 'en-gb')) || voices.find((v) => v.lang.toLowerCase().startsWith(want));
      if (voice) u.voice = voice;
      u.lang = want === 'bn' ? 'bn-BD' : 'en-GB'; u.rate = 1;
      let pulse = 0;
      const timer = setInterval(() => { pulse = (pulse + 1) % 10; levels.out = 0.35 + 0.3 * Math.abs(Math.sin(pulse)); orb?.setLevels(levels); }, 90);
      const done = () => { clearInterval(timer); levels.out = 0; orb?.setLevels(levels); resolve(); };
      u.onend = done; u.onerror = done;
      setState('speaking');
      speechSynthesis.speak(u);
    });
  }
  async function streamChat(body, signal, onText) {
    const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' }, body: JSON.stringify(body), signal });
    if (!res.ok || !res.body) { let msg = `HTTP ${res.status}`; try { const j = await res.json(); msg = j.error || j.message || msg; } catch {} throw new Error(msg); }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '', text = '', err = null;
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
        if (!data) continue;
        try { const ev = JSON.parse(data); if (ev.type === 'text') { text += ev.text; onText?.(ev.text); } else if (ev.type === 'error') err = ev.message; } catch {}
      }
    }
    if (err) throw new Error(err);
    return text;
  }
  async function sendText(text) {
    const content = text.trim(); if (!content) return;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    const ctl = new AbortController(); abort = ctl; active = true;
    if (!ui?.fallback || ui.fallback.hidden) { mode = 'fallback'; if (ui) ui.fallback.hidden = false; }
    upsertLine(newId('tl'), 'user', { text: content, final: true });
    heuristicLead();
    setState('thinking');
    const assistantId = newId('tl');
    fallbackMessages = [...fallbackMessages, { role: 'user', content }].slice(-20);
    const system = `${chatSystem()}\n\nVOICE MODE: reply in 1-3 short spoken sentences, plain text only, no markdown, no links.${override ? ` The caller pinned ${override === 'bn' ? 'Bangla' : 'English'}; reply in that language.` : " Reply in the language of the caller's latest message."}`;
    try {
      const reply = (await streamChat({ messages: fallbackMessages, system, context: 'public', maxTokens: 400 }, ctl.signal, (d) => upsertLine(assistantId, 'assistant', { delta: d }))).trim();
      fallbackMessages = [...fallbackMessages, { role: 'assistant', content: reply || '(no reply)' }];
      upsertLine(assistantId, 'assistant', { text: reply, final: true });
      await speak(reply);
    } catch (e) {
      if (!ctl.signal.aborted) setError(/failed to fetch|networkerror|load failed/i.test(e?.message || '') ? SERVER_DOWN : (e?.message || 'Request failed'));
      if (fallbackMessages[fallbackMessages.length - 1]?.role === 'user') fallbackMessages = fallbackMessages.slice(0, -1);
    } finally {
      if (active) setState('listening'); else setState('idle');
      if (abort === ctl) abort = null;
    }
  }
  async function pttStart() {
    if (ptt !== 'idle') return;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    if (!mic) {
      try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); attachAnalyser(mic, 'mic'); startMeter(); }
      catch { setState('error', MIC_BLOCKED); return; }
    }
    if (typeof MediaRecorder === 'undefined') { setError('MediaRecorder unavailable'); return; }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(mic, mime ? { mimeType: mime } : undefined);
    chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      ptt = 'transcribing'; if (ui) { ui.pttBtn.classList.remove('is-recording'); ui.pttBtn.textContent = 'Transcribing…'; }
      const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }); chunks = [];
      const reset = () => { ptt = 'idle'; if (ui) ui.pttBtn.textContent = 'Hold to talk'; };
      if (blob.size < 1000) { reset(); setState('listening'); return; }
      try {
        const fd = new FormData();
        const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : 'webm';
        fd.append('file', blob, `clip.${ext}`);
        if (override) fd.append('language', override);
        const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
        if (!res.ok) throw new Error(`Transcription failed (${res.status})`);
        const j = await res.json(); reset();
        const text = (j.text || '').trim();
        if (text) await sendText(text); else setState('listening');
      } catch (e) { reset(); setError(/failed to fetch|networkerror|load failed/i.test(e?.message || '') ? SERVER_DOWN : (e?.message || 'Transcription failed')); setState('listening'); }
    };
    recorder = rec; rec.start(); active = true; ptt = 'recording';
    if (ui) { ui.pttBtn.classList.add('is-recording'); ui.pttBtn.textContent = 'Release to send'; }
    setState('listening');
    track('voice_call_started', { mode: 'fallback' });
  }
  function pttStop() { if (recorder?.state === 'recording') recorder.stop(); recorder = null; }

  // ---------- open / close ----------
  function onKey(e) { if (e.key === 'Escape' && root && !root.hidden) close(); }
  function open() {
    build();
    root.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    if (!orb) orb = new OrbRenderer(ui.canvas, reduced); else orb.resize();
    setMuted(muted);
    addEventListener('keydown', onKey);
    ui.x.focus({ preventScroll: true });
    start();
  }
  function close() {
    if (!root || root.hidden) return;
    heuristicLead();
    teardown();
    setState('idle');
    root.hidden = true;
    document.documentElement.style.overflow = '';
    removeEventListener('keydown', onKey);
    orb?.dispose(); orb = null;
  }

  window.addEventListener('lp:open-voice', (e) => { e.preventDefault(); open(); });
  const api = { open, close, get state() { return state; }, get mode() { return mode; }, get lines() { return lines; }, setLang, setMuted, stop };
  window.lp = window.lp || {};
  window.lp.voice = api;
  window.__lpVoice = api;
  return api;
}
