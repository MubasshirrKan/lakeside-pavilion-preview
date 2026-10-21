// Public surface of the AI layer.
//
//   import { AIProvider, useAI, AIInsightCard } from '@/ai';
//   useAI().openChat('What is the minimum investment?'); useAI().openVoice();
//   window.dispatchEvent(new CustomEvent('lp:open-voice'));
//   <div id="ai-insight-slot" /> on the dashboard receives <AIInsightCard/> automatically.

export { AIProvider } from './AIProvider';
export { useAI, OPEN_CHAT_EVENT, OPEN_VOICE_EVENT, type AIApi } from './aiStore';
export { AIInsightCard, type AIInsightCardProps } from './AIInsightCard';
export { ChatWidget } from './ChatWidget';
export { VoiceOrb } from './VoiceOrb';
export { useChat } from './useChat';
export { useRealtime } from './useRealtime';
export { Markdown } from './Markdown';
export { ChartBlock, parseChartSpec } from './ChartBlock';
export { buildSystemPrompt, buildVoiceInstructions, suggestedPrompts } from './context';
export { toolsFor, runTool, TOOL_DEFS } from './tools';
export type { AIContext, ChartSpec, UiMessage, TranscriptLine, VoiceState } from './types';
