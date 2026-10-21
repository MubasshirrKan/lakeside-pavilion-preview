// One-paragraph portfolio insight generated via /api/chat on mount, cached per
// day per user in localStorage. Mount directly or let AIProvider portal it into
// an element with id="ai-insight-slot".

import { useCallback, useEffect, useState } from 'react';
import { Mic, RefreshCw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button, Skeleton } from '@/components/ui';
import { completeChat } from './api';
import { useAI, useIdentity } from './aiStore';
import { buildSystemPrompt } from './context';
import { ensureData, portfolioSummary } from './dataBridge';
import { Markdown } from './Markdown';

export interface AIInsightCardProps {
  className?: string;
  /** Override the resolved signed-in user. */
  userId?: string;
}

interface Cached {
  text: string;
  at: string;
}

function cacheKey(userId: string, lang: string) {
  return `lp.ai.insight.v1.${userId}.${new Date().toISOString().slice(0, 10)}.${lang}`;
}

/** One request per cache key at a time (StrictMode double effects, several cards on one page). */
const inflight = new Map<string, Promise<string>>();

export function AIInsightCard({ className, userId: userIdProp }: AIInsightCardProps) {
  const { t, lang } = useT();
  const ai = useAI();
  const identity = useIdentity();
  const userId = userIdProp ?? identity.userId;
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hasLots, setHasLots] = useState<boolean | null>(null);

  const generate = useCallback(
    async (force = false) => {
      if (!userId) return;
      await ensureData();
      const pf = portfolioSummary(userId);
      const lots = !!pf && pf.lots.length > 0;
      setHasLots(lots);
      if (!lots) return;
      const key = cacheKey(userId, lang);
      if (!force) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const c = JSON.parse(raw) as Cached;
            if (c.text) {
              setText(c.text);
              return;
            }
          }
        } catch {
          /* ignore */
        }
      }
      setLoading(true);
      setError(false);
      try {
        let p = inflight.get(key);
        if (!p) {
          const system = buildSystemPrompt({ context: 'investor', lang, userId, pathname: '/' });
          const prompt =
            lang === 'bn'
              ? 'এই বিনিয়োগকারীর জন্য আজকের পোর্টফোলিও ইনসাইট এক অনুচ্ছেদে (সর্বোচ্চ ৭০ শব্দ) লিখুন: বর্তমান মান ও পরিবর্তন, পরবর্তী ম্যাচিউরিটি বা অপেক্ষমাণ কাজ, এবং একটি সুনির্দিষ্ট পরবর্তী ধাপ অ্যাপের একটি লিংকসহ। কোনো শিরোনাম, বুলেট বা চার্ট নয়; কোনো রিটার্নের নিশ্চয়তা নয়।'
              : "Write today's portfolio insight for this investor in ONE paragraph (max 70 words): current value and change, the next maturity or pending action, and one concrete next step with an in-app link. No headings, bullets or charts; never promise returns.";
          p = completeChat({ messages: [{ role: 'user', content: prompt }], system, context: 'investor', maxTokens: 300, effort: 'low' })
            .then((turn) => {
              const out = turn.text.trim();
              if (!out) throw new Error('empty');
              try {
                localStorage.setItem(key, JSON.stringify({ text: out, at: new Date().toISOString() } satisfies Cached));
              } catch {
                /* ignore */
              }
              return out;
            })
            .finally(() => inflight.delete(key));
          inflight.set(key, p);
        }
        setText(await p);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [userId, lang],
  );

  useEffect(() => {
    setText(null);
    setError(false);
    void generate(false);
  }, [generate]);

  return (
    <section className={cn('relative overflow-hidden rounded-xl border border-line bg-surface p-4 shadow-xs', className)} aria-labelledby="ai-insight-title" aria-busy={loading}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-soft/70 blur-2xl" aria-hidden />
      <header className="relative mb-2 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden>
          <Sparkles className="h-4 w-4" />
        </span>
        <h3 id="ai-insight-title" className="flex-1 font-display text-sm font-semibold">
          {t('ai.insight.title')}
        </h3>
        {userId && hasLots && (
          <Button variant="ghost" size="xs" iconOnly aria-label={t('ai.insight.refresh')} title={t('ai.insight.refresh')} icon={<RefreshCw className={cn(loading && 'animate-spin')} />} onClick={() => void generate(true)} disabled={loading} />
        )}
      </header>
      <div className="relative min-h-[3rem] text-sm text-text-2">
        {!userId ? (
          <p>{t('ai.insight.signIn')}</p>
        ) : hasLots === false ? (
          <p>{t('ai.insight.empty')}</p>
        ) : loading || (text === null && !error) ? (
          <div className="space-y-2" aria-label={t('ai.insight.loading')}>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ) : error ? (
          <p className="text-text-3">{t('ai.insight.error')}</p>
        ) : (
          <Markdown text={text ?? ''} lang={lang} onNavigate={ai.navigate} />
        )}
      </div>
      {userId && (
        <footer className="relative mt-3 flex flex-wrap items-center gap-2">
          <Button size="xs" variant="secondary" icon={<Sparkles />} onClick={() => ai.openChat()}>
            {t('ai.insight.ask')}
          </Button>
          <Button size="xs" variant="ghost" icon={<Mic />} onClick={() => ai.openVoice()}>
            {t('ai.insight.talk')}
          </Button>
          <span className="ml-auto text-2xs text-text-3">{t('ai.insight.caveat')}</span>
        </footer>
      )}
    </section>
  );
}
