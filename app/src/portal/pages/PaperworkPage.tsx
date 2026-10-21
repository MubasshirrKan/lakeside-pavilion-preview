import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, FileSignature, FileText, PenLine, Upload } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, DocumentViewer, FileUpload, Modal, Select, Table, type BadgeTone, type Column, type UploadedFile } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { paperwork, selectDocuments, selectPendingActions, useProperties, usePlatform, useReady } from '@/data';
import { PageLoading } from '@/portal/features/shared';
import { ESignModal } from '@/portal/features/paperwork/ESignModal';
import { allotmentHtml, openPrintWindow, propertyName, unitDisplayLabel, useFmt, usePortalUser, useRunAction, userPurchases, type PaperDoc, type PaperDocStatus } from '@/portal/lib/dataAdapterB';

const statusTone: Record<PaperDocStatus, BadgeTone> = { pending: 'warn', accepted: 'success', rejected: 'danger', available: 'info', signed: 'success', awaiting_signature: 'accent' };

export default function PaperworkPage() {
  const { t, lang } = useT();
  const fmt = useFmt();
  const ready = useReady();
  const s = usePlatform();
  const properties = useProperties();
  const { userId, user } = usePortalUser();
  const run = useRunAction();
  const [propertyId, setPropertyId] = useState('');
  const [purchaseId, setPurchaseId] = useState('');
  const [status, setStatus] = useState<'' | PaperDocStatus>('');
  const [signing, setSigning] = useState<PaperDoc | undefined>();
  const [uploadFor, setUploadFor] = useState<PaperDoc | undefined>();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [viewing, setViewing] = useState<PaperDoc | undefined>();

  const docs = useMemo(() => (userId ? selectDocuments(s, userId) : []), [s, userId]);
  const purchases = useMemo(() => userPurchases(s, userId), [s, userId]);
  const actions = useMemo(() => (userId ? selectPendingActions(s, userId) : []), [s, userId]);
  const rows = docs.filter((d) => (!propertyId || d.propertyId === propertyId) && (!purchaseId || d.purchaseId === purchaseId) && (!status || d.status === status));

  if (!ready) return <PageLoading />;

  const download = (d: PaperDoc) => {
    const orderId = d.orderId ?? d.note;
    if (d.source === 'allotment' && orderId) {
      openPrintWindow(allotmentHtml(s, orderId, d.propertyId, user));
      return;
    }
    if (!d.url) return;
    const a = document.createElement('a');
    a.href = d.url;
    a.download = d.fileName ?? d.title;
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const doUpload = () => {
    if (!userId || !uploadFor?.purchaseId || !uploadFor.stepId || files.length === 0) return;
    for (const f of files) {
      if (!run(paperwork.uploadStepDocument(userId, uploadFor.purchaseId, uploadFor.stepId, { fileName: f.name, dataUrl: f.dataUrl, label: uploadFor.source === 'purchase_required' ? uploadFor.title : undefined }), { title: t('portalB.paperwork.uploaded') })) return;
    }
    setFiles([]);
    setUploadFor(undefined);
  };

  const doSign = (typedName: string) => {
    if (!signing || !userId || !signing.purchaseId || !signing.stepId) return;
    const rec = run(paperwork.signDocument({ userId, purchaseId: signing.purchaseId, stepId: signing.stepId, typedName, documentId: signing.id, title: signing.title }), { title: t('portalB.paperwork.status.signed'), description: signing.title });
    if (rec) setSigning(undefined);
  };

  const columns: Column<PaperDoc>[] = [
    {
      key: 'title',
      header: t('portalB.paperwork.document'),
      cell: (d) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-text">{d.title}</p>
          <p className="truncate text-xs text-text-3">
            {propertyName(s.properties[d.propertyId], lang)}
            {d.purchaseId && <> · {unitDisplayLabel(s.purchases[d.purchaseId]?.unitLabel ?? '')}</>}
            {d.stepTitle && <> · {d.stepTitle}</>}
          </p>
        </div>
      ),
    },
    { key: 'source', header: t('portalB.paperwork.source'), cell: (d) => <span className="text-xs text-text-2">{t(`portalB.paperwork.sources.${d.source}`)}</span>, hideBelow: 'md' },
    { key: 'at', header: t('portalB.orders.date'), sortable: true, cell: (d) => <span className="whitespace-nowrap text-sm">{fmt.date(d.at)}</span>, hideBelow: 'sm' },
    { key: 'status', header: t('portalB.orders.status'), cell: (d) => <Badge tone={statusTone[d.status]} size="sm" dot>{t(`portalB.paperwork.status.${d.status}`)}</Badge> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (d) => (
        <div className="flex flex-wrap justify-end gap-1">
          {(d.url || d.source === 'allotment') && <Button size="xs" variant="ghost" icon={<Download />} onClick={() => download(d)}>{t('common.download')}</Button>}
          {d.url && <Button size="xs" variant="ghost" onClick={() => setViewing(d)}>{t('common.view')}</Button>}
          {(d.source === 'purchase_required' || d.status === 'rejected') && d.stepId && <Button size="xs" variant="secondary" icon={<Upload />} onClick={() => setUploadFor(d)}>{t('common.upload')}</Button>}
          {d.signable && d.status !== 'signed' && d.status !== 'rejected' && <Button size="xs" icon={<PenLine />} onClick={() => setSigning(d)}>{t('portalB.paperwork.eSign')}</Button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t('nav.paperwork')} subtitle={t('portalB.paperwork.subtitle')} compact />
      {actions.length > 0 && (
        <Card padding="md" className="mb-4 border-warn/40">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-text">
            <AlertCircle className="size-4 text-warn" aria-hidden />
            {t('portalB.paperwork.pendingActions', { n: actions.length })}
          </h2>
          <ul className="divide-y divide-line">
            {actions.slice(0, 6).map((a) => (
              <li key={a.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm text-text">{t(`portalB.paperwork.actionKind.${a.kind}`)}: <span className="font-medium">{a.title}</span></p>
                  <p className="text-xs text-text-3">{unitDisplayLabel(a.purchaseLabel)}{a.dueAt && <> · {t('paperwork.dueAt')} {fmt.date(a.dueAt)}</>}{a.amount !== undefined && <> · {fmt.money(a.amount)}</>}</p>
                </div>
                <Link to={a.kind === 'installment' ? `/payments/${a.purchaseId}?installment=${a.installmentIndex}` : `/buy-unit/${a.purchaseId}?step=${a.stepId ?? ''}`} className="shrink-0">
                  <Button size="xs" variant="secondary">{a.kind === 'installment' ? t('payments.payNow') : t('portalB.paperwork.openStep')}</Button>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <Select size="sm" aria-label={t('portalB.trade.property')} placeholder={t('portalB.paperwork.allProperties')} value={propertyId} onChange={setPropertyId} options={properties.map((p) => ({ value: p.id, label: propertyName(p, lang) }))} />
        <Select size="sm" aria-label={t('portalB.paperwork.purchase')} placeholder={t('portalB.paperwork.allPurchases')} value={purchaseId} onChange={setPurchaseId} options={purchases.map((p) => ({ value: p.id, label: unitDisplayLabel(p.unitLabel) }))} />
        <Select<PaperDocStatus>
          size="sm"
          aria-label={t('portalB.orders.status')}
          placeholder={t('portalB.paperwork.allStatuses')}
          value={status}
          onChange={setStatus}
          options={(['pending', 'accepted', 'rejected', 'awaiting_signature', 'signed', 'available'] as PaperDocStatus[]).map((st) => ({ value: st, label: t(`portalB.paperwork.status.${st}`) }))}
        />
      </div>

      <Table columns={columns} rows={rows} rowKey={(d) => d.id} defaultSort={{ key: 'at', direction: 'desc' }} pageSize={15} emptyIcon={<FileSignature />} emptyTitle={t('portalB.paperwork.empty')} emptyDescription={t('portalB.paperwork.emptyHint')} caption={t('nav.paperwork')} />

      <ESignModal open={!!signing} doc={signing} signerName={user?.name ?? ''} onClose={() => setSigning(undefined)} onSign={doSign} />

      <Modal open={!!uploadFor} onClose={() => setUploadFor(undefined)} title={t('portalB.paperwork.uploadTitle')} description={uploadFor?.title} size="md" footer={<><Button variant="secondary" onClick={() => setUploadFor(undefined)}>{t('common.cancel')}</Button><Button icon={<Upload />} disabled={files.length === 0} onClick={doUpload}>{t('common.upload')}</Button></>}>
        <div className="py-2">
          <FileUpload accept="image/*,application/pdf" maxSize={450 * 1024} multiple value={files} onChange={setFiles} hint={t('portalB.buyUnit.uploadHint')} />
        </div>
      </Modal>

      <Modal open={!!viewing} onClose={() => setViewing(undefined)} title={viewing?.title} size="lg">
        {viewing && (viewing.url ? <DocumentViewer src={viewing.url} fileName={viewing.fileName} height={520} /> : <div className="flex items-center gap-2 p-6 text-sm text-text-3"><FileText className="size-4" />{t('portalB.paperwork.noPreview')}</div>)}
      </Modal>
    </>
  );
}
