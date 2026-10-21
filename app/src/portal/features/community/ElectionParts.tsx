import { useState } from 'react';
import { CheckCircle2, Crown, Gavel, Scale, UserCheck, Vote as VoteIcon } from 'lucide-react';
import { community, ELECTION_RULES, useStore, type Election, type User } from '@/data';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Countdown } from '@/components/ui/Countdown';
import { Stepper } from '@/components/ui/Stepper';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { resolveImage } from '@/portal/lib/images';
import { displayName, useFmt, useResult } from '../shared/usePortal';

export interface Eligibility {
  kycApproved: boolean;
  holdingDays: number;
  canVote: boolean;
  canStand: boolean;
  hasVoted: boolean;
  isCandidate: boolean;
}

export function ElectionHeader({ election, eligibleCount }: { election: Election; eligibleCount: number }) {
  const { t } = useT();
  const fmt = useFmt();
  const phaseIdx = election.status === 'nominations' ? 0 : election.status === 'voting' ? 1 : 2;
  const steps = (['nominations', 'voting', 'closed'] as const).map((s, i) => ({
    id: s,
    title: t(`status.${s}`),
    description: i === 0 ? fmt.date(election.nominationsOpenAt) : i === 1 ? fmt.date(election.votingOpensAt) : fmt.date(election.votingClosesAt),
    status: i < phaseIdx ? ('done' as const) : i === phaseIdx ? ('current' as const) : ('upcoming' as const),
  }));
  const turnout = eligibleCount ? Math.round((election.votedUserIds.length / eligibleCount) * 100) : 0;
  return (
    <Card tone="brand">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-text-3">{t('community.leader')}</p>
          <h2 className="mt-1 font-display text-xl font-semibold">{election.title}</h2>
        </div>
        <Badge tone={election.status === 'voting' ? 'success' : election.status === 'closed' ? 'neutral' : 'info'} variant="solid" pulse={election.status === 'voting'}>
          {t(`status.${election.status}`)}
        </Badge>
      </div>
      <Stepper steps={steps} className="mt-4" size="sm" showCounter={false} />
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        {election.status === 'voting' && (
          <span className="flex items-center gap-2">
            <span className="text-text-3">{t('portalC.elections.votingCloses')}</span>
            <Countdown to={election.votingClosesAt} units="days-hours" size="sm" />
          </span>
        )}
        {election.status === 'nominations' && (
          <span className="flex items-center gap-2">
            <span className="text-text-3">{t('portalC.elections.votingOpens')}</span>
            <span className="font-medium">{fmt.date(election.votingOpensAt)}</span>
          </span>
        )}
        <span className="flex items-center gap-2">
          <span className="text-text-3">{t('community.turnout')}</span>
          <span className="font-medium tabular">{fmt.pct(turnout, 0)}</span>
          <span className="text-xs text-text-3">({t('portalC.elections.turnoutDetail', { voted: fmt.number(election.votedUserIds.length), eligible: fmt.number(eligibleCount) })})</span>
        </span>
      </div>
    </Card>
  );
}

export function RulesPanel() {
  const { t } = useT();
  const r = ELECTION_RULES;
  const rules = [
    t('portalC.elections.ruleVoter', { days: r.voterMinHoldDays }),
    t('portalC.elections.ruleOneVote'),
    t('portalC.elections.ruleCandidate', { days: r.candidateMinHoldDays, n: r.nominationsRequired }),
    t('portalC.elections.ruleTerm', { months: r.termMonths }),
    t('portalC.elections.ruleWindow', { days: r.votingWindowDays }),
    t('portalC.elections.ruleRecall', { pct: r.recallPct }),
    t('portalC.elections.ruleRole'),
  ];
  return (
    <Card tone="muted">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <Scale className="size-4 text-brand" aria-hidden />
        {t('portalC.elections.rulesTitle')}
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-text-2">
        {rules.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </Card>
  );
}

export function EligibilityCard({ e, election }: { e: Eligibility; election: Election }) {
  const { t } = useT();
  const fmt = useFmt();
  const voting = election.status === 'voting';
  const lines = [
    { ok: e.kycApproved, text: e.kycApproved ? t('status.approved') : t('portalC.elections.kycNeeded') },
    { ok: e.holdingDays >= ELECTION_RULES.voterMinHoldDays, text: e.holdingDays >= 0 ? t('portalC.elections.holdingDays', { n: fmt.number(e.holdingDays) }) : t('portalC.elections.noHoldings') },
  ];
  return (
    <Card>
      <h2 className="flex items-center gap-2 font-display text-base font-semibold">
        <UserCheck className="size-4 text-brand" aria-hidden />
        {t('portalC.elections.yourEligibility')}
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        {lines.map((l, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className={cn('size-2 rounded-full', l.ok ? 'bg-success' : 'bg-warn')} aria-hidden />
            {l.text}
          </li>
        ))}
      </ul>
      <div className="mt-3 rounded-md bg-surface-2 p-3 text-sm">
        {e.hasVoted ? (
          <span className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-4" aria-hidden />
            {t('portalC.elections.alreadyVoted')}
          </span>
        ) : voting ? (
          <span className={e.canVote ? 'text-success' : 'text-text-2'}>{e.canVote ? t('portalC.elections.eligibleVoter') : t('portalC.elections.notEligibleVoter')}</span>
        ) : election.status === 'nominations' ? (
          <span className={e.canStand ? 'text-success' : 'text-text-2'}>{e.canStand ? t('portalC.elections.eligibleCandidate') : t('portalC.elections.notEligibleCandidate')}</span>
        ) : (
          <span className="text-text-2">{t('portalC.elections.electionClosed')}</span>
        )}
      </div>
    </Card>
  );
}

function CandidateCard({ election, candidate, user, e, totalVotes }: { election: Election; candidate: Election['candidates'][number]; user: User; e: Eligibility; totalVotes: number }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const run = useResult();
  const person = useStore((st) => st.state.users[candidate.userId]);
  const name = displayName(person, lang) || t('portalC.community.member');
  const isWinner = election.status === 'closed' && election.winnerId === candidate.userId;
  const pct = totalVotes ? Math.round((candidate.votes / totalVotes) * 100) : 0;
  const isSelf = candidate.userId === user.id;

  const nominate = () => run(community.nominate(user.id, election.id, candidate.userId), t('portalC.elections.nominated'));
  const vote = () => run(community.voteElection(user.id, election.id, candidate.userId), t('portalC.elections.voted'));

  return (
    <Card as="article" className={cn(isWinner && 'border-gold ring-2 ring-gold-soft')}>
      <div className="flex items-start gap-3">
        <Avatar name={name} src={resolveImage(person?.avatarUrl, name)} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-semibold">{name}</h3>
            {isWinner && (
              <Badge tone="gold" variant="solid" icon={<Crown className="size-3" />}>
                {t('portalC.elections.winner')}
              </Badge>
            )}
            {!candidate.approved && <Badge tone="warn" size="sm">{t('portalC.elections.awaitingApproval')}</Badge>}
            {isSelf && <Badge tone="brand" size="sm">{t('portalC.elections.youAreCandidate')}</Badge>}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-text-2">{candidate.statement}</p>
          <p className="mt-2 text-xs text-text-3">{t('portalC.elections.nominations', { n: fmt.number(candidate.nominations) })}</p>
          {election.status === 'closed' && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs">
                <span>{t('portalC.elections.votes', { n: fmt.number(candidate.votes) })}</span>
                <span className="tabular text-text-2">{fmt.pct(pct, 0)}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-pill bg-surface-3">
                <div className={cn('h-full rounded-pill', isWinner ? 'bg-gold' : 'bg-brand')} style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </div>
        <div className="shrink-0">
          {election.status === 'nominations' && !isSelf && (
            <Button size="sm" variant="secondary" icon={<Gavel />} onClick={nominate} disabled={!e.kycApproved}>
              {t('community.nominate')}
            </Button>
          )}
          {election.status === 'voting' && candidate.approved && (
            <Button size="sm" icon={<VoteIcon />} onClick={vote} disabled={!e.canVote || e.hasVoted}>
              {e.hasVoted ? t('community.voted') : t('community.vote')}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

export function CandidateList({ election, user, e }: { election: Election; user: User; e: Eligibility }) {
  const { t } = useT();
  const visible = election.status === 'nominations' ? election.candidates : election.candidates.filter((c) => c.approved);
  const sorted = election.status === 'closed' ? [...visible].sort((a, b) => b.votes - a.votes) : visible;
  const totalVotes = visible.reduce((a, c) => a + c.votes, 0);
  return (
    <section aria-label={t('community.candidates')} className="flex flex-col gap-3">
      <h2 className="font-display text-base font-semibold">{election.status === 'closed' ? t('portalC.elections.results') : t('community.candidates')}</h2>
      {sorted.length === 0 && <p className="text-sm text-text-3">{t('portalC.elections.noCandidates')}</p>}
      {sorted.map((c) => (
        <CandidateCard key={c.userId} election={election} candidate={c} user={user} e={e} totalVotes={totalVotes} />
      ))}
    </section>
  );
}

export function SelfNominateForm({ election, user, e }: { election: Election; user: User; e: Eligibility }) {
  const { t } = useT();
  const run = useResult();
  const [statement, setStatement] = useState('');
  if (election.status !== 'nominations' || e.isCandidate) return null;
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (run(community.nominate(user.id, election.id, user.id, statement), t('portalC.elections.nominated'))) setStatement('');
  };
  return (
    <Card as="section">
      <h2 className="font-display text-base font-semibold">{t('portalC.elections.selfNominate')}</h2>
      <p className="mt-1 text-sm text-text-3">{t('portalC.elections.selfNominateHint', { n: ELECTION_RULES.nominationsRequired })}</p>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-3">
        <Textarea label={t('portalC.elections.statement')} placeholder={t('portalC.elections.statementPlaceholder')} value={statement} onChange={(ev) => setStatement(ev.target.value)} rows={3} maxLength={400} showCount disabled={!e.canStand} />
        <Button type="submit" disabled={!e.canStand || statement.trim().length < 20}>
          {t('portalC.elections.submitNomination')}
        </Button>
        {!e.canStand && <p className="text-xs text-text-3">{t('portalC.elections.notEligibleCandidate')}</p>}
      </form>
    </Card>
  );
}
