// Document viewer with per-document accept / reject and note, used on the KYC
// review page. Decisions are kept in local state until the reviewer submits.

import { useState } from 'react';
import { Check, FileImage, X } from 'lucide-react';
import { Badge, Button, DocumentViewer, Input, Tabs } from '@/components/ui';
import { useT } from '@/i18n/useT';
import { cn } from '@/lib/cn';
import type { KycDocument } from '@/data';
import { useFmt } from '@/admin/features/shared';

export type DocDecision = { status: KycDocument['status']; note?: string };
export type DocDecisions = Record<string, DocDecision>;

const KIND_KEY: Record<KycDocument['kind'], string> = {
  nid_front: 'kyc.nidFront',
  nid_back: 'kyc.nidBack',
  passport: 'kyc.passport',
  selfie: 'kyc.selfie',
  address_proof: 'kyc.addressProof',
  tin: 'kyc.tin',
  income_proof: 'kyc.incomeProof',
  other: 'kyc.other',
};

export function docLabel(t: (k: string) => string, kind: KycDocument['kind']): string {
  return t(KIND_KEY[kind]);
}

export interface KycDocumentsProps {
  documents: KycDocument[];
  decisions: DocDecisions;
  onChange: (next: DocDecisions) => void;
  readOnly?: boolean;
}

export function KycDocuments({ documents, decisions, onChange, readOnly }: KycDocumentsProps) {
  const { t } = useT();
  const fmt = useFmt();
  const [active, setActive] = useState(documents[0]?.id ?? '');
  const doc = documents.find((d) => d.id === active) ?? documents[0];

  if (!documents.length) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-line bg-surface-2/50 text-sm text-text-3">
        {t('adminA.kyc.noDocuments')}
      </div>
    );
  }

  const current = doc ? decisions[doc.id] ?? { status: doc.status, note: doc.note } : undefined;
  const set = (patch: Partial<DocDecision>) => {
    if (!doc) return;
    onChange({ ...decisions, [doc.id]: { ...(decisions[doc.id] ?? { status: doc.status, note: doc.note }), ...patch } });
  };
  const toneOf = (st: KycDocument['status']) => (st === 'accepted' ? 'success' : st === 'rejected' ? 'danger' : 'neutral');
  // Accept inline data URLs (uploads) and served paths (seeded placeholders under /uploads/).
  const previewSrc = doc?.dataUrl && (doc.dataUrl.startsWith('data:') || doc.dataUrl.startsWith('/')) ? doc.dataUrl : undefined;

  return (
    <div className="flex flex-col gap-3">
      <Tabs
        size="sm"
        variant="pills"
        value={active || documents[0].id}
        onChange={setActive}
        items={documents.map((d) => {
          const st = decisions[d.id]?.status ?? d.status;
          return { value: d.id, label: docLabel(t, d.kind), icon: st === 'accepted' ? <Check className="text-success" /> : st === 'rejected' ? <X className="text-danger" /> : undefined };
        })}
      />
      {doc && (
        <>
          {previewSrc ? (
            <DocumentViewer src={previewSrc} title={docLabel(t, doc.kind)} fileName={doc.fileName} height={380} />
          ) : (
            <div className="flex h-[380px] flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface-2 p-6 text-center">
              <FileImage className="size-10 text-text-3" aria-hidden />
              <p className="text-sm font-medium text-text">{docLabel(t, doc.kind)}</p>
              <p className="font-mono text-xs text-text-3">{doc.fileName}</p>
              <p className="max-w-sm text-xs text-text-3">{t('adminA.kyc.noPreview')}</p>
            </div>
          )}
          <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-text-3">{t('adminA.shared.uploadedAt')}: {fmt.dateTime(doc.uploadedAt)}</span>
              <Badge tone={toneOf(current?.status ?? 'pending')} size="sm" className="ml-auto">
                {t(`status.${current?.status ?? 'pending'}`)}
              </Badge>
            </div>
            {!readOnly && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex gap-2">
                  <Button size="sm" variant={current?.status === 'accepted' ? 'primary' : 'secondary'} icon={<Check />} onClick={() => set({ status: 'accepted' })} className={cn(current?.status === 'accepted' && 'ring-2 ring-success/40')}>
                    {t('adminA.kyc.acceptDoc')}
                  </Button>
                  <Button size="sm" variant={current?.status === 'rejected' ? 'danger' : 'secondary'} icon={<X />} onClick={() => set({ status: 'rejected' })}>
                    {t('adminA.kyc.rejectDoc')}
                  </Button>
                </div>
                <Input size="sm" placeholder={t('adminA.kyc.docNotePlaceholder')} value={current?.note ?? ''} onChange={(e) => set({ note: e.target.value })} wrapperClassName="flex-1" aria-label={t('adminA.shared.note')} />
              </div>
            )}
            {readOnly && current?.note && <p className="text-xs text-text-2">{current.note}</p>}
          </div>
        </>
      )}
    </div>
  );
}
