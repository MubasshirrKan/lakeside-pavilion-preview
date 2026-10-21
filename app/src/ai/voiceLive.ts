// Azure Voice Live transport: browser <-ws-> /api/voice/ws (local proxy) <-wss-> Azure.
// The proxy holds the key and owns session.update (policy, Azure neural voice per
// language, VAD, noise suppression). This module owns the audio plumbing only:
//   mic -> AudioWorklet -> pcm16 24 kHz -> base64 JSON frames
//   pcm16 24 kHz deltas -> jitter-buffered AudioWorklet player (barge-in clears it)
// and raises every server event unchanged to the caller (useRealtime.ts) so the
// transcript / tool / completion-flow wiring stays in one place.

export interface VoiceLiveStartOptions {
  instructions: string;
  /** Manual pin ('en' | 'bn') or 'auto' to follow the caller's speech. */
  language: 'en' | 'bn' | 'auto';
  /** Voice used for the first greeting while nothing has been heard yet. */
  greetLang: 'en' | 'bn';
  context: 'public' | 'investor' | 'admin';
  /** Realtime function tools; passed to Azure unchanged. */
  tools?: unknown[];
  /** Ask the model to greet first (default true). */
  greet?: boolean;
  /** Pre-acquired microphone stream (reused by the WebRTC fallback if this transport fails). */
  mic: MediaStream;
  signal?: AbortSignal;
}

export interface VoiceLiveReady {
  voice: string;
  language: 'en' | 'bn';
  model: string;
  apiVersion: string;
  vad: string;
  switch: string;
}

export interface VoiceLiveHandlers {
  /** Every upstream JSON event (verbatim), plus the proxy's `lp.*` control events. */
  onEvent: (ev: Record<string, unknown>) => void;
  /** Transport closed after it was ready (network / upstream). */
  onClose: (reason: string) => void;
  /** Playback buffer drained after audio was playing (assistant finished speaking). */
  onPlaybackDrained?: () => void;
  /** First audio of a response reached the speaker. */
  onPlaybackStarted?: () => void;
  /** Playback was cut short by a barge-in / clear (not a natural end). */
  onPlaybackCleared?: () => void;
}

const MIC_WORKLET = `
class LpMicCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(2400); // 100 ms at 24 kHz
    this.n = 0;
    this.ratio = sampleRate / 24000;
    this.acc = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    if (this.ratio === 1) {
      for (let i = 0; i < ch.length; i++) this.push(ch[i]);
    } else {
      // Simple decimation/interpolation for contexts that refuse 24 kHz (rare).
      for (let i = 0; i < ch.length; i++) {
        this.acc += 1;
        while (this.acc >= this.ratio) {
          this.acc -= this.ratio;
          this.push(ch[i]);
        }
      }
    }
    return true;
  }
  push(v) {
    this.buf[this.n++] = v;
    if (this.n === this.buf.length) {
      const out = new Int16Array(this.n);
      for (let i = 0; i < this.n; i++) {
        const s = Math.max(-1, Math.min(1, this.buf[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage(out.buffer, [out.buffer]);
      this.n = 0;
    }
  }
}
registerProcessor('lp-mic-capture', LpMicCapture);
`;

const PLAYER_WORKLET = `
class LpPcmPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.offset = 0;
    this.queued = 0;      // samples buffered
    this.primed = false;  // wait for a small jitter buffer before starting
    this.playing = false;
    this.ratio = 24000 / sampleRate;
    this.pos = 0;
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m === 'clear') {
        this.queue = []; this.offset = 0; this.queued = 0; this.primed = false; this.pos = 0;
        if (this.playing) { this.playing = false; this.port.postMessage('cleared'); }
        return;
      }
      const f32 = new Float32Array(m);
      this.queue.push(f32);
      this.queued += f32.length;
    };
  }
  process(_inputs, outputs) {
    const out = outputs[0][0];
    if (!out) return true;
    if (!this.primed) {
      if (this.queued < 2400) { out.fill(0); return true; } // ~100 ms jitter buffer
      this.primed = true;
    }
    for (let i = 0; i < out.length; i++) {
      if (!this.queue.length) {
        out.fill(0, i);
        if (this.playing) { this.playing = false; this.primed = false; this.port.postMessage('drained'); }
        return true;
      }
      if (!this.playing) { this.playing = true; this.port.postMessage('started'); }
      const cur = this.queue[0];
      out[i] = cur[Math.floor(this.pos)];
      this.pos += this.ratio;
      if (this.pos >= cur.length) {
        this.pos -= cur.length;
        this.queued -= cur.length;
        this.queue.shift();
      }
    }
    return true;
  }
}
registerProcessor('lp-pcm-player', LpPcmPlayer);
`;

function workletUrl(src: string): string {
  return URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
}

function b64FromInt16(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  return btoa(s);
}

function float32FromB64(b64: string): Float32Array {
  const bin = atob(b64);
  const n = bin.length >> 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const lo = bin.charCodeAt(2 * i);
    const hi = bin.charCodeAt(2 * i + 1);
    let v = (hi << 8) | lo;
    if (v & 0x8000) v -= 0x10000;
    out[i] = v / 0x8000;
  }
  return out;
}

export function voiceLiveSupported(): boolean {
  return typeof WebSocket !== 'undefined' && typeof AudioWorkletNode !== 'undefined' && typeof (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) !== 'undefined';
}

/** Cached /api/health probe (one per page load, refreshed on failure). */
let healthPromise: Promise<boolean> | null = null;
export function voiceLiveAvailable(signal?: AbortSignal): Promise<boolean> {
  if (import.meta.env.VITE_PREVIEW_ONLY === '1') return Promise.resolve(false);
  if (!healthPromise) {
    healthPromise = fetch('/api/health', { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { voiceLive?: boolean } | null) => !!j?.voiceLive)
      .catch(() => {
        healthPromise = null;
        return false;
      });
  }
  return healthPromise;
}

export class VoiceLiveTransport {
  readonly ctx: AudioContext;
  readonly analysers: { mic?: AnalyserNode; out?: AnalyserNode } = {};
  ready: VoiceLiveReady | null = null;
  /** Azure voice currently configured upstream (updated from lp.ready / lp.voice). */
  voice: string | null = null;
  voiceLang: 'en' | 'bn' | null = null;

  private ws: WebSocket | null = null;
  private micNode: AudioWorkletNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private player: AudioWorkletNode | null = null;
  private muted = false;
  private closed = false;
  private handlers: VoiceLiveHandlers;
  private objectUrls: string[] = [];

  constructor(handlers: VoiceLiveHandlers) {
    this.handlers = handlers;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let ctx: AudioContext;
    try {
      ctx = new Ctor({ sampleRate: 24000, latencyHint: 'interactive' });
    } catch {
      ctx = new Ctor({ latencyHint: 'interactive' });
    }
    this.ctx = ctx;
  }

  /** Opens the socket, starts the session and the audio graph. Rejects (and cleans up) on any failure before `lp.ready`. */
  async start(opts: VoiceLiveStartOptions): Promise<VoiceLiveReady> {
    if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined);
    const micUrl = workletUrl(MIC_WORKLET);
    const playUrl = workletUrl(PLAYER_WORKLET);
    this.objectUrls.push(micUrl, playUrl);
    await Promise.all([this.ctx.audioWorklet.addModule(micUrl), this.ctx.audioWorklet.addModule(playUrl)]);
    if (opts.signal?.aborted) throw new DOMException('aborted', 'AbortError');

    // Output graph: player -> analyser (orb levels) -> speakers.
    this.player = new AudioWorkletNode(this.ctx, 'lp-pcm-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
    const outAn = this.ctx.createAnalyser();
    outAn.fftSize = 512;
    outAn.smoothingTimeConstant = 0.6;
    this.player.connect(outAn);
    outAn.connect(this.ctx.destination);
    this.analysers.out = outAn;
    this.player.port.onmessage = (e) => {
      if (e.data === 'drained') this.handlers.onPlaybackDrained?.();
      else if (e.data === 'cleared') this.handlers.onPlaybackCleared?.();
      else if (e.data === 'started') this.handlers.onPlaybackStarted?.();
    };

    // Input graph: mic -> analyser + capture worklet (no monitoring to the speakers).
    this.micSource = this.ctx.createMediaStreamSource(opts.mic);
    const micAn = this.ctx.createAnalyser();
    micAn.fftSize = 512;
    micAn.smoothingTimeConstant = 0.6;
    this.micSource.connect(micAn);
    this.analysers.mic = micAn;
    this.micNode = new AudioWorkletNode(this.ctx, 'lp-mic-capture', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1 });
    this.micSource.connect(this.micNode);

    const ready = await this.openSocket(opts);
    this.micNode.port.onmessage = (e) => {
      if (this.muted || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.ws.send(JSON.stringify({ type: 'input_audio_buffer.append', audio: b64FromInt16(e.data as ArrayBuffer) }));
    };
    return ready;
  }

  private openSocket(opts: VoiceLiveStartOptions): Promise<VoiceLiveReady> {
    return new Promise<VoiceLiveReady>((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/api/voice/ws`);
      this.ws = ws;
      let settled = false;
      const fail = (msg: string) => {
        if (settled) return;
        settled = true;
        this.dispose();
        reject(new Error(msg));
      };
      const onAbort = () => fail('aborted');
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      const timer = window.setTimeout(() => fail('Voice Live did not become ready in time'), 15_000);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'lp.start',
            instructions: opts.instructions,
            language: opts.language,
            greetLang: opts.greetLang,
            context: opts.context,
            tools: opts.tools ?? [],
            greet: opts.greet !== false,
          }),
        );
      };
      ws.onerror = () => fail('Voice Live socket error');
      ws.onclose = (e) => {
        if (!settled) return fail(`Voice Live socket closed (${e.code})`);
        if (!this.closed) {
          this.closed = true;
          this.handlers.onClose(e.reason || `closed ${e.code}`);
        }
      };
      ws.onmessage = (m) => {
        let ev: Record<string, unknown>;
        try {
          ev = JSON.parse(String(m.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        const type = String(ev.type ?? '');
        if (type === 'lp.ready') {
          this.ready = ev as unknown as VoiceLiveReady;
          this.voice = String(ev.voice);
          this.voiceLang = ev.language === 'bn' ? 'bn' : 'en';
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            opts.signal?.removeEventListener('abort', onAbort);
            resolve(this.ready);
          }
        } else if (type === 'lp.voice') {
          this.voice = String(ev.voice);
          this.voiceLang = ev.language === 'bn' ? 'bn' : 'en';
        } else if (type === 'lp.error' && !settled) {
          return fail(String(ev.message ?? 'Voice Live error'));
        } else if (type === 'response.audio.delta' || type === 'response.output_audio.delta') {
          const f32 = float32FromB64(String(ev.delta ?? ''));
          this.player?.port.postMessage(f32.buffer, [f32.buffer]);
        }
        this.handlers.onEvent(ev);
      };
    });
  }

  /** Send any realtime client event (input_audio_buffer.*, response.*, conversation.item.*) or an `lp.*` control event. */
  send(obj: unknown): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(obj));
    return true;
  }

  /** Re-pin or unpin the language (and refresh instructions / tools) without reconnecting. */
  update(patch: { language?: 'en' | 'bn' | 'auto' | null; instructions?: string; tools?: unknown[] }): void {
    this.send({ type: 'lp.update', ...patch, language: patch.language ?? undefined });
  }

  /** Caller started talking: drop whatever is still buffered locally and cancel the in-flight response. */
  bargeIn(): void {
    this.player?.port.postMessage('clear');
    this.send({ type: 'response.cancel' });
  }

  /** Drop buffered playback only (e.g. on end). */
  clearPlayback(): void {
    this.player?.port.postMessage('clear');
  }

  sendToolResult(callId: string, output: string): void {
    this.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output } });
    this.send({ type: 'response.create' });
  }

  setMuted(m: boolean): void {
    this.muted = m;
  }

  /** Graceful end: stop audio, close the socket. Safe to call twice. */
  endSession(): void {
    this.dispose();
  }

  dispose(): void {
    this.closed = true;
    try {
      this.micNode?.port.close();
      this.micNode?.disconnect();
      this.micSource?.disconnect();
    } catch {
      /* ignore */
    }
    this.micNode = null;
    this.micSource = null;
    try {
      this.player?.port.postMessage('clear');
      this.player?.disconnect();
    } catch {
      /* ignore */
    }
    this.player = null;
    const ws = this.ws;
    this.ws = null;
    try {
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) ws.close(1000, 'end');
    } catch {
      /* ignore */
    }
    for (const u of this.objectUrls) URL.revokeObjectURL(u);
    this.objectUrls = [];
    void this.ctx.close().catch(() => undefined);
  }
}
