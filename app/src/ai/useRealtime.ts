// Realtime voice client. Transports, in order of preference:
//   1. Azure Voice Live over the local proxy (/api/voice/ws): gpt-realtime + Azure
//      neural voices (bn-BD / multilingual HD), server VAD, noise suppression,
//      pcm16 24 kHz through AudioWorklets (see voiceLive.ts). Used when
//      /api/health reports voiceLive: true.
//   2. Azure gpt-realtime over WebRTC with an ephemeral token from /api/realtime/token.
//   3. Push-to-talk fallback (MediaRecorder -> /api/transcribe -> /api/chat ->
//      SpeechSynthesis) when the mic, the token or the SDP exchange fails.
// Mic + output level analysis for the orb, dual transcript, interrupt, mute,
// language switch and client-side tools are shared by all transports.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang } from '@/data/types';
import { newId } from '@/lib/id';
import { completeChat, fetchRealtimeToken, transcribeAudio } from './api';
import { buildSystemPrompt, buildVoiceInstructions } from './context';
import { createLead } from './dataBridge';
import { detectScriptLang } from './lang';
import { realtimeToolsFor, runTool, toolsFor } from './tools';
import type { AIContext, ApiMessage, ContentBlock, TranscriptLine, VoiceState } from './types';
import { VoiceLiveTransport, voiceLiveAvailable, voiceLiveSupported } from './voiceLive';

export type VoiceMode = 'realtime' | 'fallback';
/** Which live transport carries the call ('voicelive' = Azure Voice Live via /api/voice/ws, 'webrtc' = gpt-realtime WebRTC). */
export type VoiceTransport = 'voicelive' | 'webrtc' | null;
export type FallbackReason = 'mic' | 'token' | 'sdp' | 'webrtc' | null;

export interface UseRealtimeOptions {
  context: AIContext;
  userId?: string;
  staffId?: string;
  /** Completion-flow hooks (see completionFlow.ts). Optional; the transport works without them. */
  hooks?: RealtimeFlowHooks;
}

/** Small surface the transport calls so the completion flow can run timers and render cards. */
export interface RealtimeFlowHooks {
  /** Assistant turn finished and its audio stopped playing (or text-only turn done). */
  onAssistantDone?: (text: string) => void;
  /** Server VAD detected the caller starting to speak. */
  onUserSpeechStart?: () => void;
  /** Caller's speech turn transcribed (a user message). */
  onUserTurn?: (text: string) => void;
  /** UI tools; return null for non-UI tools so the data tools run as usual. */
  onUiTool?: (name: string, input: Record<string, unknown>) => { content: string; isError?: boolean } | null;
}

export interface RealtimeApi {
  state: VoiceState;
  mode: VoiceMode;
  fallbackReason: FallbackReason;
  error: string | null;
  lines: TranscriptLine[];
  muted: boolean;
  /** Interface language used for the first greeting and as the transcription hint in fallback mode. */
  lang: Lang;
  /** Manual language pin from the toggle; null = auto-detect from the caller's speech. */
  langOverride: Lang | null;
  /** Live transport in use (null while connecting / in fallback). */
  transport: VoiceTransport;
  /** Azure neural voice currently speaking (Voice Live only), e.g. "bn-BD-NabanitaNeural". */
  voiceName: string | null;
  /** Live levels for the orb (read in rAF, not React state). */
  levelsRef: React.RefObject<{ mic: number; out: number }>;
  start(lang: Lang): Promise<void>;
  stop(): void;
  setMuted(m: boolean): void;
  /** Pin a language (re-sends session.update) or pass null to return to auto-detect. */
  setLang(l: Lang | null): void;
  /** Fallback mode: push-to-talk. */
  pttStart(): Promise<void>;
  pttStop(): void;
  /** Send a function_call_output over the data channel and ask for the next response. */
  sendToolResult(callId: string, output: string): void;
  ptt: 'idle' | 'recording' | 'transcribing';
  /** Fallback mode: send typed text. */
  sendText(text: string): Promise<void>;
  leadCreated: boolean;
}

const PHONE_RE = /(\+?88)?0?1[3-9]\d{2}[\s-]?\d{6}|\+\d{10,15}/;

export function useRealtime(opts: UseRealtimeOptions): RealtimeApi {
  const { context, userId, staffId } = opts;
  const hooksRef = useRef(opts.hooks);
  hooksRef.current = opts.hooks;
  const lastAssistantTextRef = useRef('');
  const responseHadAudioRef = useRef(false);
  const [state, setState] = useState<VoiceState>('idle');
  const [mode, setMode] = useState<VoiceMode>('realtime');
  const [fallbackReason, setFallbackReason] = useState<FallbackReason>(null);
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [muted, setMutedState] = useState(false);
  const [lang, setLangState] = useState<Lang>('en');
  const [langOverride, setLangOverrideState] = useState<Lang | null>(null);
  const [ptt, setPtt] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [leadCreated, setLeadCreated] = useState(false);
  const [transport, setTransport] = useState<VoiceTransport>(null);
  const [voiceName, setVoiceName] = useState<string | null>(null);

  const langRef = useRef<Lang>('en');
  const overrideRef = useRef<Lang | null>(null);
  const linesRef = useRef<TranscriptLine[]>([]);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const micRef = useRef<MediaStream | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const acRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<{ mic?: AnalyserNode; out?: AnalyserNode }>({});
  const rafRef = useRef(0);
  const levelsRef = useRef({ mic: 0, out: 0 });
  const abortRef = useRef<AbortController | null>(null);
  const activeRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fallbackApiRef = useRef<ApiMessage[]>([]);
  const leadRef = useRef(false);
  const pendingUserItemRef = useRef<Map<string, string>>(new Map()); // item_id -> line id
  const pendingAssistantRef = useRef<Map<string, string>>(new Map()); // item_id -> line id
  const stateRef = useRef<VoiceState>('idle');
  const vlRef = useRef<VoiceLiveTransport | null>(null);

  const setStateBoth = useCallback((s: VoiceState) => {
    stateRef.current = s;
    setState(s);
  }, []);

  const updateLines = useCallback((fn: (prev: TranscriptLine[]) => TranscriptLine[]) => {
    linesRef.current = fn(linesRef.current);
    setLines(linesRef.current);
  }, []);

  const upsertLine = useCallback(
    (id: string, role: 'user' | 'assistant', patch: { delta?: string; text?: string; final?: boolean }) => {
      updateLines((prev) => {
        const idx = prev.findIndex((l) => l.id === id);
        if (idx < 0) return [...prev, { id, role, text: patch.text ?? patch.delta ?? '', final: !!patch.final, at: Date.now() }].slice(-60);
        const cur = prev[idx];
        const next = { ...cur, text: patch.text !== undefined ? patch.text : cur.text + (patch.delta ?? ''), final: patch.final ?? cur.final };
        const copy = prev.slice();
        copy[idx] = next;
        return copy;
      });
    },
    [updateLines],
  );

  const transcriptText = useCallback(() => linesRef.current.filter((l) => l.text.trim()).map((l) => `${l.role === 'user' ? 'User' : 'Assistant'}: ${l.text.trim()}`).join('\n'), []);

  // ---------- audio analysis ----------
  const ensureAudioContext = () => {
    if (!acRef.current) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) acRef.current = new Ctor();
    }
    if (acRef.current?.state === 'suspended') void acRef.current.resume();
    return acRef.current;
  };

  const attachAnalyser = (stream: MediaStream, which: 'mic' | 'out') => {
    const ac = ensureAudioContext();
    if (!ac) return;
    try {
      const src = ac.createMediaStreamSource(stream);
      const an = ac.createAnalyser();
      an.fftSize = 512;
      an.smoothingTimeConstant = 0.6;
      src.connect(an);
      analysersRef.current[which] = an;
    } catch (e) {
      console.warn('[voice] analyser failed', e);
    }
  };

  const startMeter = () => {
    cancelAnimationFrame(rafRef.current);
    const buf = new Uint8Array(256);
    const rms = (an?: AnalyserNode) => {
      if (!an) return 0;
      an.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / buf.length) * 4);
    };
    const tick = () => {
      rafRef.current = requestAnimationFrame(tick);
      const mic = muted ? 0 : rms(analysersRef.current.mic);
      const out = rms(analysersRef.current.out);
      levelsRef.current = { mic, out };
    };
    tick();
  };

  // ---------- teardown ----------
  const teardown = useCallback(() => {
    activeRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    cancelAnimationFrame(rafRef.current);
    vlRef.current?.dispose();
    vlRef.current = null;
    setTransport(null);
    try {
      dcRef.current?.close();
    } catch {
      /* ignore */
    }
    dcRef.current = null;
    try {
      pcRef.current?.getSenders().forEach((s) => s.track?.stop());
      pcRef.current?.close();
    } catch {
      /* ignore */
    }
    pcRef.current = null;
    micRef.current?.getTracks().forEach((t) => t.stop());
    micRef.current = null;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.srcObject = null;
      audioElRef.current.remove();
      audioElRef.current = null;
    }
    analysersRef.current = {};
    if (acRef.current) {
      void acRef.current.close().catch(() => undefined);
      acRef.current = null;
    }
    try {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    } catch {
      /* ignore */
    }
    recorderRef.current = null;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    levelsRef.current = { mic: 0, out: 0 };
  }, []);

  // Heuristic lead at the end of a call when the model did not call create_lead.
  const heuristicLead = useCallback(() => {
    if (leadRef.current || context === 'admin') return;
    const userText = linesRef.current.filter((l) => l.role === 'user').map((l) => l.text).join('\n');
    const phone = PHONE_RE.exec(userText)?.[0];
    if (!phone) return;
    const nameMatch = /(?:my name is|this is|i am|i'm|আমার নাম)\s+([A-Za-zঀ-৿][A-Za-zঀ-৿ .'-]{1,40})/i.exec(userText);
    const name = nameMatch?.[1]?.trim().split(/\s+(?:and|,|phone|number|আমার)/i)[0] ?? 'Voice caller';
    const res = createLead({ name, phone: phone.replace(/[\s-]/g, ''), source: 'voice', note: 'Captured automatically at the end of a voice call', transcript: `[voice ${new Date().toISOString()}]\n${transcriptText()}`, lang: langRef.current });
    if (res.ok) {
      leadRef.current = true;
      setLeadCreated(true);
    }
  }, [context, transcriptText]);

  const stop = useCallback(() => {
    heuristicLead();
    teardown();
    setStateBoth('ended');
    setPtt('idle');
  }, [heuristicLead, teardown, setStateBoth]);

  useEffect(() => () => teardown(), [teardown]);

  // ---------- realtime events (Voice Live socket or WebRTC data channel) ----------
  const sendEvent = (obj: unknown) => {
    if (vlRef.current) {
      vlRef.current.send(obj);
      return;
    }
    const dc = dcRef.current;
    if (dc && dc.readyState === 'open') dc.send(JSON.stringify(obj));
  };

  /**
   * (Re)configure the live session. No `language` on the transcription so
   * gpt-4o-transcribe auto-detects (Bangla, English, Banglish, anything else);
   * the instructions tell the model to answer in the caller's language. A manual
   * override from the toggle pins both the reply language and the transcript hint.
   */
  // Transcript language lock: once the conversation is clearly Bangla (Bengali script seen in a user or assistant
  // transcript, or a user transcript came back in a script that is neither Bengali nor Latin = mis-detection),
  // pin gpt-4o-transcribe to 'bn' so short phrases stop being read as Greek/Arabic. A manual override always wins.
  const TRANSCRIBE_PROMPT = 'Speaker is in Bangladesh and speaks Bangla or English, sometimes mixed. Write Bangla in Bengali script; write English in Latin letters. Vocabulary: Lakeside Pavilion, Purbachal, Dhaka, share, taka, lakh, bKash, Nagad, Rocket, KYC, NID, portfolio, buy-back, maturity, profit, loss, register, brochure, call-back.';
  const scriptClass = (t: string): 'bn' | 'latin' | 'other' | 'none' => {
    const bn = (t.match(/[\u0980-\u09FF]/g) || []).length;
    const latin = (t.match(/[A-Za-z]/g) || []).length;
    const other = (t.match(/[\u0370-\u03FF\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/g) || []).length;
    if (!bn && !latin && !other) return 'none';
    if (bn >= latin && bn >= other) return 'bn';
    if (other > latin) return 'other';
    return 'latin';
  };
  const lockedLangRef = useRef<'bn' | null>(null);
  const maybeLockTranscript = (text: string, from: 'user' | 'assistant') => {
    if (lockedLangRef.current || overrideRef.current) return false;
    const c = scriptClass(text);
    if (c === 'bn' || (from === 'user' && c === 'other')) {
      lockedLangRef.current = 'bn';
      sessionUpdate(null);
      return c === 'other';
    }
    return false;
  };
  const sessionUpdate = (override: Lang | null) => {
    const transcription: Record<string, unknown> = { model: 'gpt-4o-transcribe', prompt: TRANSCRIBE_PROMPT };
    if (override) transcription.language = override;
    else if (lockedLangRef.current) transcription.language = lockedLangRef.current;
    sendEvent({
      type: 'session.update',
      session: {
        type: 'realtime',
        instructions: buildVoiceInstructions({ context, lang: langRef.current, userId, langOverride: override }),
        tools: realtimeToolsFor(context),
        tool_choice: 'auto',
        audio: {
          input: {
            transcription,
            turn_detection: { type: 'server_vad', threshold: 0.5, prefix_padding_ms: 300, silence_duration_ms: 600, create_response: true, interrupt_response: true },
          },
        },
      },
    });
  };

  const handleFunctionCall = async (call: { name: string; call_id: string; arguments: string }) => {
    let input: Record<string, unknown> = {};
    try {
      input = call.arguments ? (JSON.parse(call.arguments) as Record<string, unknown>) : {};
    } catch {
      /* keep empty */
    }
    const r = await runTool(call.name, input, { context, lang: langRef.current, userId, staffId, leadSource: 'voice', transcript: transcriptText, onUiTool: hooksRef.current?.onUiTool });
    if (r.leadCreated) {
      leadRef.current = true;
      setLeadCreated(true);
    }
    sendToolResult(call.call_id, r.content);
  };

  const sendToolResult = (callId: string, output: string) => {
    sendEvent({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output } });
    sendEvent({ type: 'response.create' });
  };

  const onServerEvent = (raw: string) => {
    let ev: Record<string, unknown>;
    try {
      ev = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    handleEvent(ev);
  };

  /** Shared event handler for both live transports (Voice Live delivers parsed objects, WebRTC raw strings). */
  const handleEvent = (ev: Record<string, unknown>) => {
    const type = String(ev.type ?? '');
    const itemId = String(ev.item_id ?? ev.response_id ?? '');
    switch (type) {
      case 'session.created':
      case 'session.updated':
        if (stateRef.current === 'connecting') setStateBoth('listening');
        break;
      case 'lp.ready':
      case 'lp.voice':
        if (typeof ev.voice === 'string') setVoiceName(ev.voice);
        break;
      case 'lp.error':
        setError(String(ev.message ?? 'Voice Live error'));
        break;
      case 'response.audio.delta':
      case 'response.output_audio.delta':
        // Voice Live: audio arrives on the socket (decoded + queued by the transport); WebRTC never sends this.
        responseHadAudioRef.current = true;
        if (stateRef.current === 'thinking') setStateBoth('speaking');
        break;
      case 'input_audio_buffer.speech_started': {
        // Interrupt: stop local playback immediately.
        if (vlRef.current) vlRef.current.bargeIn();
        else sendEvent({ type: 'output_audio_buffer.clear' });
        setStateBoth('listening');
        hooksRef.current?.onUserSpeechStart?.();
        const id = newId('tl');
        pendingUserItemRef.current.set(itemId || 'current', id);
        upsertLine(id, 'user', { text: '…', final: false });
        break;
      }
      case 'input_audio_buffer.speech_stopped':
        setStateBoth('thinking');
        break;
      case 'conversation.item.input_audio_transcription.delta': {
        const id = lineForUser(itemId);
        const cur = linesRef.current.find((l) => l.id === id);
        upsertLine(id, 'user', { text: `${cur && cur.text !== '…' ? cur.text : ''}${String(ev.delta ?? '')}`, final: false });
        break;
      }
      case 'conversation.item.input_audio_transcription.completed': {
        const id = lineForUser(itemId);
        const raw = String(ev.transcript ?? '').trim();
        const misread = maybeLockTranscript(raw, 'user');
        upsertLine(id, 'user', { text: misread ? '(…)' : raw || '…', final: true });
        hooksRef.current?.onUserTurn?.(misread ? '' : raw);
        break;
      }
      case 'conversation.item.input_audio_transcription.failed': {
        const id = lineForUser(itemId);
        upsertLine(id, 'user', { text: '(…)', final: true });
        break;
      }
      case 'response.created':
        setStateBoth('thinking');
        responseHadAudioRef.current = false;
        break;
      case 'output_audio_buffer.started':
        setStateBoth('speaking');
        responseHadAudioRef.current = true;
        break;
      case 'response.output_audio_transcript.delta':
      case 'response.audio_transcript.delta':
      case 'response.output_text.delta':
      case 'response.text.delta': {
        if (stateRef.current !== 'speaking') setStateBoth('speaking');
        const id = lineForAssistant(itemId);
        upsertLine(id, 'assistant', { delta: String(ev.delta ?? '') });
        break;
      }
      case 'response.output_audio_transcript.done':
      case 'response.audio_transcript.done':
      case 'response.output_text.done':
      case 'response.text.done': {
        const id = lineForAssistant(itemId);
        const text = String(ev.transcript ?? ev.text ?? '');
        if (text) { upsertLine(id, 'assistant', { text, final: true }); maybeLockTranscript(text, 'assistant'); }
        else upsertLine(id, 'assistant', { final: true });
        lastAssistantTextRef.current = text || linesRef.current.find((l) => l.id === id)?.text || '';
        break;
      }
      case 'response.function_call_arguments.done':
        void handleFunctionCall({ name: String(ev.name), call_id: String(ev.call_id), arguments: String(ev.arguments ?? '') });
        break;
      case 'output_audio_buffer.stopped':
        if (stateRef.current === 'speaking') setStateBoth('listening');
        hooksRef.current?.onAssistantDone?.(lastAssistantTextRef.current);
        break;
      case 'output_audio_buffer.cleared':
        if (stateRef.current === 'speaking') setStateBoth('listening');
        break;
      case 'response.done': {
        const resp = ev.response as { status?: string; status_details?: { error?: { message?: string } } } | undefined;
        if (resp?.status === 'failed') setError(resp.status_details?.error?.message ?? 'Response failed');
        if (stateRef.current === 'thinking') setStateBoth('listening');
        // Text-only / tool-only responses never start audio: report completion here. Audio turns report on output_audio_buffer.stopped.
        if (!responseHadAudioRef.current && resp?.status === 'completed') hooksRef.current?.onAssistantDone?.(lastAssistantTextRef.current);
        break;
      }
      case 'error': {
        const e = ev.error as { message?: string; code?: string } | undefined;
        console.warn('[voice] server error', e);
        if (e?.code !== 'response_cancel_not_active' && e?.code !== 'conversation_already_has_active_response') setError(e?.message ?? 'Realtime error');
        break;
      }
      default:
        break;
    }
  };

  const lineForUser = (itemId: string) => {
    const m = pendingUserItemRef.current;
    let id = m.get(itemId) ?? m.get('current');
    if (!id) {
      id = newId('tl');
    }
    m.set(itemId, id);
    m.delete('current');
    return id;
  };
  const lineForAssistant = (itemId: string) => {
    const m = pendingAssistantRef.current;
    let id = m.get(itemId);
    if (!id) {
      id = newId('tl');
      m.set(itemId, id);
    }
    return id;
  };

  // ---------- start ----------
  const enterFallback = useCallback(
    (reason: Exclude<FallbackReason, null>, detail?: string) => {
      console.warn('[voice] fallback mode:', reason, detail ?? '');
      setMode('fallback');
      setFallbackReason(reason);
      if (detail) setError(detail);
      setStateBoth('idle');
      fallbackApiRef.current = [];
      if (micRef.current && !analysersRef.current.mic) {
        attachAnalyser(micRef.current, 'mic');
        startMeter();
      }
    },
    [setStateBoth],
  );

  const start = useCallback(
    async (l: Lang) => {
      teardown();
      if (import.meta.env.VITE_PREVIEW_ONLY === '1') {
        setError('Live voice is not connected in this frontend preview.');
        setStateBoth('error');
        return;
      }
      langRef.current = l;
      setLangState(l);
      overrideRef.current = null;
      setLangOverrideState(null);
      setError(null);
      setMode('realtime');
      setFallbackReason(null);
      setLeadCreated(false);
      leadRef.current = false;
      linesRef.current = [];
      setLines([]);
      pendingUserItemRef.current.clear();
      pendingAssistantRef.current.clear();
      activeRef.current = true;
      setStateBoth('connecting');
      const ac = new AbortController();
      abortRef.current = ac;

      // 1. microphone
      let mic: MediaStream | null = null;
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia unavailable');
        mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (e) {
        if (!activeRef.current) return;
        enterFallback('mic', e instanceof Error ? e.message : String(e));
        return;
      }
      if (!activeRef.current) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      micRef.current = mic;
      attachAnalyser(mic, 'mic');
      startMeter();

      // 2. Azure Voice Live through the local proxy (preferred: Azure neural voices, server VAD, noise suppression)
      if (voiceLiveSupported() && (await voiceLiveAvailable(ac.signal).catch(() => false))) {
        if (!activeRef.current) return;
        const vl = new VoiceLiveTransport({
          onEvent: handleEvent,
          onClose: (reason) => {
            if (vlRef.current !== vl || !activeRef.current) return;
            if (stateRef.current !== 'ended') {
              setError(reason || 'Connection lost');
              setStateBoth('error');
            }
          },
          onPlaybackStarted: () => {
            if (vlRef.current !== vl) return;
            responseHadAudioRef.current = true;
            setStateBoth('speaking');
          },
          onPlaybackDrained: () => {
            if (vlRef.current !== vl) return;
            if (stateRef.current === 'speaking') setStateBoth('listening');
            hooksRef.current?.onAssistantDone?.(lastAssistantTextRef.current);
          },
          onPlaybackCleared: () => {
            if (vlRef.current !== vl) return;
            if (stateRef.current === 'speaking') setStateBoth('listening');
          },
        });
        vlRef.current = vl;
        try {
          const ready = await vl.start({
            instructions: buildVoiceInstructions({ context, lang: l, userId }),
            language: 'auto',
            greetLang: l,
            context,
            tools: realtimeToolsFor(context),
            mic,
            signal: ac.signal,
          });
          if (!activeRef.current) {
            vl.dispose();
            return;
          }
          analysersRef.current.out = vl.analysers.out;
          setTransport('voicelive');
          setVoiceName(ready.voice);
          if (stateRef.current === 'connecting') setStateBoth('listening');
          return;
        } catch (e) {
          if (vlRef.current === vl) vlRef.current = null;
          if (!activeRef.current || ac.signal.aborted) return;
          console.warn('[voice] Voice Live unavailable, falling back to WebRTC:', e instanceof Error ? e.message : e);
        }
      }

      // 2b. ephemeral token (WebRTC transport)
      let token: Awaited<ReturnType<typeof fetchRealtimeToken>>;
      try {
        token = await fetchRealtimeToken({ language: l, instructions: buildVoiceInstructions({ context, lang: l, userId }) }, ac.signal);
      } catch (e) {
        if (!activeRef.current) return;
        enterFallback('token', e instanceof Error ? e.message : String(e));
        return;
      }

      // 3. WebRTC
      if (typeof RTCPeerConnection === 'undefined') {
        enterFallback('webrtc');
        return;
      }
      try {
        const pc = new RTCPeerConnection();
        pcRef.current = pc;
        const audioEl = document.createElement('audio');
        audioEl.autoplay = true;
        audioEl.setAttribute('playsinline', 'true');
        audioEl.style.display = 'none';
        document.body.appendChild(audioEl);
        audioElRef.current = audioEl;
        pc.ontrack = (ev) => {
          const stream = ev.streams[0] ?? new MediaStream([ev.track]);
          audioEl.srcObject = stream;
          void audioEl.play().catch(() => undefined);
          attachAnalyser(stream, 'out');
        };
        pc.onconnectionstatechange = () => {
          if (!activeRef.current) return;
          if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
            setError('Connection lost');
            setStateBoth('error');
          }
        };
        for (const track of mic.getTracks()) pc.addTrack(track, mic);
        const dc = pc.createDataChannel('oai-events');
        dcRef.current = dc;
        dc.onopen = () => {
          sessionUpdate(overrideRef.current);
          setTransport('webrtc');
          if (stateRef.current === 'connecting') setStateBoth('listening');
        };
        dc.onmessage = (ev) => onServerEvent(String(ev.data));
        dc.onclose = () => {
          if (activeRef.current && stateRef.current !== 'ended') setStateBoth('ended');
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const res = await fetch(token.webrtcUrl, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token.client_secret.value}`, 'Content-Type': 'application/sdp' },
          body: offer.sdp,
          signal: ac.signal,
        });
        if (!res.ok) {
          const body = await res.text().catch(() => '');
          throw Object.assign(new Error(`SDP exchange failed (${res.status}) ${body.slice(0, 200)}`), { sdp: true });
        }
        const answer = await res.text();
        if (!activeRef.current) return;
        await pc.setRemoteDescription({ type: 'answer', sdp: answer });
      } catch (e) {
        if (!activeRef.current || ac.signal.aborted) return;
        const isSdp = !!(e as { sdp?: boolean }).sdp;
        try {
          pcRef.current?.close();
        } catch {
          /* ignore */
        }
        pcRef.current = null;
        dcRef.current = null;
        enterFallback(isSdp ? 'sdp' : 'webrtc', e instanceof Error ? e.message : String(e));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [context, userId, teardown, enterFallback, setStateBoth],
  );

  // ---------- mute / language ----------
  const setMuted = useCallback((m: boolean) => {
    setMutedState(m);
    micRef.current?.getAudioTracks().forEach((t) => (t.enabled = !m));
  }, []);

  const setLang = useCallback(
    (l: Lang | null) => {
      overrideRef.current = l;
      setLangOverrideState(l);
      if (l) {
        langRef.current = l;
        setLangState(l);
      }
      if (vlRef.current) vlRef.current.update({ language: l ?? 'auto', instructions: buildVoiceInstructions({ context, lang: langRef.current, userId, langOverride: l }) });
      else if (mode === 'realtime') sessionUpdate(l);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode],
  );

  // ---------- fallback: push-to-talk ----------
  const speak = useCallback(
    (text: string) =>
      new Promise<void>((resolve) => {
        if (typeof speechSynthesis === 'undefined' || !text.trim()) return resolve();
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        // Voice follows the script of the reply (the model answers in the caller's language).
        const want = overrideRef.current ?? detectScriptLang(text) ?? langRef.current;
        const voices = speechSynthesis.getVoices();
        const voice = voices.find((v) => v.lang.toLowerCase().startsWith(want === 'bn' ? 'bn-bd' : 'en-gb')) ?? voices.find((v) => v.lang.toLowerCase().startsWith(want));
        if (voice) u.voice = voice;
        u.lang = want === 'bn' ? 'bn-BD' : 'en-GB';
        u.rate = 1;
        let pulse = 0;
        const timer = window.setInterval(() => {
          pulse = (pulse + 1) % 10;
          levelsRef.current = { mic: 0, out: 0.35 + 0.3 * Math.abs(Math.sin(pulse)) };
        }, 90);
        const done = () => {
          window.clearInterval(timer);
          levelsRef.current = { mic: 0, out: 0 };
          resolve();
        };
        u.onend = done;
        u.onerror = done;
        setStateBoth('speaking');
        speechSynthesis.speak(u);
      }),
    [setStateBoth],
  );

  const sendText = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content) return;
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
      const ac = new AbortController();
      abortRef.current = ac;
      upsertLine(newId('tl'), 'user', { text: content, final: true });
      hooksRef.current?.onUserTurn?.(content);
      setStateBoth('thinking');
      const assistantLineId = newId('tl');
      fallbackApiRef.current = [...fallbackApiRef.current, { role: 'user' as const, content }].slice(-20);
      const system = `${buildSystemPrompt({ context, lang: langRef.current, userId })}\n\nVOICE MODE: reply in 1-3 short spoken sentences, plain text only, no markdown, no links, no charts.${overrideRef.current ? ` The caller pinned ${overrideRef.current === 'bn' ? 'Bangla' : 'English'}; reply in that language.` : ' Reply in the language of the caller\'s latest message.'}`;
      const tools = toolsFor(context, 'voice');
      try {
        let finalText = '';
        for (let round = 0; round < 4; round++) {
          const turn = await completeChat({ messages: fallbackApiRef.current, system, tools, context, maxTokens: 400 }, ac.signal);
          if (turn.stopReason === 'tool_use' && turn.toolUses.length) {
            const blocks: ContentBlock[] = [];
            if (turn.text.trim()) blocks.push({ type: 'text', text: turn.text });
            for (const tu of turn.toolUses) blocks.push({ type: 'tool_use', id: tu.id, name: tu.name, input: tu.input });
            fallbackApiRef.current = [...fallbackApiRef.current, { role: 'assistant', content: blocks }];
            const results: ContentBlock[] = [];
            for (const tu of turn.toolUses) {
              const r = await runTool(tu.name, tu.input, { context, lang: langRef.current, userId, staffId, leadSource: 'voice', transcript: transcriptText, onUiTool: hooksRef.current?.onUiTool });
              if (r.leadCreated) {
                leadRef.current = true;
                setLeadCreated(true);
              }
              results.push({ type: 'tool_result', tool_use_id: tu.id, content: r.content, is_error: r.isError });
            }
            fallbackApiRef.current = [...fallbackApiRef.current, { role: 'user', content: results }];
            continue;
          }
          finalText = turn.text.trim();
          fallbackApiRef.current = [...fallbackApiRef.current, { role: 'assistant', content: finalText || '(no reply)' }];
          break;
        }
        upsertLine(assistantLineId, 'assistant', { text: finalText, final: true });
        lastAssistantTextRef.current = finalText;
        await speak(finalText);
        hooksRef.current?.onAssistantDone?.(finalText);
      } catch (e) {
        if (!ac.signal.aborted) setError(e instanceof Error ? e.message : 'Request failed');
        const last = fallbackApiRef.current[fallbackApiRef.current.length - 1];
        if (last?.role === 'user') fallbackApiRef.current = fallbackApiRef.current.slice(0, -1);
      } finally {
        if (activeRef.current) setStateBoth('listening');
        else setStateBoth('idle');
        if (abortRef.current === ac) abortRef.current = null;
      }
    },
    [context, userId, staffId, upsertLine, setStateBoth, speak, transcriptText],
  );

  const pttStart = useCallback(async () => {
    if (ptt !== 'idle') return;
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    let mic = micRef.current;
    if (!mic) {
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        micRef.current = mic;
        attachAnalyser(mic, 'mic');
        startMeter();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Microphone unavailable');
        return;
      }
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('MediaRecorder unavailable');
      return;
    }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(mic, mime ? { mimeType: mime } : undefined);
    chunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunksRef.current.push(e.data);
    };
    rec.onstop = async () => {
      setPtt('transcribing');
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
      chunksRef.current = [];
      if (blob.size < 1000) {
        setPtt('idle');
        return;
      }
      try {
        // TODO(server): /api/transcribe forces a 2-letter language (defaults to 'en'); until it
        // accepts "auto" (omit `language` upstream), the pinned language or the UI language is sent as a hint.
        const text = await transcribeAudio(blob, overrideRef.current ?? langRef.current);
        setPtt('idle');
        if (text) await sendText(text);
      } catch (e) {
        setPtt('idle');
        setError(e instanceof Error ? e.message : 'Transcription failed');
      }
    };
    recorderRef.current = rec;
    rec.start();
    activeRef.current = true;
    setPtt('recording');
    setStateBoth('listening');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ptt, sendText, setStateBoth]);

  const pttStop = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') rec.stop();
    recorderRef.current = null;
  }, []);

  return useMemo<RealtimeApi>(
    () => ({ state, mode, fallbackReason, error, lines, muted, lang, langOverride, transport, voiceName, levelsRef, start, stop, setMuted, setLang, pttStart, pttStop, sendToolResult, ptt, sendText, leadCreated }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, mode, fallbackReason, error, lines, muted, lang, langOverride, transport, voiceName, start, stop, setMuted, setLang, pttStart, pttStop, ptt, sendText, leadCreated],
  );
}
