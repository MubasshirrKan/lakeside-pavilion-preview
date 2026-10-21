// Streaming chat hook: SSE from /api/chat, client-side tool round-trips,
// AbortController stop, conversation persisted per user + context.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Lang } from '@/data/types';
import { newId } from '@/lib/id';
import { ChatHttpError, streamChat } from './api';
import { buildSystemPrompt } from './context';
import { runTool, toolsFor } from './tools';
import type { AIContext, ApiMessage, ContentBlock, ToolUseBlock, UiMessage } from './types';

export type ChatStatus = 'idle' | 'streaming' | 'tools';

export interface UseChatOptions {
  context: AIContext;
  lang: Lang;
  userId?: string;
  staffId?: string;
  pathname?: string;
  /** Storage namespace (user id or 'anon'). */
  storageKey: string;
  onLeadCreated?: () => void;
  /** UI tools (confirm_action / show_link / end_conversation) handled by the completion flow. */
  onUiTool?: UseChatToolHook;
  /** The assistant finished its turn (after any tool rounds) with this final text. */
  onTurnDone?: (text: string) => void;
}

export type UseChatToolHook = NonNullable<import('./types').ToolRunContext['onUiTool']>;

interface Persisted {
  v: 1;
  ui: UiMessage[];
  api: ApiMessage[];
  updatedAt: string;
}

const MAX_TOOL_ROUNDS = 6;
const MAX_API_MESSAGES = 40;

function load(key: string): Persisted | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw) as Persisted;
    if (p?.v !== 1 || !Array.isArray(p.ui) || !Array.isArray(p.api)) return null;
    return p;
  } catch {
    return null;
  }
}

function save(key: string, p: Persisted) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    /* quota / private mode */
  }
}

/** Trim the API transcript so the request stays small; keep it starting with a user message and never split a tool pair. */
function trimApi(api: ApiMessage[]): ApiMessage[] {
  if (api.length <= MAX_API_MESSAGES) return api;
  let start = api.length - MAX_API_MESSAGES;
  while (start < api.length && !(api[start].role === 'user' && typeof api[start].content === 'string')) start++;
  return api.slice(start);
}

export function transcriptText(ui: UiMessage[]): string {
  return ui
    .filter((m) => m.text.trim())
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text.trim()}`)
    .join('\n');
}

export function useChat(opts: UseChatOptions) {
  const { context, lang, userId, staffId, pathname, storageKey, onLeadCreated, onUiTool, onTurnDone } = opts;
  const key = `lp.ai.chat.v1.${storageKey}.${context}`;
  const [messages, setMessages] = useState<UiMessage[]>(() => load(key)?.ui ?? []);
  const apiRef = useRef<ApiMessage[]>(load(key)?.api ?? []);
  const [status, setStatus] = useState<ChatStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const uiRef = useRef<UiMessage[]>(messages);
  useEffect(() => {
    uiRef.current = messages;
  }, [messages]);

  // Reload when the namespace changes (sign in / out, context switch).
  useEffect(() => {
    const p = load(key);
    setMessages(p?.ui ?? []);
    apiRef.current = p?.api ?? [];
    setError(null);
  }, [key]);

  const persist = useCallback(
    (ui: UiMessage[]) => {
      save(key, { v: 1, ui: ui.slice(-80), api: trimApi(apiRef.current), updatedAt: new Date().toISOString() });
    },
    [key],
  );

  const update = useCallback(
    (fn: (prev: UiMessage[]) => UiMessage[]) => {
      setMessages((prev) => {
        const next = fn(prev);
        uiRef.current = next;
        return next;
      });
    },
    [],
  );

  const patchAssistant = useCallback(
    (id: string, patch: Partial<UiMessage> | ((m: UiMessage) => Partial<UiMessage>)) => {
      update((prev) => prev.map((m) => (m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)));
    },
    [update],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const clear = useCallback(() => {
    stop();
    apiRef.current = [];
    update(() => []);
    setError(null);
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }, [key, stop, update]);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || abortRef.current) return;
      setError(null);
      const ac = new AbortController();
      abortRef.current = ac;

      const userMsg: UiMessage = { id: newId('msg'), role: 'user', text: content, createdAt: new Date().toISOString() };
      const assistantId = newId('msg');
      const assistantMsg: UiMessage = { id: assistantId, role: 'assistant', text: '', createdAt: new Date().toISOString(), toolCalls: [] };
      update((prev) => [...prev, userMsg, assistantMsg]);
      apiRef.current = trimApi([...apiRef.current, { role: 'user', content }]);
      setStatus('streaming');

      const system = buildSystemPrompt({ context, lang, userId, pathname });
      const tools = toolsFor(context, 'chat');
      const toolCtx = {
        context,
        lang,
        userId,
        staffId,
        leadSource: 'chatbot' as const,
        transcript: () => transcriptText(uiRef.current),
        onUiTool,
      };

      try {
        for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
          let turnText = '';
          const toolUses: ToolUseBlock[] = [];
          let stopReason = 'end_turn';
          let streamError: string | null = null;

          await streamChat(
            { messages: apiRef.current, system, tools, context, maxTokens: 2048 },
            {
              signal: ac.signal,
              onEvent: (e) => {
                if (e.type === 'text') {
                  turnText += e.text;
                  const delta = e.text;
                  patchAssistant(assistantId, (m) => ({ text: m.text + delta }));
                } else if (e.type === 'tool_use') {
                  toolUses.push({ type: 'tool_use', id: e.id, name: e.name, input: e.input ?? {} });
                  patchAssistant(assistantId, (m) => ({ toolCalls: [...(m.toolCalls ?? []), { id: e.id, name: e.name, input: e.input ?? {}, status: 'running' }] }));
                } else if (e.type === 'done') {
                  stopReason = e.stop_reason;
                } else if (e.type === 'error') {
                  streamError = e.message;
                }
              },
            },
          );

          if (streamError) throw new ChatHttpError(502, streamError);

          if (stopReason === 'tool_use' && toolUses.length > 0) {
            setStatus('tools');
            const assistantBlocks: ContentBlock[] = [];
            if (turnText.trim()) assistantBlocks.push({ type: 'text', text: turnText });
            assistantBlocks.push(...toolUses);
            apiRef.current = [...apiRef.current, { role: 'assistant', content: assistantBlocks }];

            const results: ContentBlock[] = [];
            for (const tu of toolUses) {
              const r = await runTool(tu.name, tu.input, toolCtx);
              if (r.leadCreated) onLeadCreated?.();
              results.push({ type: 'tool_result', tool_use_id: tu.id, content: r.content, is_error: r.isError });
              patchAssistant(assistantId, (m) => ({ toolCalls: (m.toolCalls ?? []).map((c) => (c.id === tu.id ? { ...c, status: r.isError ? 'error' : 'done' } : c)) }));
            }
            apiRef.current = [...apiRef.current, { role: 'user', content: results }];
            // Visual separation between pre-tool text and the continuation.
            if (turnText.trim()) patchAssistant(assistantId, (m) => ({ text: m.text.endsWith('\n') ? m.text : `${m.text}\n\n` }));
            setStatus('streaming');
            continue;
          }

          if (stopReason === 'refusal') {
            patchAssistant(assistantId, (m) => ({ text: m.text || (lang === 'bn' ? 'দুঃখিত, এই অনুরোধে সাহায্য করতে পারছি না।' : 'Sorry, I cannot help with that request.') }));
          }
          apiRef.current = [...apiRef.current, { role: 'assistant', content: turnText || (lang === 'bn' ? '(কোনো উত্তর নেই)' : '(no reply)') }];
          onTurnDone?.(turnText);
          break;
        }
      } catch (e) {
        if (ac.signal.aborted) {
          // Keep the partial text; make the API transcript consistent.
          const partial = uiRef.current.find((m) => m.id === assistantId)?.text ?? '';
          const last = apiRef.current[apiRef.current.length - 1];
          if (last?.role === 'user') apiRef.current = [...apiRef.current, { role: 'assistant', content: partial || (lang === 'bn' ? '(থামানো হয়েছে)' : '(stopped)') }];
          patchAssistant(assistantId, (m) => ({ text: m.text || (lang === 'bn' ? '(থামানো হয়েছে)' : '(stopped)') }));
        } else {
          const msg = e instanceof ChatHttpError ? `${e.message}` : e instanceof Error ? e.message : 'Request failed';
          setError(msg);
          patchAssistant(assistantId, { error: msg });
          // Roll back the API transcript so the next send is a clean user turn.
          const last = apiRef.current[apiRef.current.length - 1];
          if (last?.role === 'user' && typeof last.content === 'string') apiRef.current = apiRef.current.slice(0, -1);
          else if (last?.role === 'user') {
            // tool_result pair in flight: drop everything after the last plain user turn
            let i = apiRef.current.length - 1;
            while (i >= 0 && !(apiRef.current[i].role === 'user' && typeof apiRef.current[i].content === 'string')) i--;
            apiRef.current = apiRef.current.slice(0, Math.max(0, i));
          }
        }
      } finally {
        abortRef.current = null;
        setStatus('idle');
        persist(uiRef.current);
      }
    },
    [context, lang, userId, staffId, pathname, update, patchAssistant, persist, onLeadCreated, onUiTool, onTurnDone],
  );

  const retryLast = useCallback(() => {
    const ui = uiRef.current;
    const lastUser = [...ui].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    // Remove the failed pair and resend.
    update((prev) => {
      const idx = prev.findIndex((m) => m.id === lastUser.id);
      return idx >= 0 ? prev.slice(0, idx) : prev;
    });
    void send(lastUser.text);
  }, [send, update]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const busy = status !== 'idle';
  return useMemo(() => ({ messages, status, busy, error, send, stop, clear, retryLast }), [messages, status, busy, error, send, stop, clear, retryLast]);
}
