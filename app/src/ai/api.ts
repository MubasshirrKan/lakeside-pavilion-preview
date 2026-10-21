// Fetch helpers for the local proxy (/api/*). SSE parsing for /api/chat.

import type { ChatEvent, ChatRequestBody } from './types';
import { PREVIEW_ONLY } from '@/lib/config';

function requireLiveApi() {
  if (PREVIEW_ONLY) throw new Error('AI services are not connected in this frontend preview.');
}

export class ChatHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Stream /api/chat; calls onEvent for each SSE event. Resolves when the stream ends. */
export async function streamChat(body: ChatRequestBody, opts: { signal?: AbortSignal; onEvent: (e: ChatEvent) => void }): Promise<void> {
  requireLiveApi();
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal: opts.signal,
  });
  if (!res.ok || !res.body) {
    let msg = res.statusText || `HTTP ${res.status}`;
    try {
      const j = (await res.json()) as { error?: string; message?: string };
      msg = j.error ?? j.message ?? msg;
    } catch {
      /* non-JSON error body */
    }
    throw new ChatHttpError(res.status, msg);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const data = chunk
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trimStart())
        .join('\n');
      if (!data) continue;
      try {
        opts.onEvent(JSON.parse(data) as ChatEvent);
      } catch {
        /* ignore malformed line */
      }
    }
  }
}

export interface CompletedTurn {
  text: string;
  toolUses: { id: string; name: string; input: Record<string, unknown> }[];
  stopReason: string;
}

/** Non-streaming convenience: collect a full turn. */
export async function completeChat(body: ChatRequestBody, signal?: AbortSignal, onText?: (delta: string) => void): Promise<CompletedTurn> {
  let text = '';
  const toolUses: CompletedTurn['toolUses'] = [];
  let stopReason = 'end_turn';
  let error: string | null = null;
  await streamChat(body, {
    signal,
    onEvent: (e) => {
      if (e.type === 'text') {
        text += e.text;
        onText?.(e.text);
      } else if (e.type === 'tool_use') toolUses.push({ id: e.id, name: e.name, input: e.input ?? {} });
      else if (e.type === 'done') stopReason = e.stop_reason;
      else if (e.type === 'error') error = e.message;
    },
  });
  if (error) throw new ChatHttpError(502, error);
  return { text, toolUses, stopReason };
}

export interface RealtimeToken {
  client_secret: { value: string; expires_at: number };
  value?: string;
  expires_at?: number;
  deployment: string;
  webrtcUrl: string;
  webrtcFilteredUrl?: string;
  websocketUrl?: string;
  voice: string;
  language: 'en' | 'bn';
}

export async function fetchRealtimeToken(body: { language: 'en' | 'bn'; instructions: string; voice?: string }, signal?: AbortSignal): Promise<RealtimeToken> {
  requireLiveApi();
  const res = await fetch('/api/realtime/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = (await res.json()) as { error?: string; message?: string };
      msg = j.error ?? j.message ?? msg;
    } catch {
      /* ignore */
    }
    throw new ChatHttpError(res.status, msg);
  }
  const j = (await res.json()) as RealtimeToken;
  if (!j.client_secret?.value && j.value) j.client_secret = { value: j.value, expires_at: j.expires_at ?? 0 };
  if (!j.client_secret?.value || !j.webrtcUrl) throw new ChatHttpError(502, 'Realtime token response incomplete');
  return j;
}

export async function transcribeAudio(blob: Blob, language: 'en' | 'bn', signal?: AbortSignal): Promise<string> {
  requireLiveApi();
  const fd = new FormData();
  const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : blob.type.includes('wav') ? 'wav' : 'webm';
  fd.append('file', blob, `clip.${ext}`);
  fd.append('language', language);
  const res = await fetch('/api/transcribe', { method: 'POST', body: fd, signal });
  if (!res.ok) throw new ChatHttpError(res.status, `Transcription failed (${res.status})`);
  const j = (await res.json()) as { text?: string };
  return (j.text ?? '').trim();
}
