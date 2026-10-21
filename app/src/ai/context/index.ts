// Builds system prompts and suggested prompts per context and language.

import type { Lang } from '@/data/types';
import type { AIContext } from '../types';
import { buildAdminPack } from './admin';
import { buildInvestorPack } from './investor';
import { buildPublicPack } from './public';
import { behaviourRules, voiceRules } from './rules';

export interface PromptInput {
  context: AIContext;
  /** Interface language: used for the first greeting only; replies follow the user's language. */
  lang: Lang;
  userId?: string;
  pathname?: string;
  /** Voice only: caller pinned a language with the toggle. */
  langOverride?: Lang | null;
}

export function buildSystemPrompt({ context, lang, userId, pathname }: PromptInput): string {
  const pack = context === 'admin' ? buildAdminPack(lang) : context === 'investor' ? buildInvestorPack(lang, userId) : buildPublicPack(lang);
  const where = pathname ? `\nCURRENT PAGE: ${pathname}` : '';
  return `${pack}${where}\n\n${behaviourRules(context, lang)}`;
}

/** Instructions for the realtime voice session (kept well under the 20k limit). */
export function buildVoiceInstructions({ context, lang, userId, langOverride = null }: PromptInput): string {
  const pack = context === 'investor' ? buildInvestorPack(lang, userId) : buildPublicPack(lang);
  const trimmed = pack.length > 14_000 ? `${pack.slice(0, 14_000)}\n[...]` : pack;
  return `You are the Lakeside Pavilion voice assistant.\n\n${trimmed}\n\n${voiceRules(lang, context, langOverride)}`;
}

export function suggestedPrompts(context: AIContext, lang: Lang, pathname = '/'): string[] {
  const bn = lang === 'bn';
  if (context === 'admin') {
    return bn
      ? ['আজকের প্ল্যাটফর্ম KPI সংক্ষেপে বলুন', 'পেমেন্ট ভেরিফিকেশন কিউতে কী আছে?', 'এই মাসের ম্যানেজমেন্ট রিপোর্টের খসড়া করুন', 'লিড ফানেল বিশ্লেষণ করুন', 'টাওয়ার এ-র দামের প্রবণতা চার্টে দেখান']
      : ['Summarise today\'s platform KPIs', 'What is in the payment verification queue?', 'Draft this month\'s management report', 'Analyse the lead funnel', 'Chart the price trend for Tower A'];
  }
  if (context === 'investor') {
    const base = bn
      ? ['আমার পোর্টফোলিও কেমন চলছে?', 'আমার কোন লট কবে ম্যাচিউর হবে?', 'এখন বিক্রি করলে পেনাল্টি কত?', 'গত ৯০ দিনের পোর্টফোলিও মান চার্টে দেখান', 'পরবর্তী বাই-ব্যাক উইন্ডো কবে?']
      : ['How is my portfolio doing?', 'When do my lots mature?', 'What penalty applies if I sell now?', 'Chart my portfolio value over 90 days', 'When is the next buy-back window?'];
    if (pathname.startsWith('/market/')) base.unshift(bn ? 'এই প্রপার্টির দামের ইতিহাস দেখান' : 'Show this property\'s price history');
    if (pathname.startsWith('/reports')) base.unshift(bn ? 'এই ত্রৈমাসিকের পোর্টফোলিও স্টেটমেন্টের সারাংশ দিন' : 'Summarise my portfolio statement for this quarter');
    return base.slice(0, 5);
  }
  return bn
    ? ['সর্বনিম্ন বিনিয়োগ কত এবং কখন বিক্রি করতে পারব?', 'ভগ্নাংশ মালিকানা কীভাবে কাজ করে?', 'কোন কোন পেমেন্ট পদ্ধতি আছে?', 'KYC-র ধাপগুলো কী কী?', 'আমাকে কল করতে বলুন']
    : ['What is the minimum investment and when can I sell?', 'How does fractional ownership work here?', 'Which payment methods are accepted?', 'What are the KYC steps?', 'Ask the team to call me'];
}

export { behaviourRules, voiceRules } from './rules';
