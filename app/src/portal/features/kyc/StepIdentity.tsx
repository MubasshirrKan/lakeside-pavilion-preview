import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FileUpload, type UploadedFile } from '@/components/ui/FileUpload';
import { Input } from '@/components/ui/Input';
import { RadioGroup } from '@/components/ui/Radio';
import { useToast } from '@/components/ui/Toast';
import { useT } from '@/i18n/useT';
import type { KycDocument } from '@/data/types';
import { addKycDocument, removeKycDocument, saveKycStep } from '@/portal/lib/dataAdapter';
import { shrinkImage } from './imageUtil';
import { isAdult, isValidNid, isValidPassport } from './kycOptions';
import { StepShell, type StepProps } from './StepShell';

type IdType = 'nid' | 'passport';

export function StepIdentity({ user, onNext, onBack }: StepProps) {
  const { t } = useT();
  const toast = useToast();
  const kyc = user.kyc;
  const [idType, setIdType] = useState<IdType>(kyc.idType);
  const [idNumber, setIdNumber] = useState(kyc.idNumber ?? '');
  const [dob, setDob] = useState(kyc.dateOfBirth ? kyc.dateOfBirth.slice(0, 10) : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const docOf = (kind: KycDocument['kind']) => kyc.documents.find((d) => d.kind === kind && d.status !== 'rejected');
  const rejectedOf = (kind: KycDocument['kind']) => kyc.documents.find((d) => d.kind === kind && d.status === 'rejected');

  const upload = async (kind: KycDocument['kind'], files: UploadedFile[]) => {
    const f = files[0];
    if (!f) return;
    try {
      const dataUrl = f.type.startsWith('image/') ? await shrinkImage(f.dataUrl) : undefined;
      const res = addKycDocument(user.id, { kind, fileName: f.name, dataUrl });
      if (!res.ok) toast.error(t('common.errorTitle'), res.error);
      else setErrors((e) => ({ ...e, [kind]: '' }));
    } catch {
      toast.error(t('common.errorTitle'), t('portalA.kyc.err.imageRead'));
    }
  };

  const remove = (docId: string) => {
    const res = removeKycDocument(user.id, docId);
    if (!res.ok) toast.error(t('common.errorTitle'), res.error);
  };

  const submit = () => {
    const e: Record<string, string> = {};
    if (idType === 'nid' && !isValidNid(idNumber)) e.idNumber = t('portalA.kyc.err.nid');
    if (idType === 'passport' && !isValidPassport(idNumber)) e.idNumber = t('portalA.kyc.err.passport');
    if (!isAdult(dob)) e.dob = t('portalA.kyc.err.dob');
    if (idType === 'nid') {
      if (!docOf('nid_front')) e.nid_front = t('portalA.kyc.err.docRequired');
      if (!docOf('nid_back')) e.nid_back = t('portalA.kyc.err.docRequired');
    } else if (!docOf('passport')) e.passport = t('portalA.kyc.err.docRequired');
    setErrors(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    const res = saveKycStep(user.id, { idType, idNumber: idNumber.trim(), dateOfBirth: new Date(`${dob}T00:00:00Z`).toISOString() });
    setLoading(false);
    if (!res.ok) {
      toast.error(t('common.errorTitle'), res.error);
      return;
    }
    onNext();
  };

  const DocSlot = ({ kind, label }: { kind: KycDocument['kind']; label: string }) => {
    const doc = docOf(kind);
    const rejected = rejectedOf(kind);
    return (
      <div className="flex flex-col gap-2">
        {doc ? (
          <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
            {doc.dataUrl ? <img src={doc.dataUrl} alt={label} className="size-16 shrink-0 rounded-md object-cover" /> : <div className="flex size-16 shrink-0 items-center justify-center rounded-md bg-surface-2 text-xs text-text-3">PDF</div>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-text">{label}</p>
              <p className="truncate text-xs text-text-3">{doc.fileName}</p>
            </div>
            <Button type="button" variant="ghost" size="sm" iconOnly aria-label={t('common.remove')} icon={<Trash2 />} onClick={() => remove(doc.id)} />
          </div>
        ) : (
          <FileUpload label={label} accept="image/*,application/pdf" maxSize={6 * 1024 * 1024} capture="environment" onChange={(files) => void upload(kind, files)} error={errors[kind] || undefined} hint={rejected?.note ? `${t('portalA.kyc.rejectedBefore')}: ${rejected.note}` : t('portalA.kyc.docHint')} />
        )}
      </div>
    );
  };

  return (
    <StepShell title={t('portalA.kyc.identity.title')} description={t('portalA.kyc.identity.desc')} onBack={onBack} onSubmit={submit} loading={loading}>
      <RadioGroup<IdType>
        label={t('portalA.kyc.identity.idType')}
        variant="cards"
        value={idType}
        onChange={(v) => {
          setIdType(v);
          setIdNumber('');
        }}
        options={[
          { value: 'nid', label: t('portalA.kyc.identity.nid'), description: t('portalA.kyc.identity.nidDesc') },
          { value: 'passport', label: t('portalA.kyc.identity.passport'), description: user.isNrb ? t('portalA.kyc.identity.passportDescNrb') : t('portalA.kyc.identity.passportDesc') },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label={idType === 'nid' ? t('portalA.kyc.identity.nidNumber') : t('portalA.kyc.identity.passportNumber')}
          inputMode={idType === 'nid' ? 'numeric' : 'text'}
          value={idNumber}
          onChange={(e) => setIdNumber(idType === 'nid' ? e.target.value.replace(/\D/g, '').slice(0, 17) : e.target.value.toUpperCase().slice(0, 9))}
          error={errors.idNumber}
          hint={idType === 'nid' ? t('portalA.kyc.identity.nidHint') : t('portalA.kyc.identity.passportHint')}
          required
        />
        <Input label={t('portalA.kyc.identity.dob')} type="date" value={dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDob(e.target.value)} error={errors.dob} hint={t('portalA.kyc.identity.dobHint')} required />
      </div>
      {idType === 'nid' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <DocSlot kind="nid_front" label={t('kyc.nidFront')} />
          <DocSlot kind="nid_back" label={t('kyc.nidBack')} />
        </div>
      ) : (
        <DocSlot kind="passport" label={t('portalA.kyc.identity.passportPage')} />
      )}
    </StepShell>
  );
}
