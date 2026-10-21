// Cards for the task-completion flow: confirmation (green tick + OK), link
// (label + URL + OK) and the ending countdown. Used by the chat list and the
// voice transcript.

import { Check, CheckCircle2, ExternalLink, Link2, TimerReset } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { Button } from '@/components/ui';
import type { CompletionFlow, FlowCard } from './completionFlow';

export interface FlowCardsProps {
  flow: CompletionFlow;
  onNavigate: (path: string) => void;
  /** Called when the person taps "Continue" on the ending card. */
  onStay?: () => void;
  className?: string;
  compact?: boolean;
}

export function FlowCards({ flow, onNavigate, onStay, className, compact }: FlowCardsProps) {
  const { t } = useT();
  if (flow.cards.length === 0) return null;
  return (
    <ul className={cn('flex flex-col gap-2', className)} aria-live="polite">
      {flow.cards.map((c) => (
        <li key={c.id}>
          <Card card={c} flow={flow} onNavigate={onNavigate} onStay={onStay} compact={compact} t={t} />
        </li>
      ))}
    </ul>
  );
}

function Card({ card, flow, onNavigate, onStay, compact, t }: { card: FlowCard; flow: CompletionFlow; onNavigate: (p: string) => void; onStay?: () => void; compact?: boolean; t: ReturnType<typeof useT>['t'] }) {
  const base = cn('rounded-xl border bg-surface/95 p-3 shadow-xs backdrop-blur', compact ? 'text-xs' : 'text-sm');
  if (card.kind === 'ending') {
    const n = flow.countdown ?? 0;
    const label = flow.countdownReason === 'end_conversation' ? t('ai.flow.endingIn', { n }) : t('ai.flow.closingIn', { n });
    return (
      <div className={cn(base, 'flex items-center gap-3 border-warn/40 bg-warn-soft')} role="timer" aria-live="assertive" aria-atomic="true">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warn/15 font-display text-lg font-semibold tabular text-warn" aria-hidden>
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-text">{label}</p>
          {flow.countdownReason === 'silence' && <p className="text-text-3">{t('ai.flow.stayHint')}</p>}
        </div>
        {onStay && (
          <Button size="xs" variant="secondary" icon={<TimerReset />} onClick={onStay}>
            {t('ai.flow.stay')}
          </Button>
        )}
      </div>
    );
  }
  if (card.kind === 'link') {
    return (
      <div className={cn(base, 'flex items-start gap-3 border-line', card.acknowledged && 'opacity-70')}>
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden>
          <Link2 className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-text">{card.label}</p>
          <a
            href={card.url}
            target={card.external ? '_blank' : undefined}
            rel={card.external ? 'noopener noreferrer' : undefined}
            onClick={(e) => {
              if (!card.external && card.url) {
                e.preventDefault();
                onNavigate(card.url);
              }
            }}
            className="inline-flex max-w-full items-center gap-1 truncate text-link underline underline-offset-2"
          >
            <span className="truncate">{card.url}</span>
            {card.external && <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />}
          </a>
        </div>
        <Button size="xs" variant={card.acknowledged ? 'ghost' : 'primary'} icon={card.acknowledged ? <Check /> : undefined} onClick={() => flow.ackCard(card.id)} aria-pressed={card.acknowledged}>
          {t('ai.flow.ok')}
        </Button>
      </div>
    );
  }
  const title =
    card.confirmKind === 'page' ? t('ai.flow.pageShown') : card.confirmKind === 'document' ? t('ai.flow.documentShown') : card.confirmKind === 'callback' ? t('ai.flow.callbackBooked') : t('ai.flow.leadSaved');
  return (
    <div className={cn(base, 'flex items-start gap-3 border-success/40', card.acknowledged && 'opacity-70')} role="status">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success-soft text-success" aria-hidden>
        <CheckCircle2 className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-text">{title}</p>
        {card.summary && <p className="text-text-2">{card.summary}</p>}
      </div>
      <Button size="xs" variant={card.acknowledged ? 'ghost' : 'primary'} icon={card.acknowledged ? <Check /> : undefined} onClick={() => flow.ackCard(card.id)} aria-pressed={card.acknowledged}>
        {t('ai.flow.ok')}
      </Button>
    </div>
  );
}
