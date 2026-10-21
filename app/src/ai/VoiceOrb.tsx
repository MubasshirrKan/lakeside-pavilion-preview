// Full-screen voice agent overlay: WebGL orb, live dual transcript, interrupt,
// mute, end call, EN/বাংলা toggle, captions toggle, push-to-talk fallback.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Captions, CaptionsOff, Mic, MicOff, PhoneOff, RotateCcw, Send, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { usePrefs } from '@/i18n/prefs';
import { Button, useFocusTrap, useLockBodyScroll, useToast } from '@/components/ui';
import backdropUrl from '@assets/web/ai-orb-backdrop-1920.webp';
import { useAI, useIdentity } from './aiStore';
import { useCompletionFlow } from './completionFlow';
import { ensureData } from './dataBridge';
import { FlowCards } from './FlowCards';
import { detectScriptLang, MIXED_FONT_STACK } from './lang';
import { OrbRenderer } from './orb';
import { useRealtime, type RealtimeApi } from './useRealtime';
import type { VoiceState } from './types';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false));
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export function VoiceOrb() {
  const ai = useAI();
  if (!ai.voiceOpen) return null;
  return <VoiceOverlay onClose={ai.closeVoice} />;
}

function VoiceOverlay({ onClose }: { onClose: () => void }) {
  const ai = useAI();
  const { t, lang: uiLang } = useT();
  const { setLang: setUiLang } = usePrefs();
  const identity = useIdentity();
  const toast = useToast();
  const reduced = usePrefersReducedMotion();
  const context = ai.context === 'admin' ? 'public' : ai.context;

  // Task-completion flow: cards + 3 s silence countdown after the closing question, end_conversation handling.
  const rtRef = useRef<RealtimeApi | null>(null);
  const onFlowEnd = useCallback(() => rtRef.current?.stop(), []);
  const flow = useCompletionFlow({ mode: 'voice', lang: uiLang, navigate: ai.navigate, onEnd: onFlowEnd });
  const rt = useRealtime({
    context,
    userId: identity.userId,
    staffId: identity.staffId,
    hooks: { onAssistantDone: flow.onAssistantDone, onUserSpeechStart: flow.onUserActivity, onUserTurn: flow.onUserTurn, onUiTool: flow.handleUiTool },
  });
  rtRef.current = rt;

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<OrbRenderer | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const [captions, setCaptions] = useState(true);
  const [backdropOk, setBackdropOk] = useState(true);
  const [typed, setTyped] = useState('');
  const started = useRef(false);

  useLockBodyScroll(true);
  useFocusTrap(rootRef, true, onClose);

  // Start the call once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void ensureData().then(() => rt.start(uiLang));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Orb renderer lifecycle.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = new OrbRenderer(canvas, reduced);
    rendererRef.current = r;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      r.setLevels(rt.levelsRef.current);
    };
    tick();
    const onResize = () => r.resize();
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      r.dispose();
      rendererRef.current = null;
    };
  }, [rt.levelsRef, reduced]);

  useEffect(() => {
    rendererRef.current?.setState(rt.state);
  }, [rt.state]);

  useEffect(() => {
    rendererRef.current?.setReducedMotion(reduced);
  }, [reduced]);

  // Auto-scroll transcript.
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [rt.lines]);

  useEffect(() => {
    if (rt.leadCreated) toast.success(t('ai.leadSaved'), t('ai.leadSavedHint'));
  }, [rt.leadCreated, toast, t]);

  const endCall = useCallback(() => {
    rt.stop();
    onClose();
  }, [rt, onClose]);

  // Manual override only; null = auto-detect the caller's language.
  const pickLang = (l: 'en' | 'bn' | null) => {
    rt.setLang(l);
    if (l) setUiLang(l);
  };

  const stateLabel: Record<VoiceState, string> = {
    idle: t('ai.voice.idle'),
    connecting: t('ai.voice.connecting'),
    listening: t('ai.voice.listening'),
    thinking: t('ai.voice.thinking'),
    speaking: t('ai.voice.speaking'),
    ended: t('ai.voice.ended'),
    error: t('ai.voice.error'),
  };

  const fallbackReasonText = rt.fallbackReason === 'mic' ? t('ai.voice.fallbackReasonMic') : rt.fallbackReason === 'webrtc' ? t('ai.voice.fallbackReasonWebrtc') : rt.fallbackReason ? t('ai.voice.fallbackReasonNetwork') : '';

  const submitTyped = () => {
    const text = typed.trim();
    if (!text) return;
    setTyped('');
    void rt.sendText(text);
  };
  const onTypedKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitTyped();
    }
  };

  const pttHold = {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      void rt.pttStart();
    },
    onPointerUp: () => rt.pttStop(),
    onPointerCancel: () => rt.pttStop(),
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        void rt.pttStart();
      }
    },
    onKeyUp: (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        rt.pttStop();
      }
    },
  };

  const dark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('ai.voice.title')}
      tabIndex={-1}
      className="fixed inset-0 z-[90] flex flex-col overflow-hidden text-text lp-fade-up"
      style={{ background: 'var(--bg-gradient)' }}
    >
      {backdropOk && (
        <img
          src={backdropUrl}
          alt=""
          aria-hidden
          onError={() => setBackdropOk(false)}
          className={cn('pointer-events-none absolute inset-0 h-full w-full object-cover', dark ? 'opacity-25' : 'opacity-90')}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.0)_40%,rgba(250,253,252,0.55)_100%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0)_40%,rgba(7,9,10,0.6)_100%)]" aria-hidden />

      {/* Top bar */}
      <header className="relative z-10 flex items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base font-semibold sm:text-lg">{t('ai.voice.title')}</h2>
          <p className="text-xs text-text-3">{rt.langOverride ? t('ai.voice.hint') : t('ai.voice.langHint')}</p>
        </div>
        <div role="radiogroup" aria-label={t('ai.voice.language')} title={t('ai.voice.langHint')} className="inline-flex h-9 items-center rounded-full border border-line bg-surface/80 p-1 text-xs font-medium shadow-xs backdrop-blur">
          {(
            [
              [null, t('ai.voice.autoLang')],
              ['en', 'EN'],
              ['bn', 'বাংলা'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={rt.langOverride === value}
              lang={value === 'bn' ? 'bn' : undefined}
              onClick={() => pickLang(value)}
              className={cn('rounded-full px-2.5 py-1 focus-ring', rt.langOverride === value ? 'bg-brand text-on-brand' : 'text-text-2 hover:text-text')}
            >
              {label}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" iconOnly aria-label={t('ai.voice.close')} title={t('ai.voice.close')} icon={<X />} onClick={endCall} className="bg-surface/70 backdrop-blur" />
      </header>

      {/* Orb */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4">
        <div className="relative aspect-square w-[min(72vw,340px)] sm:w-[min(50vh,420px)]">
          <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label={t('ai.voice.orbLabel', { state: stateLabel[rt.state] })} />
        </div>
        <p className="mt-2 flex items-center gap-2 text-sm font-medium text-text-2" role="status" aria-live="polite">
          <span className={cn('inline-block h-2 w-2 rounded-full', rt.state === 'listening' ? 'bg-success' : rt.state === 'speaking' ? 'bg-brand' : rt.state === 'thinking' ? 'bg-accent' : rt.state === 'error' ? 'bg-danger' : 'bg-text-3', rt.state === 'connecting' && 'animate-pulse')} aria-hidden />
          {stateLabel[rt.state]}
          {rt.muted && <span className="text-text-3">· {t('ai.voice.mute')}</span>}
        </p>

        {rt.mode === 'fallback' && (
          <div className="mt-3 flex max-w-md items-start gap-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs text-text-2" role="note">
            <AlertTriangle className="mt-px h-4 w-4 shrink-0 text-warn" aria-hidden />
            <span>
              <strong className="font-medium text-text">{t('ai.voice.fallbackNotice')}</strong> {fallbackReasonText}
            </span>
          </div>
        )}
        {rt.error && rt.mode === 'realtime' && (
          <p className="mt-3 max-w-md text-center text-xs text-danger" role="alert">
            {rt.error}
          </p>
        )}
        {rt.state === 'ended' && (
          <p className="mt-3 max-w-md text-center text-sm text-text-2" role="status">
            {flow.lastSummary ? t('ai.voice.endedSummary', { summary: flow.lastSummary }) : t('ai.voice.endedPlain')}
          </p>
        )}

        {/* Transcript */}
        <div
          ref={transcriptRef}
          aria-live="polite"
          aria-atomic="false"
          aria-label={t('ai.voice.transcript')}
          className={cn('mt-4 w-full max-w-xl overflow-y-auto scroll-thin px-1 transition-opacity', captions ? 'max-h-[22vh] opacity-100' : 'max-h-0 opacity-0')}
          style={{ fontFamily: MIXED_FONT_STACK }}
        >
          <ol className="flex flex-col gap-1.5">
            {rt.lines.slice(-8).map((l) => (
              <li key={l.id} lang={detectScriptLang(l.text)} className={cn('flex gap-2 text-sm leading-snug', l.role === 'user' ? 'justify-end' : 'justify-start')}>
                <span
                  className={cn(
                    'max-w-[85%] rounded-2xl px-3 py-1.5 shadow-xs backdrop-blur',
                    l.role === 'user' ? 'rounded-br-md bg-brand/90 text-on-brand' : 'rounded-bl-md bg-surface/85 text-text',
                    !l.final && 'opacity-80',
                  )}
                >
                  <span className="sr-only">{l.role === 'user' ? t('ai.voice.you') : t('ai.voice.assistant')}: </span>
                  {l.text}
                </span>
              </li>
            ))}
          </ol>
          <FlowCards flow={flow} onNavigate={ai.navigate} onStay={flow.onUserActivity} className="mt-2" compact />
        </div>
      </div>

      {/* Controls */}
      <footer className="relative z-10 flex flex-col items-center gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
        {rt.mode === 'fallback' && (
          <div className="flex w-full max-w-xl flex-col items-center gap-2">
            {rt.fallbackReason !== 'mic' && (
              <button
                type="button"
                {...pttHold}
                aria-pressed={rt.ptt === 'recording'}
                disabled={rt.ptt === 'transcribing' || rt.state === 'thinking' || rt.state === 'speaking'}
                className={cn(
                  'select-none touch-none rounded-full border px-6 py-3 text-sm font-medium shadow-sm transition-colors focus-ring disabled:opacity-60',
                  rt.ptt === 'recording' ? 'border-danger bg-danger text-white' : 'border-line-strong bg-surface text-text hover:bg-surface-2',
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <Mic className="h-4 w-4" aria-hidden />
                  {rt.ptt === 'recording' ? t('ai.voice.recording') : rt.ptt === 'transcribing' ? t('ai.voice.transcribing') : t('ai.voice.pushToTalk')}
                </span>
              </button>
            )}
            {rt.fallbackReason === 'mic' && <p className="text-center text-xs text-text-2">{t('ai.voice.micDenied')}</p>}
            <div className="flex w-full items-center gap-2 rounded-full border border-line bg-surface/90 p-1 pl-4 shadow-xs backdrop-blur">
              <input
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  flow.onUserActivity();
                }}
                onKeyDown={onTypedKey}
                placeholder={t('ai.voice.typePlaceholder')}
                aria-label={t('ai.voice.typePlaceholder')}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-text-3"
              />
              <Button size="sm" iconOnly aria-label={t('ai.send')} icon={<Send />} onClick={submitTyped} disabled={!typed.trim() || rt.state === 'thinking'} />
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="lg"
            iconOnly
            aria-label={rt.muted ? t('ai.voice.unmute') : t('ai.voice.mute')}
            title={rt.muted ? t('ai.voice.unmute') : t('ai.voice.mute')}
            aria-pressed={rt.muted}
            icon={rt.muted ? <MicOff /> : <Mic />}
            onClick={() => rt.setMuted(!rt.muted)}
            className={cn('rounded-full bg-surface/90 backdrop-blur', rt.muted && 'border-danger text-danger')}
            disabled={rt.mode === 'fallback'}
          />
          {rt.state === 'ended' || rt.state === 'error' ? (
            <Button
              variant="primary"
              size="lg"
              icon={<RotateCcw />}
              onClick={() => {
                flow.reset();
                void rt.start(rt.lang);
              }}
              className="rounded-full px-6"
              data-autofocus
            >
              {rt.state === 'error' ? t('ai.voice.reconnect') : t('ai.voice.callAgain')}
            </Button>
          ) : (
            <Button variant="danger" size="lg" icon={<PhoneOff />} onClick={endCall} className="rounded-full px-6" data-autofocus>
              {t('ai.voice.end')}
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            iconOnly
            aria-label={captions ? t('ai.voice.captionsOff') : t('ai.voice.captionsOn')}
            title={captions ? t('ai.voice.captionsOff') : t('ai.voice.captionsOn')}
            aria-pressed={captions}
            icon={captions ? <Captions /> : <CaptionsOff />}
            onClick={() => setCaptions((c) => !c)}
            className="rounded-full bg-surface/90 backdrop-blur"
          />
        </div>
        <p className="max-w-md text-center text-2xs text-text-3">{t('ai.voice.privacy')}</p>
      </footer>
    </div>,
    document.body,
  );
}
