// Floating chat launcher + panel (full-screen sheet on mobile).

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowUp, Mic, RotateCcw, Sparkles, Square, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button, useFocusTrap, useLockBodyScroll, useOverlayOpen, useToast } from '@/components/ui';
import { useAI, useIdentity } from './aiStore';
import { useCompletionFlow } from './completionFlow';
import { suggestedPrompts } from './context';
import { FlowCards } from './FlowCards';
import { ensureData } from './dataBridge';
import { detectScriptLang, MIXED_FONT_STACK } from './lang';
import { Markdown } from './Markdown';
import { isUiTool, toolLabel } from './tools';
import { useChat } from './useChat';
import type { UiMessage } from './types';

const HIDDEN_PATHS = ['/login', '/register'];

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false));
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}

/** Viewport narrower than 900 px (admin drawers take the full width there). */
function useNarrowAdmin() {
  const [narrow, setNarrow] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(max-width: 899px)').matches : false));
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 899px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

export function ChatWidget() {
  const ai = useAI();
  const { t, lang } = useT();
  const identity = useIdentity();
  const toast = useToast();
  const isMobile = useIsMobile();
  const overlayOpen = useOverlayOpen();
  const narrowAdmin = useNarrowAdmin();
  // Admin pages below 900 px open their editors in drawers that carry their own bottom action bars;
  // the launcher would sit on top of those buttons, so it steps aside while a drawer / modal is open.
  const hidden = HIDDEN_PATHS.some((p) => ai.pathname.startsWith(p)) || (ai.pathname.startsWith('/admin') && narrowAdmin && overlayOpen && !ai.chatOpen);

  const storageKey = identity.staffId ?? identity.userId ?? 'anon';

  // Task-completion flow: cards + "no reply" countdown (8 s in chat) that closes the panel.
  const onFlowEnd = useCallback(() => {
    toast.info(t('ai.flow.chatEnded'));
    ai.closeChat();
  }, [ai, toast, t]);
  const flow = useCompletionFlow({ mode: 'chat', lang, navigate: ai.navigate, onEnd: onFlowEnd });

  const onLeadCreated = useCallback(() => {
    toast.success(t('ai.leadSaved'), t('ai.leadSavedHint'));
    flow.markTaskCompleted(t('ai.leadSaved'));
  }, [toast, t, flow]);

  const chat = useChat({
    context: ai.context,
    lang,
    userId: identity.userId,
    staffId: identity.staffId,
    pathname: ai.pathname,
    storageKey,
    onLeadCreated,
    onUiTool: flow.handleUiTool,
    onTurnDone: flow.onAssistantDone,
  });

  const [draft, setDraft] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const open = ai.chatOpen && !hidden && !ai.voiceOpen;

  useLockBodyScroll(open && isMobile);
  useFocusTrap(panelRef, open && isMobile, ai.closeChat);

  // Escape closes the desktop panel too (mobile handled by the focus trap).
  useEffect(() => {
    if (!open || isMobile) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') ai.closeChat();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, isMobile, ai]);

  // Prefill from useAI().openChat(prefill)
  useEffect(() => {
    if (open && ai.prefill) {
      setDraft(ai.prefill);
      ai.consumePrefill();
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open, ai]);

  useEffect(() => {
    if (open) {
      void ensureData();
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
    } else flow.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Auto-scroll while streaming.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom || chat.busy) el.scrollTop = el.scrollHeight;
  }, [chat.messages, chat.busy, open]);

  const prompts = useMemo(() => suggestedPrompts(ai.context, lang, ai.pathname), [ai.context, lang, ai.pathname]);

  const sendPrompt = useCallback(
    (text: string) => {
      flow.onUserTurn();
      void chat.send(text);
    },
    [flow, chat],
  );

  const submit = useCallback(() => {
    const text = draft.trim();
    if (!text || chat.busy) return;
    setDraft('');
    sendPrompt(text);
  }, [draft, chat.busy, sendPrompt]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const subtitle = ai.context === 'admin' ? t('ai.subtitleAdmin') : ai.context === 'investor' ? t('ai.subtitleInvestor') : t('ai.subtitlePublic');
  const contextLabel = ai.context === 'admin' ? t('ai.contextAdmin') : ai.context === 'investor' ? t('ai.contextInvestor') : t('ai.contextPublic');

  if (hidden) return null;

  return (
    <>
      {!open && !ai.voiceOpen && (
        <button
          type="button"
          onClick={() => ai.openChat()}
          aria-label={t('ai.launcher')}
          title={t('ai.launcher')}
          className={cn(
            'group fixed right-4 z-[70] flex h-12 items-center gap-2 rounded-full bg-brand px-3.5 text-on-brand shadow-lg sm:hover:pr-5',
            'bottom-[calc(4.75rem+var(--fab-offset)+env(safe-area-inset-bottom))] sm:bottom-[calc(1.5rem+var(--fab-offset))] sm:right-6',
            'transition-transform hover:-translate-y-0.5 hover:bg-brand-hover focus-ring',
          )}
        >
          <Sparkles className="h-5 w-5" aria-hidden />
          <span className="hidden text-sm font-medium sm:group-hover:inline sm:[.lp-fab-labelled_&]:inline">{t('ai.title')}</span>
        </button>
      )}

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal={isMobile ? 'true' : undefined}
          aria-label={t('ai.title')}
          className={cn(
            'fixed z-[75] flex flex-col overflow-hidden bg-surface text-text shadow-lg',
            isMobile ? 'inset-0 lp-slide-up' : 'bottom-6 right-6 h-[min(680px,calc(100vh-3rem))] w-[400px] rounded-xl border border-line lp-fade-up',
          )}
        >
          <header className="flex items-center gap-3 border-b border-line px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden>
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="truncate font-display text-base font-semibold">{t('ai.title')}</h2>
                <span className="rounded-full bg-surface-2 px-2 py-px text-2xs uppercase tracking-wide text-text-3">{contextLabel}</span>
              </div>
              <p className="truncate text-xs text-text-3">{subtitle}</p>
            </div>
            {ai.context !== 'admin' && <Button variant="ghost" size="sm" iconOnly aria-label={t('ai.openVoice')} title={t('ai.openVoice')} icon={<Mic />} onClick={() => ai.openVoice()} />}
            <Button variant="ghost" size="sm" iconOnly aria-label={t('ai.clear')} title={t('ai.clear')} icon={<Trash2 />} onClick={chat.clear} disabled={chat.messages.length === 0} />
            <Button variant="ghost" size="sm" iconOnly aria-label={t('ai.close')} title={t('ai.close')} icon={<X />} onClick={ai.closeChat} data-autofocus />
          </header>

          <div ref={listRef} className="flex-1 overflow-y-auto scroll-thin px-4 py-4" aria-live="polite" aria-busy={chat.busy} style={{ fontFamily: MIXED_FONT_STACK }}>
            {chat.messages.length === 0 ? (
              <div className="flex h-full flex-col justify-end gap-3">
                <p className="text-sm text-text-2">{subtitle}.</p>
                <p className="text-2xs font-medium uppercase tracking-wider text-text-3">{t('ai.suggested')}</p>
                <ul className="flex flex-col gap-2">
                  {prompts.map((p) => (
                    <li key={p}>
                      <button type="button" onClick={() => sendPrompt(p)} className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-left text-sm text-text hover:border-line-strong hover:bg-surface-3 focus-ring">
                        {p}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ol className="flex flex-col gap-4">
                {chat.messages.map((m, i) => (
                  <MessageRow key={m.id} m={m} lang={lang} streaming={chat.busy && i === chat.messages.length - 1} onNavigate={ai.navigate} onRetry={chat.retryLast} />
                ))}
              </ol>
            )}
            <FlowCards flow={flow} onNavigate={ai.navigate} onStay={flow.onUserActivity} className="mt-3 pl-8" />
          </div>

          {chat.messages.length > 0 && !chat.busy && (
            <div className="flex gap-2 overflow-x-auto scroll-thin px-4 pb-1">
              {prompts.slice(0, 3).map((p) => (
                <button key={p} type="button" onClick={() => sendPrompt(p)} className="shrink-0 rounded-full border border-line bg-surface px-3 py-1 text-xs text-text-2 hover:bg-surface-2 focus-ring">
                  {p}
                </button>
              ))}
            </div>
          )}

          <footer className="border-t border-line px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
            <div className="flex items-end gap-2 rounded-xl border border-line bg-surface-2 p-1.5 focus-within:border-line-focus">
              <textarea
                ref={inputRef}
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  flow.onUserActivity();
                }}
                onKeyDown={onKeyDown}
                rows={1}
                placeholder={t('ai.placeholder')}
                aria-label={t('ai.placeholder')}
                className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-text outline-none placeholder:text-text-3"
                style={{ fieldSizing: 'content' } as React.CSSProperties}
              />
              {chat.busy ? (
                <Button variant="secondary" size="sm" iconOnly aria-label={t('ai.stop')} title={t('ai.stop')} icon={<Square className="h-3.5 w-3.5 fill-current" />} onClick={chat.stop} />
              ) : (
                <Button variant="primary" size="sm" iconOnly aria-label={t('ai.send')} title={t('ai.send')} icon={<ArrowUp />} onClick={submit} disabled={!draft.trim()} />
              )}
            </div>
            <p className="mt-1.5 px-1 text-center text-2xs text-text-3">{t('ai.disclaimer')}</p>
          </footer>
        </div>
      )}
    </>
  );
}

function MessageRow({ m, lang, streaming, onNavigate, onRetry }: { m: UiMessage; lang: 'en' | 'bn'; streaming: boolean; onNavigate: (p: string) => void; onRetry: () => void }) {
  const { t } = useT();
  const scriptLang = detectScriptLang(m.text);
  if (m.role === 'user') {
    return (
      <li className="flex justify-end" lang={scriptLang}>
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-sm text-on-brand [overflow-wrap:anywhere] whitespace-pre-wrap">{m.text}</div>
      </li>
    );
  }
  const showTyping = streaming && !m.text.trim() && !(m.toolCalls ?? []).some((c) => c.status === 'running');
  return (
    <li className="flex gap-2" lang={scriptLang}>
      <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden>
        <Sparkles className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 max-w-[90%] flex-1">
        {(m.toolCalls ?? []).some((c) => !isUiTool(c.name)) && (
          <ul className="mb-1.5 flex flex-wrap gap-1.5">
            {m.toolCalls!.filter((c) => !isUiTool(c.name)).map((c) => (
              <li key={c.id} className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs', c.status === 'running' ? 'border-brand/40 bg-brand-soft text-brand' : c.status === 'error' ? 'border-danger/40 bg-danger-soft text-danger' : 'border-line bg-surface-2 text-text-3')}>
                {c.status === 'running' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" aria-hidden />}
                {toolLabel(c.name, lang)}
              </li>
            ))}
          </ul>
        )}
        {showTyping ? (
          <TypingDots label={t('ai.thinking')} />
        ) : (
          <Markdown text={m.text} lang={lang} onNavigate={onNavigate} streaming={streaming} />
        )}
        {m.error && (
          <div className="mt-2 flex items-center gap-2 rounded-md border border-danger/30 bg-danger-soft px-2.5 py-1.5 text-xs text-danger">
            <span className="flex-1">{t('ai.errorGeneric')}</span>
            <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
              <RotateCcw className="h-3 w-3" aria-hidden /> {t('ai.retry')}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

export function TypingDots({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 py-1.5" role="status" aria-label={label}>
      <span className="ai-dot" />
      <span className="ai-dot [animation-delay:150ms]" />
      <span className="ai-dot [animation-delay:300ms]" />
      <style>{`.ai-dot{width:6px;height:6px;border-radius:9999px;background:var(--text-3);display:inline-block;animation:ai-bounce 1s infinite ease-in-out}@keyframes ai-bounce{0%,80%,100%{transform:translateY(0);opacity:.5}40%{transform:translateY(-3px);opacity:1}}`}</style>
    </span>
  );
}
