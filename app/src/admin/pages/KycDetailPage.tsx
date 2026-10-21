import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, UserCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, Card, Checkbox, EmptyState, Select } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { kyc as kycActions, selectKycQueue, usePlatform, useReady, validateKyc, type KycLevel, type User } from '@/data';

type KycDecision = 'approve' | 'needs_changes' | 'reject';
import { AgeBadge, AuditTrail, DecisionPanel, Flag, InfoBanner, PageLoading, RoleGate, StatusChip, personName, useFmt, useRunAction, useStaff } from '@/admin/features/shared';
import { KycDocuments, type DocDecisions } from '@/admin/features/kyc/KycDocuments';
import { KycDataPanel } from '@/admin/features/kyc/KycDataPanel';

const CHECKLIST = ['idMatchesSelfie', 'addressProof', 'nomineeComplete', 'payoutVerified', 'pepScreen'] as const;
type CheckKey = (typeof CHECKLIST)[number];
const CHANGE_ITEMS = ['idUnreadable', 'selfieMismatch', 'addressMissing', 'nomineeIncomplete', 'payoutMismatch', 'incomeProof', 'tinMissing'] as const;

export default function KycDetailPage() {
  const { userId } = useParams();
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const navigate = useNavigate();
  const { staffId, can } = useStaff();
  const run = useRunAction();
  const user: User | undefined = userId ? s.users[userId] : undefined;

  const queue = useMemo(() => selectKycQueue(s), [s]);
  const idx = queue.findIndex((u) => u.id === userId);
  const prev = idx > 0 ? queue[idx - 1] : undefined;
  const next = idx >= 0 && idx < queue.length - 1 ? queue[idx + 1] : queue.find((u) => u.id !== userId);

  const [docDecisions, setDocDecisions] = useState<DocDecisions>({});
  const [checks, setChecks] = useState<Record<CheckKey, boolean>>({ idMatchesSelfie: false, addressProof: false, nomineeComplete: false, payoutVerified: false, pepScreen: false });
  const [level, setLevel] = useState<KycLevel>(2);
  const [changes, setChanges] = useState<Set<string>>(new Set());

  useEffect(() => {
    setDocDecisions({});
    setChanges(new Set());
    if (user) {
      setLevel((user.kyc.level || 1) as KycLevel);
      setChecks({
        idMatchesSelfie: false,
        addressProof: !!user.kyc.address?.line1 && user.kyc.documents.some((d) => d.kind === 'address_proof'),
        nomineeComplete: !!user.kyc.nominee?.name && !!user.kyc.nominee?.nid,
        payoutVerified: false,
        pepScreen: !user.kyc.pep,
      });
    }
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return <PageLoading />;
  if (!user) {
    return (
      <>
        <PageHeader title={t('admin.kyc')} breadcrumbs={[{ label: t('admin.kyc'), to: '/admin/kyc' }, { label: userId ?? '' }]} compact />
        <EmptyState title={t('adminA.kyc.notFound')} action={<Link to="/admin/kyc"><Button variant="secondary">{t('adminA.kyc.backToQueue')}</Button></Link>} />
      </>
    );
  }

  const k = user.kyc;
  const decidable = k.status === 'submitted' || k.status === 'under_review';
  const allowed = can('kyc.review');
  const validation = validateKyc(k, 2);
  const allChecked = CHECKLIST.every((c) => checks[c]);
  const anyDocRejected = Object.values(docDecisions).some((d) => d.status === 'rejected') || k.documents.some((d) => (docDecisions[d.id]?.status ?? d.status) === 'rejected');
  const displayName = lang === 'bn' && user.nameBn ? user.nameBn : user.name;

  const assignToMe = () => {
    if (!staffId) return;
    run(kycActions.startKycReview(staffId, user.id), { title: t('adminA.kyc.assignedToast', { name: user.name }) });
  };

  const decide = (decision: KycDecision, note: string) => {
    if (!staffId) return;
    let fullNote = note;
    if (decision === 'needs_changes' && changes.size) {
      const list = Array.from(changes).map((c) => t(`adminA.kyc.changes.${c}`)).join('; ');
      fullNote = note ? `${list}. ${note}` : list;
    }
    const res = kycActions.reviewKyc(staffId, user.id, { decision, note: fullNote || undefined, level: decision === 'approve' ? level : undefined, documentStatuses: docDecisions });
    const data = run(res, {
      title: decision === 'approve' ? t('adminA.kyc.approvedToast', { name: user.name }) : decision === 'needs_changes' ? t('adminA.kyc.changesToast', { name: user.name }) : t('adminA.kyc.rejectedToast', { name: user.name }),
      description: t('adminA.kyc.investorNotified'),
    });
    if (data && next) navigate(`/admin/kyc/${next.id}`);
    else if (data) navigate('/admin/kyc');
  };

  return (
    <>
      <PageHeader
        compact
        breadcrumbs={[{ label: t('admin.kyc'), to: '/admin/kyc' }, { label: displayName }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={user.name} src={user.avatarUrl} size="md" />
            {displayName}
          </span>
        }
        meta={
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusChip status={k.status} size="sm" />
            <Badge tone={k.level === 2 ? 'brand' : 'neutral'} size="sm">{t(`kyc.level${k.level}`)}</Badge>
            <Flag on={k.pep} label={t('adminA.shared.pep')} tone="danger" />
            <Flag on={user.isNrb} label={t('adminA.shared.nrb')} tone="info" />
            {k.submittedAt && <AgeBadge since={k.submittedAt} warnHours={24} slaHours={48} />}
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-xs">{user.id}</span>
            {k.reviewerId && <span className="text-xs">{t('adminA.kyc.reviewer')}: {k.reviewerId === staffId ? t('adminA.kyc.you') : personName(s, k.reviewerId, lang)}</span>}
            {idx >= 0 && <span className="text-xs">{t('adminA.kyc.positionInQueue', { n: fmt.num(idx + 1), total: fmt.num(queue.length) })}</span>}
          </span>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" icon={<ArrowLeft />} disabled={!prev} onClick={() => prev && navigate(`/admin/kyc/${prev.id}`)}>
              {t('adminA.kyc.previous')}
            </Button>
            <Button size="sm" variant="secondary" iconRight={<ArrowRight />} disabled={!next} onClick={() => next && navigate(`/admin/kyc/${next.id}`)}>
              {t('adminA.kyc.nextInQueue')}
            </Button>
            {allowed && k.status === 'submitted' && (
              <Button size="sm" variant="primary" icon={<UserCheck />} onClick={assignToMe}>
                {t('adminA.kyc.assignToMe')}
              </Button>
            )}
        </div>
      </PageHeader>

      <RoleGate permission="kyc.review" className="mb-4">{null}</RoleGate>
      {!decidable && <InfoBanner tone={k.status === 'approved' ? 'success' : 'info'} title={t('adminA.kyc.alreadyDecided', { status: t(`status.${k.status}`) })} className="mb-4">{k.reviewedAt ? t('adminA.kyc.decidedOn', { date: fmt.dateTime(k.reviewedAt), by: personName(s, k.reviewerId, lang) }) : null}</InfoBanner>}
      {k.status === 'under_review' && k.reviewerId && k.reviewerId !== staffId && <InfoBanner tone="warn" title={t('adminA.kyc.assignedElsewhere', { name: personName(s, k.reviewerId, lang) })} className="mb-4" />}
      {decidable && !validation.ok && <InfoBanner tone="warn" title={t('adminA.kyc.incompleteForLevel2')} className="mb-4">{validation.missing.join(', ')}</InfoBanner>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-3">{t('adminA.kyc.documents')}</h2>
            <KycDocuments documents={k.documents} decisions={docDecisions} onChange={setDocDecisions} readOnly={!decidable || !allowed} />
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-3">{t('adminA.kyc.data')}</h2>
            <KycDataPanel user={user} />
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card padding="md">
            <h3 className="mb-2 text-sm font-semibold text-text">{t('adminA.kyc.checklist')}</h3>
            <ul className="flex flex-col gap-2">
              {CHECKLIST.map((c) => (
                <li key={c}>
                  <Checkbox label={t(`adminA.kyc.check.${c}`)} checked={checks[c]} disabled={!decidable || !allowed} onChange={(e) => setChecks((prev) => ({ ...prev, [c]: e.target.checked }))} />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-text-3">{allChecked ? t('adminA.kyc.checklistDone') : t('adminA.kyc.checklistPending', { done: fmt.num(CHECKLIST.filter((c) => checks[c]).length), total: fmt.num(CHECKLIST.length) })}</p>
          </Card>

          {decidable && allowed && (
            <DecisionPanel
              resetKey={user.id}
              options={[
                { key: 'approve', label: t('common.approve'), tone: 'success', disabled: !allChecked || anyDocRejected, disabledReason: anyDocRejected ? t('adminA.kyc.approveBlockedDoc') : !allChecked ? t('adminA.kyc.approveBlockedChecklist') : undefined },
                { key: 'needs_changes', label: t('common.requestChanges'), tone: 'warn', requiresNote: changes.size === 0 },
                { key: 'reject', label: t('common.reject'), tone: 'danger', requiresNote: true },
              ]}
              onDecide={(key, note) => decide(key as KycDecision, note)}
              notePlaceholder={t('adminA.kyc.notePlaceholder')}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Select size="sm" label={t('adminA.kyc.grantLevel')} value={String(level)} onChange={(v) => setLevel(Number(v) as KycLevel)} options={[{ value: '1', label: t('kyc.level1') }, { value: '2', label: t('kyc.level2'), disabled: !validation.ok }]} hint={!validation.ok ? t('adminA.kyc.level2Unavailable') : undefined} />
                <div>
                  <p className="mb-1 text-sm font-medium text-text">{t('adminA.kyc.requiredChanges')}</p>
                  <div className="flex flex-col gap-1">
                    {CHANGE_ITEMS.map((c) => (
                      <Checkbox
                        key={c}
                        label={t(`adminA.kyc.changes.${c}`)}
                        checked={changes.has(c)}
                        onChange={(e) =>
                          setChanges((prevSet) => {
                            const n = new Set(prevSet);
                            if (e.target.checked) n.add(c);
                            else n.delete(c);
                            return n;
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            </DecisionPanel>
          )}

          <AuditTrail targetType="user" targetId={user.id} initial={8} />
        </div>
      </div>
    </>
  );
}
