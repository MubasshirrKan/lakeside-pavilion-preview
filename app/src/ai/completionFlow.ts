// Task-completion flow (client side of the server's CONVERSATION_POLICY
// "TASK COMPLETION FLOW"): UI tools confirm_action / show_link /
// end_conversation, confirmation cards, and the silence countdown that ends a
// chat or call after the closing question ("Do you want to know or ask
// anything else?") when the person does not reply.
//
// Transport-agnostic: the chat hook and the voice transport call
// onAssistantDone / onUserActivity / handleUiTool; the UI renders `cards`.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang } from '@/data/types';
import { newId } from '@/lib/id';
import type { ToolResult } from './tools';

export type FlowCardKind = 'confirm' | 'link' | 'ending';
export type ConfirmKind = 'lead' | 'page' | 'document' | 'callback';

export interface FlowCard {
  id: string;
  kind: FlowCardKind;
  confirmKind?: ConfirmKind;
  summary?: string;
  url?: string;
  label?: string;
  /** Resolved target for link cards: in-app path or external URL. */
  external?: boolean;
  acknowledged: boolean;
  createdAt: number;
}

export interface CompletionFlowOptions {
  mode: 'chat' | 'voice';
  lang: Lang;
  /** Seconds of silence after the closing question before the countdown ends the session (voice 3, chat 8). */
  silenceSeconds?: number;
  /** Seconds after the model's "ending in three seconds" line (end_conversation). */
  endSeconds?: number;
  /** In-app navigation for show_link. */
  navigate: (path: string) => void;
  /** Called when the countdown finishes or end_conversation completes. */
  onEnd: (reason: 'silence' | 'end_conversation') => void;
}

export interface CompletionFlow {
  cards: FlowCard[];
  /** Seconds remaining on the visible countdown, or null. */
  countdown: number | null;
  countdownReason: 'silence' | 'end_conversation' | null;
  /** True while a closing question is pending an answer. */
  awaitingReply: boolean;
  /** Summary of the last completed task (for the "call ended" line). */
  lastSummary: string | null;
  /** Route a UI tool call. Returns null when the tool is not a UI tool. */
  handleUiTool: (name: string, input: Record<string, unknown>) => ToolResult | null;
  /** A task-completing tool (e.g. create_lead) succeeded outside the UI tools. */
  markTaskCompleted: (summary?: string) => void;
  /** The assistant finished a turn (chat: final text; voice: audio finished playing). */
  onAssistantDone: (text: string) => void;
  /** Any user activity (typing, speech start): cancels the countdown. */
  onUserActivity: () => void;
  /** The user sent a message / finished a speech turn: clears the pending task flag. */
  onUserTurn: () => void;
  ackCard: (id: string) => void;
  reset: () => void;
}

const CLOSING_RE = /(anything|something)\s+(else|more)|আরও\s*কিছু|আর\s*কিছু|অন্য\s*কিছু|আরো\s*কিছু|aro\s*kichu|ar\s*kichu|kichu\s*(jante|bolte)/i;
const ENDING_RE = /ending (this|the) conversation|three seconds|তিন সেকেন্ড|কথোপকথন শেষ|শেষ করছি/i;

/** True when the assistant's text asks the policy's closing question. */
export function isClosingQuestion(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return CLOSING_RE.test(t) || (/\?\s*$/.test(t) && /else|more|কিছু/i.test(t.slice(-120)));
}

export function isEndingLine(text: string): boolean {
  return ENDING_RE.test(text);
}

/** Resolve a show_link URL: in-app route (navigate) vs external (new tab). */
export function resolveLink(url: string): { path?: string; href: string; external: boolean } {
  const u = url.trim();
  if (u.startsWith('/') && !u.startsWith('//')) return { path: u, href: u, external: false };
  try {
    const parsed = new URL(u, window.location.origin);
    if (parsed.origin === window.location.origin) return { path: parsed.pathname + parsed.search + parsed.hash, href: parsed.pathname + parsed.search + parsed.hash, external: false };
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return { href: parsed.href, external: true };
  } catch {
    /* fall through */
  }
  return { href: '#', external: true };
}

export function useCompletionFlow(opts: CompletionFlowOptions): CompletionFlow {
  const { mode, lang, navigate, onEnd } = opts;
  const silenceSeconds = opts.silenceSeconds ?? (mode === 'voice' ? 3 : 8);
  const endSeconds = opts.endSeconds ?? 3;
  const [cards, setCards] = useState<FlowCard[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [countdownReason, setCountdownReason] = useState<'silence' | 'end_conversation' | null>(null);
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  const taskCompletedRef = useRef(false);
  const endRequestedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setCountdown(null);
    setCountdownReason(null);
  }, []);

  const startCountdown = useCallback(
    (seconds: number, reason: 'silence' | 'end_conversation') => {
      clearTimer();
      let left = seconds;
      setCountdown(left);
      setCountdownReason(reason);
      setCards((prev) => (prev.some((c) => c.kind === 'ending') ? prev : [...prev, { id: newId('card'), kind: 'ending', acknowledged: false, createdAt: Date.now() }]));
      timerRef.current = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          setCountdown(0);
          taskCompletedRef.current = false;
          endRequestedRef.current = false;
          setAwaitingReply(false);
          onEndRef.current(reason);
        } else setCountdown(left);
      }, 1000);
    },
    [clearTimer],
  );

  const markTaskCompleted = useCallback((summary?: string) => {
    taskCompletedRef.current = true;
    if (summary) setLastSummary(summary);
  }, []);

  const handleUiTool = useCallback<CompletionFlow['handleUiTool']>(
    (name, input) => {
      const str = (k: string) => (typeof input[k] === 'string' ? (input[k] as string).trim() : '');
      if (name === 'confirm_action') {
        const kind = (['lead', 'page', 'document', 'callback'] as const).find((k) => k === str('kind')) ?? 'lead';
        const summary = str('summary');
        setCards((prev) => [...prev.filter((c) => c.kind !== 'ending'), { id: newId('card'), kind: 'confirm', confirmKind: kind, summary, acknowledged: false, createdAt: Date.now() }]);
        markTaskCompleted(summary);
        return { content: JSON.stringify({ ok: true, shown: 'confirmation_card', kind, next: 'Ask the closing question now.' }) };
      }
      if (name === 'show_link') {
        const url = str('url');
        const label = str('label') || url;
        if (!url) return { content: JSON.stringify({ ok: false, error: 'url required' }), isError: true };
        const r = resolveLink(url);
        if (r.external && r.href !== '#') window.open(r.href, '_blank', 'noopener,noreferrer');
        else if (r.path) navigate(r.path);
        setCards((prev) => [...prev.filter((c) => c.kind !== 'ending'), { id: newId('card'), kind: 'link', url: r.href, label, external: r.external, acknowledged: false, createdAt: Date.now() }]);
        markTaskCompleted(label);
        return { content: JSON.stringify({ ok: true, shown: 'link_card', opened: r.external ? 'new_tab' : 'in_app', url: r.href, next: 'Confirm you showed the right page, then ask the closing question.' }) };
      }
      if (name === 'end_conversation') {
        endRequestedRef.current = true;
        return { content: JSON.stringify({ ok: true, note: `The ${mode === 'voice' ? 'call' : 'chat'} will end ${endSeconds} seconds after your closing line.` }) };
      }
      return null;
    },
    [markTaskCompleted, navigate, mode, endSeconds],
  );

  const onAssistantDone = useCallback(
    (text: string) => {
      if (endRequestedRef.current) {
        startCountdown(endSeconds, 'end_conversation');
        return;
      }
      if (taskCompletedRef.current && isClosingQuestion(text)) {
        setAwaitingReply(true);
        startCountdown(silenceSeconds, 'silence');
      } else if (taskCompletedRef.current && isEndingLine(text)) {
        startCountdown(endSeconds, 'end_conversation');
      }
    },
    [startCountdown, silenceSeconds, endSeconds],
  );

  const onUserActivity = useCallback(() => {
    if (timerRef.current || countdown !== null) {
      clearTimer();
      setCards((prev) => prev.filter((c) => c.kind !== 'ending'));
    }
  }, [clearTimer, countdown]);

  const onUserTurn = useCallback(() => {
    onUserActivity();
    taskCompletedRef.current = false;
    endRequestedRef.current = false;
    setAwaitingReply(false);
  }, [onUserActivity]);

  const ackCard = useCallback((id: string) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, acknowledged: true } : c)));
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    taskCompletedRef.current = false;
    endRequestedRef.current = false;
    setAwaitingReply(false);
    setCards([]);
  }, [clearTimer]);

  useEffect(() => () => clearTimer(), [clearTimer]);
  void lang;

  return useMemo(
    () => ({ cards, countdown, countdownReason, awaitingReply, lastSummary, handleUiTool, markTaskCompleted, onAssistantDone, onUserActivity, onUserTurn, ackCard, reset }),
    [cards, countdown, countdownReason, awaitingReply, lastSummary, handleUiTool, markTaskCompleted, onAssistantDone, onUserActivity, onUserTurn, ackCard, reset],
  );
}
