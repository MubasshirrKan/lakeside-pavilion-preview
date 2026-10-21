import { useState } from 'react';
import { BookOpen, Check, ChevronDown, FileText, Send } from 'lucide-react';
import { Badge, Button, DocumentViewer, FileUpload, Modal, Stepper, Textarea, type BadgeTone, type StepperStep, type StepperStatus, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { paperwork, usePlatform, type KycDocument, type PaperworkActor, type PaperworkStep, type PermanentPurchase, type StepStatus } from '@/data';
import { cn } from '@/lib/cn';
import { StatusChip } from '@/portal/features/shared';
import { STEP_EXPLAINER_KEYS, useFmt, usePortalUser, useRunAction } from '@/portal/lib/dataAdapterB';

const actorTone: Record<PaperworkActor, BadgeTone> = { buyer: 'brand', developer: 'accent', lawyer: 'info', office: 'neutral' };

function stepperStatus(st: StepStatus, isCurrent: boolean): StepperStatus {
  if (st === 'done') return 'done';
  if (st === 'blocked') return 'blocked';
  if (st === 'awaiting_buyer') return 'current';
  if (st === 'awaiting_admin' || st === 'in_progress') return 'waiting';
  return isCurrent ? 'current' : 'upcoming';
}

function StepBody({ purchase, step }: { purchase: PermanentPurchase; step: PaperworkStep }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const s = usePlatform();
  const { userId } = usePortalUser();
  const run = useRunAction();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [explain, setExplain] = useState(false);
  const [viewing, setViewing] = useState<KycDocument | null>(null);
  const explainKey = STEP_EXPLAINER_KEYS[step.order - 1] ?? 's1';
  const canUpload = purchase.status !== 'cancelled' && step.status !== 'done';
  const uploadedNames = step.uploads.map((u) => (u.note ?? u.fileName).toLowerCase());
  const docHave = (req: string) => uploadedNames.some((n) => n.includes(req.toLowerCase().slice(0, 12)));
  const actorName = (id: string) => (id === userId ? t('portalB.buyUnit.you') : s.staff[id]?.name ?? s.users[id]?.name ?? t('paperwork.actor.office'));

  const upload = () => {
    if (!userId || files.length === 0) return;
    for (const f of files) {
      const res = run(paperwork.uploadStepDocument(userId, purchase.id, step.id, { fileName: f.name, dataUrl: f.dataUrl, label: label.trim() || undefined }));
      if (!res) return;
    }
    setFiles([]);
    setLabel('');
  };
  const addNote = () => {
    if (!userId || !note.trim()) return;
    if (run(paperwork.addStepNote(userId, purchase.id, step.id, note))) setNote('');
  };

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={actorTone[step.actor]} size="sm">{t(`paperwork.actor.${step.actor}`)}</Badge>
        <StatusChip status={step.status} size="sm" />
        {step.dueAt && step.status !== 'done' && <span className={cn('text-xs', new Date(step.dueAt).getTime() < Date.now() ? 'text-danger' : 'text-text-3')}>{t('paperwork.dueAt')}: {fmt.date(step.dueAt)}</span>}
        {step.completedAt && <span className="text-xs text-success">{t('common.done')}: {fmt.date(step.completedAt)}</span>}
      </div>
      <p className="text-sm text-text-2">{step.description}</p>

      {step.fee !== undefined && (
        <div className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-text-3">{t('paperwork.fee')}</span>
            <span className="tabular font-semibold text-text">{fmt.money(step.fee)}</span>
          </div>
          {step.feeNote && <p className="mt-0.5 text-xs text-text-3">{step.feeNote}</p>}
          <p className="mt-0.5 text-2xs text-text-3">{t('portalB.buyUnit.feeConfigurable')}</p>
        </div>
      )}

      <div>
        <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-3">{t('paperwork.requiredDocs')}</h4>
        <ul className="grid gap-1 sm:grid-cols-2">
          {step.requiredDocuments.map((d) => {
            const have = docHave(d) || step.status === 'done';
            return (
              <li key={d} className="flex items-start gap-2 text-sm">
                <span className={cn('mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-xs border', have ? 'border-brand bg-brand text-on-brand' : 'border-line-strong')} aria-hidden>
                  {have && <Check className="size-3" strokeWidth={3} />}
                </span>
                <span className={have ? 'text-text-2 line-through decoration-line-strong' : 'text-text'}>{d}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {step.uploads.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-3">{t('portalB.buyUnit.uploads')}</h4>
          <ul className="divide-y divide-line rounded-md border border-line">
            {step.uploads.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <FileText className="size-4 shrink-0 text-text-3" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-text">{u.note ?? u.fileName}</p>
                  <p className="text-2xs text-text-3">{u.fileName} · {fmt.date(u.uploadedAt)}</p>
                  {u.status === 'rejected' && u.note && <p className="text-xs text-danger">{u.note}</p>}
                </div>
                <StatusChip status={u.status} size="sm" />
                {u.dataUrl && <Button size="xs" variant="ghost" onClick={() => setViewing(u)}>{t('common.view')}</Button>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {canUpload && (
        <div className="flex flex-col gap-2">
          <FileUpload label={t('portalB.buyUnit.uploadSlot')} accept="image/*,application/pdf" maxSize={450 * 1024} multiple value={files} onChange={setFiles} compact hint={t('portalB.buyUnit.uploadHint')} />
          {files.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Textarea label={t('portalB.buyUnit.uploadLabel')} optionalText={t('common.optional')} rows={1} value={label} onChange={(e) => setLabel(e.target.value)} wrapperClassName="flex-1" />
              <Button onClick={upload}>{t('common.upload')}</Button>
            </div>
          )}
        </div>
      )}

      <div>
        <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-text-3">{t('portalB.buyUnit.notes')}</h4>
        {step.notes.length === 0 ? (
          <p className="text-xs text-text-3">{t('portalB.buyUnit.noNotes')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {step.notes.map((n, i) => (
              <li key={i} className={cn('max-w-[90%] rounded-md px-3 py-2 text-sm', n.by === userId ? 'ml-auto bg-brand-soft text-text' : 'bg-surface-2 text-text')}>
                <p>{n.text}</p>
                <p className="mt-0.5 text-2xs text-text-3">{actorName(n.by)} · {fmt.dateTime(n.at)}</p>
              </li>
            ))}
          </ul>
        )}
        {purchase.status !== 'cancelled' && (
          <div className="mt-2 flex items-end gap-2">
            <Textarea aria-label={t('portalB.buyUnit.addNote')} placeholder={t('portalB.buyUnit.addNote')} rows={1} value={note} onChange={(e) => setNote(e.target.value)} wrapperClassName="flex-1" maxLength={500} />
            <Button size="md" iconOnly aria-label={t('common.submit')} icon={<Send />} onClick={addNote} disabled={!note.trim()} />
          </div>
        )}
      </div>

      <div className="rounded-md border border-accent/30 bg-accent-soft/40">
        <button type="button" onClick={() => setExplain((v) => !v)} aria-expanded={explain} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium text-text focus-visible:outline-none focus-visible:shadow-focus">
          <span className="inline-flex items-center gap-2"><BookOpen className="size-4 text-accent" aria-hidden />{t('portalB.buyUnit.whatThisMeans')}</span>
          <ChevronDown className={cn('size-4 transition-transform', explain && 'rotate-180')} aria-hidden />
        </button>
        {explain && (
          <div className="border-t border-accent/20 px-3 py-3 text-sm text-text-2">
            <p>{t(`portalB.buyUnit.explain.${explainKey}`)}</p>
            <p className="mt-2 text-xs text-text-3">{t('portalB.buyUnit.explainDisclaimer')}</p>
          </div>
        )}
      </div>
      {lang === 'bn' && step.titleBn && <p className="sr-only">{step.titleBn}</p>}

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.note ?? viewing?.fileName} size="lg">
        {viewing && <DocumentViewer src={viewing.dataUrl} fileName={viewing.fileName} height={520} />}
      </Modal>
    </div>
  );
}

export function PaperworkTracker({ purchase, focusStepId }: { purchase: PermanentPurchase; focusStepId?: string }) {
  const { lang } = useT();
  const fmt = useFmt();
  const firstOpen = purchase.steps.find((st) => st.status !== 'done');
  const [openId, setOpenId] = useState<string | undefined>(focusStepId ?? firstOpen?.id);
  const steps: StepperStep[] = purchase.steps.map((st) => ({
    id: st.id,
    title: (
      <span className="inline-flex flex-wrap items-center gap-2">
        {lang === 'bn' && st.titleBn ? st.titleBn : st.title}
        <Badge tone={actorTone[st.actor]} size="sm">{st.actor}</Badge>
      </span>
    ),
    description: st.status === 'done' ? (st.completedAt ? fmt.date(st.completedAt) : undefined) : st.dueAt ? fmt.date(st.dueAt) : undefined,
    status: stepperStatus(st.status, st.id === firstOpen?.id),
    meta: <StatusChip status={st.status} size="sm" />,
    content: openId === st.id ? <StepBody purchase={purchase} step={st} /> : undefined,
  }));
  return <Stepper orientation="vertical" steps={steps} onStepClick={(st) => setOpenId((cur) => (cur === st.id ? undefined : st.id))} />;
}
