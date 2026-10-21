// React context shared by AIProvider, ChatWidget, VoiceOrb and useAI().
// Kept separate from AIProvider.tsx to avoid import cycles.

import { createContext, useContext, useMemo } from 'react';
import { useReady } from '@/data';
import { useSession as useLibSession } from '@/lib/session';
import { resolveIdentity, type ResolvedIdentity } from './dataBridge';
import type { AIContext } from './types';

export interface AIApi {
  chatOpen: boolean;
  voiceOpen: boolean;
  /** Prefill text handed to the chat composer on open. */
  prefill: string | null;
  openChat(prefill?: string): void;
  closeChat(): void;
  toggleChat(): void;
  openVoice(): void;
  closeVoice(): void;
  /** Resolved audience for prompts and tools. */
  context: AIContext;
  pathname: string;
  navigate(path: string): void;
  consumePrefill(): void;
}

export const AIReactContext = createContext<AIApi | null>(null);

export const OPEN_VOICE_EVENT = 'lp:open-voice';
export const OPEN_CHAT_EVENT = 'lp:open-chat';

/** Fallback when used outside <AIProvider>: talk to the provider through window events. */
const detached: AIApi = {
  chatOpen: false,
  voiceOpen: false,
  prefill: null,
  openChat: (prefill) => window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { prefill } })),
  closeChat: () => undefined,
  toggleChat: () => window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT)),
  openVoice: () => window.dispatchEvent(new CustomEvent(OPEN_VOICE_EVENT)),
  closeVoice: () => undefined,
  context: 'public',
  pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
  navigate: (path) => {
    window.location.assign(path);
  },
  consumePrefill: () => undefined,
};

/** Public hook: openChat(prefill?), openVoice(), plus state. Safe outside the provider. */
export function useAI(): AIApi {
  return useContext(AIReactContext) ?? detached;
}

/** Signed-in identity resolved against the data layer (re-evaluates on session / boot changes). */
export function useIdentity(): ResolvedIdentity {
  const ready = useReady();
  const { session } = useLibSession();
  const userId = session?.userId;
  const role = session?.role;
  return useMemo(() => resolveIdentity(), [ready, userId, role]);
}

export function contextFor(pathname: string, role: string | null): AIContext {
  if (pathname.startsWith('/admin') && role === 'admin') return 'admin';
  if (role === 'investor' || role === 'owner') return 'investor';
  return 'public';
}
