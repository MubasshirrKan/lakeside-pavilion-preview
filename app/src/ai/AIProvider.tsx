// Mounts the chat widget and voice orb once, owns their open state, tracks the
// router location (it lives outside <RouterProvider>, so it subscribes to the
// data router directly) and portals <AIInsightCard/> into #ai-insight-slot.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSession } from '@/lib/session';
import { router } from '@/router';
import { AIReactContext, OPEN_CHAT_EVENT, OPEN_VOICE_EVENT, contextFor, type AIApi } from './aiStore';
import { ChatWidget } from './ChatWidget';
import { ensureData } from './dataBridge';
import { VoiceOrb } from './VoiceOrb';
import { appRoute } from '@/lib/config';

function useRouterPathname(): string {
  const [pathname, setPathname] = useState(() => appRoute(router.state.location.pathname));
  useEffect(() => {
    const unsub = router.subscribe((s) => setPathname(appRoute(s.location.pathname)));
    return () => unsub();
  }, []);
  return pathname;
}

export function AIProvider({ children }: { children?: ReactNode }) {
  const pathname = useRouterPathname();
  const { role } = useSession();
  const [chatOpen, setChatOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [prefill, setPrefill] = useState<string | null>(null);

  useEffect(() => {
    void ensureData();
  }, []);

  const openChat = useCallback((p?: string) => {
    if (p) setPrefill(p);
    setVoiceOpen(false);
    setChatOpen(true);
  }, []);
  const closeChat = useCallback(() => setChatOpen(false), []);
  const toggleChat = useCallback(() => setChatOpen((o) => !o), []);
  const openVoice = useCallback(() => setVoiceOpen(true), []);
  const closeVoice = useCallback(() => setVoiceOpen(false), []);
  const consumePrefill = useCallback(() => setPrefill(null), []);
  const navigate = useCallback(
    (path: string) => {
      void router.navigate(path);
      if (window.matchMedia('(max-width: 639px)').matches) setChatOpen(false);
    },
    [],
  );

  // Global events: window.dispatchEvent(new CustomEvent('lp:open-voice')) / 'lp:open-chat' { detail: { prefill } }
  useEffect(() => {
    const onVoice = () => openVoice();
    const onChat = (e: Event) => openChat((e as CustomEvent<{ prefill?: string }>).detail?.prefill);
    window.addEventListener(OPEN_VOICE_EVENT, onVoice);
    window.addEventListener(OPEN_CHAT_EVENT, onChat);
    return () => {
      window.removeEventListener(OPEN_VOICE_EVENT, onVoice);
      window.removeEventListener(OPEN_CHAT_EVENT, onChat);
    };
  }, [openVoice, openChat]);

  // Close the voice overlay when navigating to auth pages.
  useEffect(() => {
    if (pathname.startsWith('/login') || pathname.startsWith('/register')) setVoiceOpen(false);
  }, [pathname]);

  const value = useMemo<AIApi>(
    () => ({ chatOpen, voiceOpen, prefill, openChat, closeChat, toggleChat, openVoice, closeVoice, context: contextFor(pathname, role), pathname, navigate, consumePrefill }),
    [chatOpen, voiceOpen, prefill, openChat, closeChat, toggleChat, openVoice, closeVoice, pathname, role, navigate, consumePrefill],
  );

  return (
    <AIReactContext.Provider value={value}>
      {children}
      {/* Client decision 2026-10-19: no AI for investors/owners inside the platform. The chat stays in the
          management console only; the voice guide lives on the landing site. */}
      {pathname.startsWith('/admin') && <ChatWidget />}
      {pathname.startsWith('/admin') && <VoiceOrb />}
    </AIReactContext.Provider>
  );
}

// (dashboard insight card removed by client decision 2026-10-19)
