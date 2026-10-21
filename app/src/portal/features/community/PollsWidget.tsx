import { useState } from 'react';
import { BarChart3, CheckCircle2 } from 'lucide-react';
import { community, type Poll, type User } from '@/data';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { useFmt, useResult } from '../shared/usePortal';

function PollCard({ poll, user, canVote }: { poll: Poll; user: User; canVote: boolean }) {
  const { t } = useT();
  const fmt = useFmt();
  const run = useResult();
  const [choice, setChoice] = useState<string | null>(null);
  const total = poll.options.reduce((a, o) => a + o.votes, 0);
  const voted = poll.votedUserIds.includes(user.id);
  const closed = new Date(poll.closesAt).getTime() < Date.now();
  const showResults = voted || closed;
  const vote = () => {
    if (!choice) return;
    if (run(community.votePoll(user.id, poll.id, choice), t('portalC.community.pollVoted'))) setChoice(null);
  };
  return (
    <div className="border-t border-line pt-4 first:border-t-0 first:pt-0">
      <p className="text-sm font-medium leading-snug">{poll.question}</p>
      <p className="mt-1 text-xs text-text-3">
        {closed ? t('portalC.community.pollClosed') : t('portalC.community.pollCloses', { when: fmt.relative(poll.closesAt) })} · {t('portalC.community.pollVotes', { n: fmt.number(total) })}
      </p>
      <div className="mt-3 space-y-2" role={showResults ? undefined : 'radiogroup'} aria-label={poll.question}>
        {poll.options.map((o) => {
          const pct = total ? Math.round((o.votes / total) * 100) : 0;
          if (showResults) {
            return (
              <div key={o.id}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span>{o.text}</span>
                  <span className="tabular text-text-2">{fmt.pct(pct, 0)}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-pill bg-surface-3">
                  <div className="h-full rounded-pill bg-brand transition-[width]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          }
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={choice === o.id}
              onClick={() => setChoice(o.id)}
              disabled={!canVote}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:shadow-focus disabled:opacity-60',
                choice === o.id ? 'border-brand bg-brand-soft text-text' : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <span>{o.text}</span>
              {choice === o.id && <CheckCircle2 className="size-4 text-brand" aria-hidden />}
            </button>
          );
        })}
      </div>
      {showResults ? (
        voted && (
          <Badge tone="success" size="sm" className="mt-3" icon={<CheckCircle2 className="size-3" />}>
            {t('portalC.community.youVoted')}
          </Badge>
        )
      ) : (
        <Button size="sm" className="mt-3" onClick={vote} disabled={!choice || !canVote} fullWidth>
          {t('community.vote')}
        </Button>
      )}
      {!canVote && !showResults && <p className="mt-2 text-xs text-text-3">{t('portalC.community.kycGateVote')}</p>}
    </div>
  );
}

export function PollsWidget({ polls, user, canVote }: { polls: Poll[]; user: User; canVote: boolean }) {
  const { t } = useT();
  return (
    <Card as="section">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <BarChart3 className="size-4 text-brand" aria-hidden />
        {t('community.polls')}
      </h2>
      {polls.length ? (
        <div className="mt-4 space-y-4">
          {polls.map((p) => (
            <PollCard key={p.id} poll={p} user={user} canVote={canVote} />
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-text-3">{t('portalC.community.noPolls')}</p>
      )}
    </Card>
  );
}
