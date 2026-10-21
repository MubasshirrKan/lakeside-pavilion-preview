// Shared types for the AI layer (chat, voice, context packs, tools).

import type { Lang } from '@/data/types';

export type AIContext = 'public' | 'investor' | 'admin';

/** Anthropic-style content blocks we round-trip through /api/chat. */
export type TextBlock = { type: 'text'; text: string };
export type ToolUseBlock = { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> };
export type ToolResultBlock = { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock;

export interface ApiMessage {
  role: 'user' | 'assistant';
  content: string | ContentBlock[];
}

/** SSE events emitted by POST /api/chat. */
export type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'done'; stop_reason: string; model?: string; usage?: unknown; stop_details?: unknown }
  | { type: 'error'; status?: number; message: string };

export interface ToolCallView {
  id: string;
  name: string;
  input: Record<string, unknown>;
  /** Short human label while running / after completion. */
  status: 'running' | 'done' | 'error';
}

/** What the chat panel renders. */
export interface UiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  toolCalls?: ToolCallView[];
  error?: string;
}

export interface ChatRequestBody {
  messages: ApiMessage[];
  system?: string;
  tools?: ToolDefinition[];
  context: AIContext;
  maxTokens?: number;
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}

export interface ToolDefinition {
  name: string;
  description: string;
  input_schema: { type: 'object'; properties: Record<string, unknown>; required?: string[] };
}

/** ```chart fenced block payload. */
export interface ChartSpec {
  type?: 'line' | 'area' | 'bar';
  title?: string;
  xKey?: string;
  yLabel?: string;
  series?: { key: string; label?: string; color?: string }[];
  data: Record<string, string | number>[];
  /** Optional caveat line, e.g. "Projection, not a guarantee". */
  note?: string;
}

export interface ToolRunContext {
  context: AIContext;
  lang: Lang;
  /** Resolved signed-in portal user id (investor/owner) if any. */
  userId?: string;
  /** Resolved staff id if any (admin). */
  staffId?: string;
  /** Plain-text transcript of the conversation so far (for create_lead). */
  transcript?: () => string;
  /** Lead source to stamp on create_lead. */
  leadSource?: 'chatbot' | 'voice';
  /** Handles confirm_action / show_link / end_conversation in the UI; returns null when not a UI tool. */
  onUiTool?: (name: string, input: Record<string, unknown>) => { content: string; isError?: boolean } | null;
}

export type VoiceState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended' | 'error';

export interface TranscriptLine {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  final: boolean;
  at: number;
}
