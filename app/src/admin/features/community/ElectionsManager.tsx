// Elections: create, approve nominations, open voting, live tally (counts only),
// close + announce, term tracking, recall placeholder and the rules panel.

import { useMemo, useState } from 'react';
import { Check, Gavel, Megaphone, Plus, Trophy, Vote, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, ConfirmModal, EmptyState, Input, Modal, ProgressBar } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { ELECTION_RULES, community, usePlatform, type Election } from '@/data';
import { AuditTrail, InfoBanner, NoteModal, PageGate, Row, DetailList, Section, Stat, StatusChip, displayName, fromLocalInput, toLocalInput, useActor, useFmt, useRunAction } from '../sharedB';

export function ElectionsManager() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId, can } = useActor();
  const run = useRunAction();
  const manage = can('elections.manage');
  const elections = useMemo(() => Object.values(s.elections).sort((a, b) => b.votingOpensAt.localeCompare(a.votingOpensAt)), [s.elections]);
  const active = elections.find((e) => e.status !== 'closed');
  const past = elections.filter((e) => e.status === 'closed');
  const eligible = useMemo(() => Object.values(s.users).filter((u) => u.kyc.status === 'approved').length, [s.users]);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [opensAt, setOpensAt] = useState(toLocalInput(new Date(Date.now() + 14 * 86_400_000).toISOString()));
  const [closesAt, setClosesAt] = useState(toLocalInput(new Date(Date.now() + 21 * 86_400_000).toISOString()));

  return (
    <PageGate permission="elections.manage" title={t('admin.elections')}>
      <PageHeader
        title={t('admin.elections')}
        subtitle={t('adminB.elections.subtitle')}
        actions={
          <Button icon={<Plus />} disabled={!manage || !!active} onClick={() => setCreateOpen(true)} title={active ? t('adminB.elections.activeExists') : undefined}>
            {t('adminB.elections.create')}
          </Button>
        }
      />
      {!manage && <InfoBanner tone="warn" className="mb-4">{t('adminB.shared.readOnly')}</InfoBanner>}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-6">
          {active ? <ActiveElection election={active} eligible={eligible} manage={manage} /> : <EmptyState icon={<Vote />} title={t('adminB.elections.none')} description={t('adminB.elections.noneHint')} />}
          <Section title={t('adminB.elections.terms')} subtitle={t('adminB.elections.termsHint')} icon={<Trophy className="size-4" />}>
            {past.length === 0 && <p className="text-sm text-text-3">{t('adminB.elections.noPast')}</p>}
            <ul className="divide-y divide-line">
              {past.map((e) => {
                const w = e.winnerId ? s.users[e.winnerId] : undefined;
                const winner = e.candidates.find((c) => c.userId === e.winnerId);
                const daysLeft = e.termEndsAt ? Math.ceil((new Date(e.termEndsAt).getTime() - Date.now()) / 86_400_000) : 0;
                const turnout = eligible ? (e.votedUserIds.length / eligible) * 100 : 0;
                return (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                    <Avatar name={w?.name ?? '—'} src={w?.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-text">{e.title}</p>
                      <p className="text-xs text-text-2">
                        {w ? t('adminB.elections.wonBy', { name: displayName(w, lang), votes: fmt.num(winner?.votes ?? 0) }) : t('adminB.elections.noWinner')} · {t('community.turnout')} {fmt.pct(turnout, 0)}
                      </p>
                    </div>
                    {e.termEndsAt && <Badge tone={daysLeft > 0 ? 'success' : 'neutral'} size="sm">{daysLeft > 0 ? t('adminB.elections.termEnds', { date: fmt.date(e.termEndsAt), days: fmt.num(daysLeft) }) : t('adminB.elections.termEnded', { date: fmt.date(e.termEndsAt) })}</Badge>}
                  </li>
                );
              })}
            </ul>
            <InfoBanner tone="info" title={t('adminB.elections.recallTitle')}>{t('adminB.elections.recallHint', { pct: fmt.num(ELECTION_RULES.recallPct) })}</InfoBanner>
          </Section>
          <AuditTrail actionPrefix="election." initial={6} compact />
        </div>
        <Section title={t('adminB.elections.rules')} icon={<Gavel className="size-4" />} className="lg:sticky lg:top-20 lg:self-start">
          <DetailList>
            <Row label={t('adminB.elections.rule.voters')} value={fmt.days(ELECTION_RULES.voterMinHoldDays)} />
            <Row label={t('adminB.elections.rule.candidates')} value={fmt.days(ELECTION_RULES.candidateMinHoldDays)} />
            <Row label={t('adminB.elections.rule.nominations')} value={fmt.num(ELECTION_RULES.nominationsRequired)} />
            <Row label={t('adminB.elections.rule.term')} value={t('adminB.elections.months', { n: fmt.num(ELECTION_RULES.termMonths) })} />
            <Row label={t('adminB.elections.rule.window')} value={fmt.days(ELECTION_RULES.votingWindowDays)} />
            <Row label={t('adminB.elections.rule.recall')} value={fmt.pct(ELECTION_RULES.recallPct, 0)} />
          </DetailList>
          <p className="text-xs text-text-3">{t('adminB.elections.rulesNote')}</p>
        </Section>
      </div>
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t('adminB.elections.create')}
        description={t('adminB.elections.createHint')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>{t('common.cancel')}</Button>
            <Button disabled={!title.trim() || !opensAt || !closesAt} onClick={() => {
              const res = run(community.createElection(actorId, { title: title.trim(), votingOpensAt: fromLocalInput(opensAt)!, votingClosesAt: fromLocalInput(closesAt)! }), { title: t('adminB.elections.created') });
              if (res) { setCreateOpen(false); setTitle(''); }
            }}>
              {t('common.create')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input label={t('adminB.elections.title')} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Community Leader Election 2027-28" />
          <Input type="datetime-local" label={t('adminB.elections.votingOpens')} value={opensAt} onChange={(e) => setOpensAt(e.target.value)} />
          <Input type="datetime-local" label={t('adminB.elections.votingCloses')} value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />
        </div>
      </Modal>
    </PageGate>
  );
}

function ActiveElection({ election: e, eligible, manage }: { election: Election; eligible: number; manage: boolean }) {
  const { t, lang: uiLang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { actorId } = useActor();
  const run = useRunAction();
  const [approveTarget, setApproveTarget] = useState<{ userId: string; approved: boolean } | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const approved = e.candidates.filter((c) => c.approved);
  const votes = e.votedUserIds.length;
  const turnout = eligible ? (votes / eligible) * 100 : 0;
  const maxVotes = Math.max(1, ...e.candidates.map((c) => c.votes));
  const sorted = [...e.candidates].sort((a, b) => b.votes - a.votes || b.nominations - a.nominations);

  return (
    <Section
      title={e.title}
      icon={<Vote className="size-4" />}
      subtitle={<span className="flex flex-wrap items-center gap-2"><StatusChip status={e.status} size="sm" />{t('adminB.elections.window', { from: fmt.dateTime(e.votingOpensAt), to: fmt.dateTime(e.votingClosesAt) })}</span>}
      actions={
        <div className="flex flex-wrap gap-2">
          {e.status === 'nominations' && <Button size="sm" icon={<Vote />} disabled={!manage || approved.length < 2} title={approved.length < 2 ? t('adminB.elections.needTwo') : undefined} onClick={() => run(community.openVoting(actorId, e.id), { title: t('adminB.elections.votingOpened') })}>{t('adminB.elections.openVoting')}</Button>}
          {e.status !== 'closed' && <Button size="sm" variant={e.status === 'voting' ? 'primary' : 'secondary'} icon={<Megaphone />} disabled={!manage} onClick={() => setCloseOpen(true)}>{t('adminB.elections.closeAnnounce')}</Button>}
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={t('community.candidates')} value={`${fmt.num(approved.length)} / ${fmt.num(e.candidates.length)}`} hint={t('adminB.elections.approvedOfNominated')} />
        <Stat label={t('adminB.elections.votesCast')} value={fmt.num(votes)} />
        <Stat label={t('community.turnout')} value={fmt.pct(turnout, 1)} hint={t('adminB.elections.ofEligible', { n: fmt.num(eligible) })} />
        <Stat label={t('adminB.elections.closesIn')} value={fmt.relative(e.votingClosesAt)} />
      </div>
      <InfoBanner tone="info">{t('adminB.elections.anonymous')}</InfoBanner>
      <ul className="flex flex-col divide-y divide-line">
        {sorted.length === 0 && <li className="py-3 text-sm text-text-3">{t('adminB.elections.noCandidates')}</li>}
        {sorted.map((c) => {
          const u = s.users[c.userId];
          const short = c.nominations < ELECTION_RULES.nominationsRequired;
          return (
            <li key={c.userId} className="flex flex-col gap-2 py-3">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar name={u?.name ?? c.userId} src={u?.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text">
                    {displayName(u, uiLang)}
                    {c.approved ? <Badge tone="success" size="sm">{t('status.approved')}</Badge> : <Badge tone="warn" size="sm" variant="outline">{t('adminB.elections.pendingApproval')}</Badge>}
                    <Badge tone={short ? 'neutral' : 'brand'} size="sm" className="tabular">{t('adminB.elections.nominations', { n: fmt.num(c.nominations), req: fmt.num(ELECTION_RULES.nominationsRequired) })}</Badge>
                  </p>
                  <p className="line-clamp-2 text-xs text-text-2">{c.statement}</p>
                </div>
                {e.status === 'nominations' && (
                  <div className="flex gap-1">
                    {!c.approved && <Button size="xs" icon={<Check />} disabled={!manage} onClick={() => setApproveTarget({ userId: c.userId, approved: true })}>{t('common.approve')}</Button>}
                    {c.approved && <Button size="xs" variant="ghost" icon={<X />} className="text-danger" disabled={!manage} onClick={() => setApproveTarget({ userId: c.userId, approved: false })}>{t('adminB.elections.withdrawApproval')}</Button>}
                  </div>
                )}
              </div>
              {e.status !== 'nominations' && c.approved && (
                <div className="flex items-center gap-3">
                  <ProgressBar value={(c.votes / maxVotes) * 100} size="sm" tone={e.winnerId === c.userId ? 'success' : 'brand'} className="flex-1" />
                  <span className="w-16 text-right tabular text-xs font-medium">{t('adminB.community.votes', { n: fmt.num(c.votes) })}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <NoteModal
        open={approveTarget !== null}
        onClose={() => setApproveTarget(null)}
        required={!!approveTarget && approveTarget.approved && (e.candidates.find((c) => c.userId === approveTarget.userId)?.nominations ?? 0) < ELECTION_RULES.nominationsRequired}
        title={approveTarget?.approved ? t('adminB.elections.approveTitle') : t('adminB.elections.withdrawTitle')}
        description={approveTarget?.approved ? t('adminB.elections.approveHint', { req: fmt.num(ELECTION_RULES.nominationsRequired) }) : undefined}
        onConfirm={(note) => {
          if (approveTarget) run(community.approveCandidate(actorId, e.id, approveTarget.userId, approveTarget.approved, note || undefined), { title: approveTarget.approved ? t('adminB.elections.candidateApproved') : t('adminB.elections.candidateWithdrawn') });
          setApproveTarget(null);
        }}
      />
      <ConfirmModal open={closeOpen} onClose={() => setCloseOpen(false)} title={t('adminB.elections.closeAnnounce')} description={t('adminB.elections.closeHint')} confirmLabel={t('adminB.elections.closeAnnounce')} onConfirm={() => {
        run(community.closeElection(actorId, e.id), { title: t('adminB.elections.closed') });
        setCloseOpen(false);
      }} />
    </Section>
  );
}
